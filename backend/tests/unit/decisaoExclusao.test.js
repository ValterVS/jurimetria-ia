const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { mockModule, clearCache } = require('../helpers/mockRequire');

const dbPath = require.resolve(path.resolve(__dirname, '../../src/config/db.js'));
const repoPath = require.resolve(path.resolve(__dirname, '../../src/repositories/decisaoExclusao.repository.js'));

// pool fake: registra cada query; `respostas` mapeia um trecho do SQL -> rows
function setup(respostas) {
  const calls = [];
  let liberado = false;
  const client = {
    query: async (sql, params = []) => {
      calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
      for (const [trecho, rows] of Object.entries(respostas)) {
        if (sql.includes(trecho)) return { rows: typeof rows === 'function' ? rows(params) : rows };
      }
      return { rows: [] };
    },
    release: () => {
      liberado = true;
    },
  };
  const restoreDb = mockModule(dbPath, { connect: async () => client });
  clearCache(repoPath);
  return {
    calls,
    repo: require(repoPath),
    liberado: () => liberado,
    restore: () => {
      restoreDb();
      clearCache(repoPath);
    },
  };
}

const sqls = (calls) => calls.map((c) => c.sql);

test('excluir sentença: limpa o 1º grau, apaga pedidos criados pela IA e a análise, tudo em transação', async () => {
  const h = setup({
    'FOR UPDATE': [{ id_processo: 10, id_analise: 55 }],
    'UPDATE processo_pedidos': [
      // criado pela IA, sem acórdão -> sai
      { id_processo_pedido: 1, criado_pela_analise: true, resultado_outra_instancia: null },
      // cadastrado à mão -> só é limpo
      { id_processo_pedido: 2, criado_pela_analise: false, resultado_outra_instancia: null },
      // criado pela IA, mas o acórdão já decidiu -> fica
      { id_processo_pedido: 3, criado_pela_analise: true, resultado_outra_instancia: 'procedente' },
    ],
  });
  try {
    const r = await h.repo.excluirDecisao('sentenca', 7);
    assert.deepEqual(r, { pedidos_excluidos: 1, pedidos_atualizados: 2 });

    const s = sqls(h.calls);
    assert.equal(s[0], 'BEGIN');
    assert.ok(s.at(-1) === 'COMMIT');
    const del = h.calls.find((c) => c.sql.startsWith('DELETE FROM processo_pedidos'));
    assert.deepEqual(del.params, [[1]]);

    const up = h.calls.find((c) => c.sql.startsWith('UPDATE processo_pedidos'));
    assert.match(up.sql, /id_sentenca = NULL/);
    assert.match(up.sql, /resultado = resultado_acordao/);
    assert.deepEqual(up.params, [10, 7]);

    // a decisão é apagada antes da análise (a decisão referencia a análise)
    const iDecisao = s.findIndex((x) => x.startsWith('DELETE FROM sentenca'));
    const iAnalise = s.findIndex((x) => x.startsWith('DELETE FROM analise_decisao'));
    assert.ok(iDecisao > 0 && iAnalise > iDecisao);
    assert.deepEqual(h.calls[iAnalise].params, [55]);
    assert.equal(h.liberado(), true);
  } finally {
    h.restore();
  }
});

test('excluir acórdão: usa as colunas do 2º grau e preserva o resultado da sentença', async () => {
  const h = setup({
    'FOR UPDATE': [{ id_processo: 10, id_analise: null }],
    'UPDATE processo_pedidos': [{ id_processo_pedido: 4, criado_pela_analise: false, resultado_outra_instancia: 'improcedente' }],
  });
  try {
    const r = await h.repo.excluirDecisao('acordao', 3);
    assert.deepEqual(r, { pedidos_excluidos: 0, pedidos_atualizados: 1 });
    const up = h.calls.find((c) => c.sql.startsWith('UPDATE processo_pedidos'));
    assert.match(up.sql, /id_acordao = NULL/);
    assert.match(up.sql, /id_desembargador = NULL/);
    assert.match(up.sql, /resultado = resultado_sentenca/);
    // sem análise vinculada: nada a apagar em analise_decisao
    assert.equal(h.calls.some((c) => c.sql.startsWith('DELETE FROM analise_decisao')), false);
    assert.equal(h.calls.some((c) => c.sql.startsWith('DELETE FROM processo_pedidos')), false);
  } finally {
    h.restore();
  }
});

test('excluirPedidos: apaga também os cadastrados à mão, mas nunca os que têm resultado na outra instância', async () => {
  const h = setup({
    'FOR UPDATE': [{ id_processo: 10, id_analise: 9 }],
    'UPDATE processo_pedidos': [
      { id_processo_pedido: 1, criado_pela_analise: false, resultado_outra_instancia: null },
      { id_processo_pedido: 2, criado_pela_analise: false, resultado_outra_instancia: 'procedente' },
    ],
  });
  try {
    const r = await h.repo.excluirDecisao('sentenca', 7, { excluirPedidos: true });
    assert.deepEqual(r, { pedidos_excluidos: 1, pedidos_atualizados: 1 });
    const del = h.calls.find((c) => c.sql.startsWith('DELETE FROM processo_pedidos'));
    assert.deepEqual(del.params, [[1]]);
  } finally {
    h.restore();
  }
});

test('decisão inexistente: retorna null e desfaz a transação', async () => {
  const h = setup({ 'FOR UPDATE': [] });
  try {
    assert.equal(await h.repo.excluirDecisao('sentenca', 999), null);
    const s = sqls(h.calls);
    assert.deepEqual(s, [s[0], s[1], 'ROLLBACK']);
    assert.equal(h.liberado(), true);
  } finally {
    h.restore();
  }
});

test('erro no meio faz ROLLBACK, relança e libera a conexão', async () => {
  const h = setup({
    'FOR UPDATE': [{ id_processo: 10, id_analise: 9 }],
    'UPDATE processo_pedidos': () => {
      throw new Error('falha no banco');
    },
  });
  try {
    await assert.rejects(() => h.repo.excluirDecisao('sentenca', 7), /falha no banco/);
    assert.equal(sqls(h.calls).at(-1), 'ROLLBACK');
    assert.equal(h.liberado(), true);
  } finally {
    h.restore();
  }
});

test('tipo inválido é recusado antes de abrir transação', async () => {
  const h = setup({});
  try {
    await assert.rejects(() => h.repo.excluirDecisao('processo; DROP TABLE x', 1), /inválido/);
    assert.equal(h.calls.length, 0);
  } finally {
    h.restore();
  }
});
