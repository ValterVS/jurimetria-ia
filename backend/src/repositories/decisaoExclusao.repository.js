// Exclusão de uma sentença ou acórdão junto com tudo o que veio dele.
//
// Tudo na mesma transação (ou desfaz tudo, ou nada):
//  1. os pedidos do processo que receberam dados desta decisão (resultado,
//     fundamentação, juiz/relator) voltam ao estado anterior à análise;
//  2. pedidos que nasceram da análise (criado_pela_analise) e ficaram sem
//     resultado em qualquer instância são excluídos;
//  3. com `excluirPedidos`, também saem os pedidos cadastrados à mão que só
//     tinham dados desta decisão (útil para decisões antigas, anteriores ao
//     controle de origem);
//  4. a decisão e a análise de IA são excluídas.
// Catálogos compartilhados (tribunal, juiz, desembargador, tipos, pedidos do
// catálogo) não são apagados: pertencem a todas as empresas.
const pool = require('../config/db');

// Os nomes de tabela/coluna vêm daqui (nunca da requisição).
const CONFIG = {
  sentenca: {
    tabela: 'sentenca',
    idColuna: 'id_sentenca',
    // colunas do vínculo preenchidas por esta instância
    limpar: `id_sentenca = NULL, resultado_sentenca = NULL, fundamentacao_sentenca = NULL,
             id_juiz = NULL, resultado = resultado_acordao, reformado = NULL`,
    outraInstancia: 'resultado_acordao',
  },
  acordao: {
    tabela: 'acordao',
    idColuna: 'id_acordao',
    limpar: `id_acordao = NULL, resultado_acordao = NULL, fundamentacao_acordao = NULL,
             id_desembargador = NULL, resultado = resultado_sentenca, reformado = NULL`,
    outraInstancia: 'resultado_sentenca',
  },
};

/**
 * @returns {Promise<{ pedidos_excluidos: number, pedidos_atualizados: number } | null>}
 *          null se a decisão não existe
 */
async function excluirDecisao(tipo, id, { excluirPedidos = false } = {}) {
  const cfg = CONFIG[tipo];
  if (!cfg) throw new Error(`Tipo de decisão inválido: ${tipo}`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: decisao } = await client.query(
      `SELECT id_processo, id_analise FROM ${cfg.tabela} WHERE ${cfg.idColuna} = $1 FOR UPDATE`,
      [id]
    );
    if (decisao.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const { id_processo: idProcesso, id_analise: idAnalise } = decisao[0];

    // 1) desfaz o que esta decisão gravou nos pedidos do processo
    const { rows: afetados } = await client.query(
      `UPDATE processo_pedidos
       SET ${cfg.limpar}
       WHERE id_processo = $1 AND ${cfg.idColuna} = $2
       RETURNING id_processo_pedido, criado_pela_analise, ${cfg.outraInstancia} AS resultado_outra_instancia`,
      [idProcesso, id]
    );

    // 2) e 3) exclui os pedidos que ficaram sem nenhum resultado
    const paraExcluir = afetados
      .filter((p) => p.resultado_outra_instancia == null && (p.criado_pela_analise || excluirPedidos))
      .map((p) => p.id_processo_pedido);
    if (paraExcluir.length > 0) {
      await client.query('DELETE FROM processo_pedidos WHERE id_processo_pedido = ANY($1::int[])', [paraExcluir]);
    }

    // 4) a decisão primeiro (ela referencia a análise), depois a análise
    await client.query(`DELETE FROM ${cfg.tabela} WHERE ${cfg.idColuna} = $1`, [id]);
    if (idAnalise) {
      await client.query('DELETE FROM analise_decisao WHERE id_analise = $1', [idAnalise]);
    }

    await client.query('COMMIT');
    return {
      pedidos_excluidos: paraExcluir.length,
      pedidos_atualizados: afetados.length - paraExcluir.length,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { excluirDecisao };
