const { Router } = require('express');
const controller = require('../controllers/analise.controller');

// GET /api/analises/:id - usado pelo frontend para polling de status
// GET /api/analises/:id/pedidos - pedidos da análise, para correção manual
// PUT /api/analises/:id/pedidos/:idVinculo - corrige o resultado de um pedido
// PUT /api/analises/:id/condenacao - informa o valor da condenação manualmente
const router = Router();

router.get('/:id', controller.getById);
router.get('/:id/pedidos', controller.listarPedidos);
router.put('/:id/pedidos/:idVinculo', controller.corrigirPedido);
router.put('/:id/condenacao', controller.definirCondenacao);

module.exports = router;
