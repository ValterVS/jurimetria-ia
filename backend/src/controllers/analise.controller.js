const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const decisionAnalysisService = require('../ai/decisionAnalysisService');
const analisePedidosService = require('../services/analisePedidos.service');

function parseId(rawId, label = 'Análise') {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw httpError(400, `${label}: id inválido.`);
  }
  return id;
}

const getById = asyncHandler(async (req, res) => {
  const analise = await decisionAnalysisService.getAnalysisById(parseId(req.params.id), req.empresa.id_empresa);
  res.json(analise);
});

// GET /api/analises/:id/pedidos - pedidos preenchidos por esta análise (editáveis)
const listarPedidos = asyncHandler(async (req, res) => {
  const dados = await analisePedidosService.listar(parseId(req.params.id), req.empresa.id_empresa);
  res.json(dados);
});

// PUT /api/analises/:id/pedidos/:idVinculo  { resultado: 'procedente' | ... | null }
const corrigirPedido = asyncHandler(async (req, res) => {
  const resultado = req.body?.resultado === '' ? null : req.body?.resultado ?? null;
  const pedido = await analisePedidosService.corrigirResultado(
    parseId(req.params.id),
    parseId(req.params.idVinculo, 'Pedido'),
    resultado,
    req.empresa.id_empresa
  );
  res.json(pedido);
});

// PUT /api/analises/:id/condenacao  { valor: number | null }
const definirCondenacao = asyncHandler(async (req, res) => {
  const analise = await analisePedidosService.definirCondenacao(
    parseId(req.params.id),
    req.body?.valor ?? null,
    req.empresa.id_empresa
  );
  res.json(analise);
});

module.exports = { getById, listarPedidos, corrigirPedido, definirCondenacao };
