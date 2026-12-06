// Correção manual do resultado dos pedidos de uma análise de IA: a IA pode
// errar (ou deixar o pedido como "não identificado"), então o usuário pode
// definir se cada pedido foi procedente, improcedente ou parcialmente
// procedente. A jurimetria e o status do processo passam a usar o valor corrigido.
const analiseDecisaoRepository = require('../repositories/analiseDecisao.repository');
const processoPedidoRepository = require('../repositories/processoPedido.repository');
const { httpError } = require('../utils/httpError');

const RESULTADOS = ['procedente', 'improcedente', 'parcialmente_procedente'];

// Confere que a análise existe, é da empresa e já terminou.
async function decisaoDaAnalise(idAnalise, idEmpresa) {
  const decisao = await analiseDecisaoRepository.findDecisao(idAnalise);
  if (!decisao || decisao.id_empresa !== idEmpresa) {
    throw httpError(404, 'Análise não encontrada.');
  }
  return decisao;
}

async function listar(idAnalise, idEmpresa) {
  const decisao = await decisaoDaAnalise(idAnalise, idEmpresa);
  const pedidos = await processoPedidoRepository.findByDecisao(decisao.tipo, decisao.id_decisao);
  return { tipo_decisao: decisao.tipo, pedidos };
}

async function corrigirResultado(idAnalise, idVinculo, resultado, idEmpresa) {
  if (resultado !== null && !RESULTADOS.includes(resultado)) {
    throw httpError(400, 'Resultado inválido. Use procedente, improcedente, parcialmente_procedente ou vazio.');
  }
  const decisao = await decisaoDaAnalise(idAnalise, idEmpresa);

  const analise = await analiseDecisaoRepository.findById(idAnalise);
  if (!analise || analise.status !== 'Concluída') {
    throw httpError(409, 'A análise ainda não foi concluída.');
  }

  const atualizado = await processoPedidoRepository.corrigirResultado(
    decisao.tipo,
    decisao.id_decisao,
    idVinculo,
    resultado
  );
  if (!atualizado) throw httpError(404, 'Pedido não encontrado nesta análise.');
  return atualizado;
}

module.exports = { listar, corrigirResultado, RESULTADOS };
