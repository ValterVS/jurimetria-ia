const dashboardRepository = require('../repositories/dashboard.repository');

async function getDashboard(idEmpresa) {
  const [totais, porCategoria, porSituacao, topPedidos, condenacao, semCondenacao] = await Promise.all([
    dashboardRepository.getTotais(idEmpresa),
    dashboardRepository.getPorCategoria(idEmpresa),
    dashboardRepository.getPorSituacao(idEmpresa),
    dashboardRepository.getTopPedidos(idEmpresa, 10),
    dashboardRepository.getCondenacao(idEmpresa),
    dashboardRepository.getSemCondenacao(idEmpresa, 20),
  ]);

  return {
    total_processos: totais.total_processos,
    valor_total_causas: Number(totais.valor_total_causas),
    valor_total_condenacao: Number(condenacao.valor_total_condenacao),
    // valor da causa menos condenação nos processos com decisão analisada
    // (improcedente = condenação 0)
    valor_total_beneficio: Number(condenacao.valor_total_beneficio),
    processos_no_calculo: condenacao.processos_no_calculo,
    // processos analisados sem valor de condenação (IA não identificou e o
    // usuário ainda não informou): ficam fora do cálculo até serem preenchidos
    processos_sem_valor_condenacao: {
      total: semCondenacao.total,
      itens: semCondenacao.itens.map((i) => ({
        ...i,
        valor_causa: i.valor_causa === null || i.valor_causa === undefined ? null : Number(i.valor_causa),
      })),
    },
    processos_por_categoria: porCategoria,
    processos_por_situacao: porSituacao,
    top_pedidos: topPedidos,
  };
}

module.exports = { getDashboard };
