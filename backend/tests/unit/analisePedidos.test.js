const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { mockModule, clearCache } = require('../helpers/mockRequire');

const R = (rel) => require.resolve(path.resolve(__dirname, '../../src', rel));
const paths = {
  db: R('config/db.js'),
  analiseRepo: R('repositories/analiseDecisao.repository.js'),
  pedidoRepo: R('repositories/processoPedido.repository.js'),
  service: R('services/analisePedidos.service.js'),
};

// ---------- service (repositórios fake) ----------
function setupService({ decisao = { tipo: 'sentenca', id_decisao: 7, id_processo: 10, id_empresa: 1 }, status = 'Concluída', corrigir } = {}) {
  const chamadas = [];
  const restores = [
    mockModule(paths.analiseRepo, {
      findDecisao: async () => decisao,
      findById: async () => ({ id_analise: 5, status }),
    }),
    mockModule(paths.pedidoRepo, {
      findByDecisao: async (tipo, id) => {
        chamadas.push(['listar', tipo, id]);
        return [{ id_processo_pedido: 1, nome_pedido: 'Horas extras', resultado: null }];
      },
      corrigirResultado: async (...args) => {
        chamadas.push(['corrigir', ...args]);
        return corrigir ? corrigir(...args) : { id_processo_pedido: args[2], resultado: args[3], revisado_manualmente: true };
      },
    }),
  ];
  clearCache(paths.service);
  return {
    chamadas,
    service: require(paths.service),
    restore: () => {
      restores.forEach((r) => r());
      clearCache(paths.service);
    },
  };
}

test('lista os pedidos da decisão da análise', async () => {
  const h = setupService();
  try {
    const r = await h.service.listar(5, 1);
    assert.equal(r.tipo_decisao, 'sentenca');
    assert.equal(r.pedidos.length, 1);
    assert.deepEqual(h.chamadas[0], ['listar', 'sentenca', 7]);
  } finally {
    h.restore();
  }
});

test('corrige o resultado de qualquer pedido, inclusive o que a IA deixou sem resultado', async () => {
  const h = setupService();
  try {
    for (const resultado of ['procedente', 'improcedente', 'parcialmente_procedente', null]) {
      const r = await h.service.corrigirResultado(5, 1, resultado, 1);
      assert.equal(r.resultado, resultado);
      assert.equal(r.revisado_manualmente, true);
    }
    assert.deepEqual(h.chamadas.at(-1), ['corrigir', 'sentenca', 7, 1, null]);
  } finally {
    h.restore();
  }
});

test('resultado inválido: 400 e nada é gravado', async () => {
  const h = setupService();
  try {
    await assert.rejects(() => h.service.corrigirResultado(5, 1, 'ganhou', 1), (e) => e.status === 400);
    await assert.rejects(() => h.service.corrigirResultado(5, 1, 'nao_identificado', 1), (e) => e.status === 400);
    assert.equal(h.chamadas.length, 0);
  } finally {
    h.restore();
  }
});

test('análise de outra empresa: 404 (listar e corrigir)', async () => {
  const h = setupService();
  try {
    await assert.rejects(() => h.service.listar(5, 2), (e) => e.status === 404);
    await assert.rejects(() => h.service.corrigirResultado(5, 1, 'procedente', 2), (e) => e.status === 404);
    assert.equal(h.chamadas.length, 0);
  } finally {
    h.restore();
  }
});

test('análise sem decisão vinculada: 404', async () => {
  const h = setupService({ decisao: null });
  try {
    await assert.rejects(() => h.service.listar(5, 1), (e) => e.status === 404);
  } finally {
    h.restore();
  }
});

test('análise ainda em andamento: 409', async () => {
  const h = setupService({ status: 'Em Análise' });
  try {
    await assert.rejects(() => h.service.corrigirResultado(5, 1, 'procedente', 1), (e) => e.status === 409);
    assert.equal(h.chamadas.length, 0);
  } finally {
    h.restore();
  }
});

test('pedido que não pertence à decisão: 404', async () => {
  const h = setupService({ corrigir: async () => null });
  try {
    await assert.rejects(() => h.service.corrigirResultado(5, 99, 'procedente', 1), (e) => e.status === 404);
  } finally {
    h.restore();
  }
});

