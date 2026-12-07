// Trechos de SQL compartilhados pelo Dashboard e pelas listas de decisões, para
// que os dois sempre concordem sobre qual decisão vale e qual é a condenação.
//
// Decisão VIGENTE de um processo = a decisão com análise concluída mais
// recente: o acórdão prevalece sobre a sentença.

// JOIN LATERAL que traz a decisão vigente (v.tipo, v.id_decisao, v.id_analise)
// do processo indicado por `processoExpr` (ex.: 'p.id_processo').
function decisaoVigenteLateral(processoExpr, alias = 'v') {
  return `
    LEFT JOIN LATERAL (
      SELECT vx.tipo, vx.id_decisao, vx.id_analise
      FROM (
        SELECT 1 AS prioridade, 'acordao' AS tipo, vac.id_acordao AS id_decisao, vac.id_analise,
               vac.data_acordao AS data_ord, vac.id_acordao AS id_ord
        FROM acordao vac
        JOIN analise_decisao vadac ON vadac.id_analise = vac.id_analise
        WHERE vac.id_processo = ${processoExpr} AND vadac.insights_json IS NOT NULL
        UNION ALL
        SELECT 2, 'sentenca', vse.id_sentenca, vse.id_analise, NULL::date, vse.id_sentenca
        FROM sentenca vse
        JOIN analise_decisao vadse ON vadse.id_analise = vse.id_analise
        WHERE vse.id_processo = ${processoExpr} AND vadse.insights_json IS NOT NULL
      ) vx
      ORDER BY vx.prioridade, vx.data_ord DESC NULLS LAST, vx.id_ord DESC
      LIMIT 1
    ) ${alias} ON TRUE`;
}

// Colunas de condenação para as listas de decisões do processo. Exigem o
// JOIN com analise_decisao (alias `ad`), status_analise (alias `sa`) e o
// lateral da decisão vigente (alias `vig`).
//   - vigente: esta decisão é a que vale para o Dashboard;
//   - condenacao_pendente: análise concluída, decisão vigente e valor de
//     condenação ainda desconhecido (a IA não identificou e ninguém informou).
function colunasCondenacao(tipo, idDecisaoExpr) {
  const vigente = `(vig.tipo = '${tipo}' AND vig.id_decisao = ${idDecisaoExpr})`;
  return `
    ad.valor_condenacao_manual,
    ad.insights_json->>'resultado_geral' AS resultado_geral_ia,
    (ad.insights_json->'valores_identificados'->>'valor_condenacao')::numeric AS valor_condenacao_ia,
    COALESCE(${vigente}, FALSE) AS vigente,
    (COALESCE(${vigente}, FALSE)
      AND sa.tipo_analise = 'Concluída'
      AND ${condenacaoEfetiva('ad.insights_json', 'ad.valor_condenacao_manual')} IS NULL
    ) AS condenacao_pendente`;
}

// Valor de condenação efetivo de uma análise (NULL = desconhecido):
//   1. o valor informado pelo usuário;
//   2. senão, o valor que a IA identificou;
//   3. senão, 0 se o resultado geral foi improcedente;
//   4. senão, desconhecido (o processo fica pendente de informação).
function condenacaoEfetiva(insightsExpr, manualExpr) {
  return `CASE
    WHEN ${manualExpr} IS NOT NULL THEN ${manualExpr}
    WHEN ${insightsExpr} IS NULL THEN NULL
    WHEN ${insightsExpr}->'valores_identificados'->>'valor_condenacao' IS NOT NULL
      THEN (${insightsExpr}->'valores_identificados'->>'valor_condenacao')::numeric
    WHEN ${insightsExpr}->>'resultado_geral' = 'improcedente' THEN 0
    ELSE NULL
  END`;
}

module.exports = { decisaoVigenteLateral, condenacaoEfetiva, colunasCondenacao };
