const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { mockModule, clearCache } = require('../helpers/mockRequire');

const R = (rel) => require.resolve(path.resolve(__dirname, '../../src', rel));
const paths = {
  sentencaRepo: R('repositories/sentenca.repository.js'),
  acordaoRepo: R('repositories/acordao.repository.js'),
  processoRepo: R('repositories/processo.repository.js'),
  cadastros: R('repositories/cadastros.repository.js'),
  analise: R('repositories/analiseDecisao.repository.js'),
  exclusao: R('repositories/decisaoExclusao.repository.js'),
  sentencaService: R('services/sentenca.service.js'),
  acordaoService: R('services/acordao.service.js'),
};

function setup({ decisao, statusAnalise = 'Concluída', excluir = async () => ({ pedidos_excluidos: 1, pedidos_atualizados: 0 }) }) {
  const chamadas = [];
  const restores = [
    mockModule(paths.sentencaRepo, { findById: async () => decisao }),
    mockModule(paths.acordaoRepo, { findById: async () => decisao }),
    mockModule(paths.processoRepo, { findById: async (id, empresa) => (empresa === 1 ? { id_processo: id } : null) }),
    mockModule(paths.cadastros, {}),
    mockModule(paths.analise, { findById: async () => ({ id_analise: 5, status: statusAnalise }) }),
    mockModule(paths.exclusao, {
      excluirDecisao: async (...args) => {
        chamadas.push(args);
        return excluir(...args);
      },
    }),
  ];
  clearCache(paths.sentencaService, paths.acordaoService);
  return {
    chamadas,
    sentencaService: require(paths.sentencaService),
    acordaoService: require(paths.acordaoService),
    restore: () => {
      restores.forEach((r) => r());
      clearCache(paths.sentencaService, paths.acordaoService);
    },
  };
}

test('excluir sentença repassa excluirPedidos e devolve o resumo', async () => {
  const h = setup({ decisao: { id_sentenca: 7, id_processo: 10, id_analise: 5 } });
  try {
    const r = await h.sentencaService.remove(7, 1, { excluirPedidos: true });
    assert.deepEqual(r, { pedidos_excluidos: 1, pedidos_atualizados: 0 });
    assert.deepEqual(h.chamadas[0], ['sentenca', 7, { excluirPedidos: true }]);
  } finally {
    h.restore();
  }
});

test('excluir acórdão usa o tipo acordao e, por padrão, não exclui pedidos cadastrados à mão', async () => {
  const h = setup({ decisao: { id_acordao: 3, id_processo: 10, id_analise: 5 } });
  try {
    await h.acordaoService.remove(3, 1);
    assert.deepEqual(h.chamadas[0], ['acordao', 3, { excluirPedidos: false }]);
  } finally {
    h.restore();
  }
});

test('análise ainda em andamento: 409 e nada é excluído', async () => {
  for (const status of ['Pendente', 'Em Análise']) {
    const h = setup({ decisao: { id_sentenca: 7, id_processo: 10, id_analise: 5 }, statusAnalise: status });
    try {
      await assert.rejects(() => h.sentencaService.remove(7, 1), (e) => e.status === 409);
      assert.equal(h.chamadas.length, 0);
    } finally {
      h.restore();
    }
  }
});

test('análise com erro pode ser excluída (decisão sem resultado útil)', async () => {
  const h = setup({ decisao: { id_sentenca: 7, id_processo: 10, id_analise: 5 }, statusAnalise: 'Erro' });
  try {
    await h.sentencaService.remove(7, 1);
    assert.equal(h.chamadas.length, 1);
  } finally {
    h.restore();
  }
});

test('decisão de processo de outra empresa: 404, nada é excluído', async () => {
  const h = setup({ decisao: { id_sentenca: 7, id_processo: 10, id_analise: 5 } });
  try {
    await assert.rejects(() => h.sentencaService.remove(7, 2), (e) => e.status === 404);
    assert.equal(h.chamadas.length, 0);
  } finally {
    h.restore();
  }
});

test('decisão que sumiu entre a checagem e a exclusão: 404', async () => {
  const h = setup({ decisao: { id_acordao: 3, id_processo: 10, id_analise: null }, excluir: async () => null });
  try {
    await assert.rejects(() => h.acordaoService.remove(3, 1), (e) => e.status === 404);
  } finally {
    h.restore();
  }
});
