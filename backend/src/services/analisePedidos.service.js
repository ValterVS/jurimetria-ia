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

const VALOR_MAXIMO = 9999999999999; // cabe em NUMERIC(15,2)

// Valor da condenação informado pelo usuário quando a IA não o identificou
// (ou para corrigi-lo). null remove o valor manual e volta ao da IA.
async function definirCondenacao(idAnalise, valor, idEmpresa) {
  let numero = null;
  if (valor !== null && valor !== undefined && valor !== '') {
    numero = typeof valor === 'number' ? valor : Number(String(valor).replace(',', '.'));
    if (!Number.isFinite(numero) || numero < 0 || numero > VALOR_MAXIMO) {
      throw httpError(400, 'Valor da condenação inválido. Informe um número maior ou igual a zero.');
    }
    numero = Math.round(numero * 100) / 100;
  }

  await decisaoDaAnalise(idAnalise, idEmpresa);
  const analise = await analiseDecisaoRepository.findById(idAnalise);
  if (!analise || analise.status !== 'Concluída') {
    throw httpError(409, 'A análise ainda não foi concluída.');
  }
  return analiseDecisaoRepository.setValorCondenacaoManual(idAnalise, numero);
}

module.exports = { listar, corrigirResultado, definirCondenacao, RESULTADOS };