// ---------- repository (SQL) ----------
function setupRepo() {
  const calls = [];
  const restoreDb = mockModule(paths.db, {
    query: async (sql, params = []) => {
      calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
      if (sql.includes('RETURNING')) return { rows: [{ id_processo_pedido: params[1] }] };
      return { rows: [{ id_processo_pedido: 1, nome_pedido: 'Horas extras', resultado: 'improcedente', revisado_manualmente: true }] };
    },
  });
  clearCache(paths.pedidoRepo);
  return {
    calls,
    repo: require(paths.pedidoRepo),
    restore: () => {
      restoreDb();
      clearCache(paths.pedidoRepo);
    },
  };
}

test('SQL da correção na sentença: recalcula status e reforma, restrito à decisão', async () => {
  const h = setupRepo();
  try {
    const r = await h.repo.corrigirResultado('sentenca', 7, 1, 'improcedente');
    assert.equal(r.resultado, 'improcedente');
    const up = h.calls[0];
    assert.match(up.sql, /resultado_sentenca = \$1::varchar/);
    assert.match(up.sql, /revisado_manualmente = TRUE/);
    assert.match(up.sql, /WHERE id_processo_pedido = \$2 AND id_sentenca = \$3/);
    assert.match(up.sql, /reformado = CASE/);
    assert.deepEqual(up.params, ['improcedente', 1, 7]);
  } finally {
    h.restore();
  }
});

test('SQL da correção no acórdão: mantém o resultado da sentença como base', async () => {
  const h = setupRepo();
  try {
    await h.repo.corrigirResultado('acordao', 3, 1, null);
    const up = h.calls[0];
    assert.match(up.sql, /resultado_acordao = \$1::varchar/);
    assert.match(up.sql, /resultado = COALESCE\(\$1::varchar, resultado_sentenca\)/);
    assert.match(up.sql, /id_acordao = \$3/);
    assert.deepEqual(up.params, [null, 1, 3]);
  } finally {
    h.restore();
  }
});

test('listagem usa as colunas da instância da decisão', async () => {
  const h = setupRepo();
  try {
    await h.repo.findByDecisao('acordao', 3);
    assert.match(h.calls[0].sql, /pp\.resultado_acordao AS resultado/);
    assert.match(h.calls[0].sql, /WHERE pp\.id_acordao = \$1/);
  } finally {
    h.restore();
  }
});

// ---------- valor da condenação manual ----------
function setupCondenacao({ decisao = { tipo: 'sentenca', id_decisao: 7, id_processo: 10, id_empresa: 1 }, status = 'Concluída' } = {}) {
  const gravados = [];
  const restore = mockModule(paths.analiseRepo, {
    findDecisao: async () => decisao,
    findById: async () => ({ id_analise: 5, status }),
    setValorCondenacaoManual: async (id, valor) => {
      gravados.push([id, valor]);
      return { id_analise: id, valor_condenacao_manual: valor };
    },
  });
  const restorePedido = mockModule(paths.pedidoRepo, {});
  clearCache(paths.service);
  return {
    gravados,
    service: require(paths.service),
    restore: () => {
      restore();
      restorePedido();
      clearCache(paths.service);
    },
  };
}

test('condenação manual: grava o valor, aceita vírgula e arredonda em centavos', async () => {
  const h = setupCondenacao();
  try {
    await h.service.definirCondenacao(5, 1500.456, 1);
    await h.service.definirCondenacao(5, '2500,5', 1);
    await h.service.definirCondenacao(5, 0, 1);
    assert.deepEqual(h.gravados, [[5, 1500.46], [5, 2500.5], [5, 0]]);
  } finally {
    h.restore();
  }
});

test('condenação manual: vazio/null remove o valor manual', async () => {
  const h = setupCondenacao();
  try {
    await h.service.definirCondenacao(5, null, 1);
    await h.service.definirCondenacao(5, '', 1);
    assert.deepEqual(h.gravados, [[5, null], [5, null]]);
  } finally {
    h.restore();
  }
});

test('condenação manual: rejeita valor inválido, negativo ou enorme', async () => {
  const h = setupCondenacao();
  try {
    for (const v of ['abc', -1, Infinity, 1e14]) {
      await assert.rejects(() => h.service.definirCondenacao(5, v, 1), { status: 400 });
    }
    assert.equal(h.gravados.length, 0);
  } finally {
    h.restore();
  }
});

test('condenação manual: análise de outra empresa é 404 e não concluída é 409', async () => {
  let h = setupCondenacao();
  try {
    await assert.rejects(() => h.service.definirCondenacao(5, 10, 2), { status: 404 });
  } finally {
    h.restore();
  }
  h = setupCondenacao({ status: 'Processando' });
  try {
    await assert.rejects(() => h.service.definirCondenacao(5, 10, 1), { status: 409 });
    assert.equal(h.gravados.length, 0);
  } finally {
    h.restore();
  }
});
