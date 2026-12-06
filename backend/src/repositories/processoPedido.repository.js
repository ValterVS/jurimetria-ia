const pool = require('../config/db');

const SELECT_BASE = `
  SELECT
    pp.id_processo_pedido, pp.id_processo, pp.id_pedido, pp.descricao, pp.valor,
    pp.resultado, pp.reformado,
    pp.id_juiz, j.nome_juiz, pp.resultado_sentenca,
    pp.id_desembargador, d.nome_desembargador, pp.resultado_acordao,
    pe.nome_pedido
  FROM processo_pedidos pp
  JOIN pedidos pe ON pe.id_pedido = pp.id_pedido
  LEFT JOIN juiz j ON j.id_juiz = pp.id_juiz
  LEFT JOIN desembargador d ON d.id_desembargador = pp.id_desembargador
`;

async function findByProcesso(idProcesso) {
  const { rows } = await pool.query(
    `${SELECT_BASE} WHERE pp.id_processo = $1 ORDER BY pe.nome_pedido ASC, pp.descricao ASC NULLS FIRST, pp.id_processo_pedido ASC`,
    [idProcesso]
  );
  return rows;
}

async function findOne(idProcesso, idVinculo) {
  const { rows } = await pool.query(
    `${SELECT_BASE} WHERE pp.id_processo = $1 AND pp.id_processo_pedido = $2`,
    [idProcesso, idVinculo]
  );
  return rows[0] || null;
}

// `criado_pela_analise`: o vínculo nasceu de uma análise de IA (e não de um
// cadastro manual). É o que permite desfazer tudo ao excluir a decisão.
async function create(
  idProcesso,
  { id_pedido, descricao = null, valor = null, resultado = null, criado_pela_analise = false }
) {
  const { rows } = await pool.query(
    `INSERT INTO processo_pedidos (id_processo, id_pedido, descricao, valor, resultado, criado_pela_analise)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_processo_pedido`,
    [idProcesso, id_pedido, descricao, valor, resultado, criado_pela_analise]
  );
  return findOne(idProcesso, rows[0].id_processo_pedido);
}

// Edição manual. A descrição só muda quando é informada.
async function update(idProcesso, idVinculo, { valor = null, resultado = null, descricao }) {
  const sets = ['valor = $1', 'resultado = $2'];
  const params = [valor, resultado];
  if (descricao !== undefined) {
    params.push(descricao);
    sets.push(`descricao = $${params.length}`);
  }
  params.push(idProcesso, idVinculo);

  await pool.query(
    `UPDATE processo_pedidos SET ${sets.join(', ')}
     WHERE id_processo = $${params.length - 1} AND id_processo_pedido = $${params.length}`,
    params
  );
  return findOne(idProcesso, idVinculo);
}

// Análise de SENTENÇA (1º grau): grava o resultado da sentença e o juiz que a
// proferiu. O resultado atual só muda se ainda não houver acórdão; se já
// houver, apenas a marca de reforma é recalculada.
async function registrarSentenca(idVinculo, { valor, resultado, id_juiz, descricao, fundamentacao, id_sentenca }) {
  await pool.query(
    `UPDATE processo_pedidos
     SET valor = COALESCE($1, valor),
         revisado_manualmente = FALSE,
         id_sentenca = $7,
         resultado_sentenca = $2::varchar,
         id_juiz = $3,
         descricao = COALESCE(descricao, $5),
         fundamentacao_sentenca = COALESCE($6, fundamentacao_sentenca),
         resultado = CASE WHEN resultado_acordao IS NULL THEN $2::varchar ELSE resultado END,
         reformado = CASE
           WHEN resultado_acordao IS NOT NULL AND $2::varchar IS NOT NULL THEN resultado_acordao <> $2::varchar
           ELSE reformado END
     WHERE id_processo_pedido = $4`,
    [valor ?? null, resultado ?? null, id_juiz ?? null, idVinculo, descricao ?? null, fundamentacao ?? null, id_sentenca ?? null]
  );
}

// Análise de ACÓRDÃO (2º grau): grava o resultado do acórdão e o relator,
// atualiza o resultado atual (status) e sinaliza a reforma quando difere da
// sentença. Juiz e resultado da sentença nunca são alterados aqui.
async function registrarAcordao(idVinculo, { valor, resultado, id_desembargador, descricao, fundamentacao, id_acordao }) {
  await pool.query(
    `UPDATE processo_pedidos
     SET valor = COALESCE($1, valor),
         revisado_manualmente = FALSE,
         id_acordao = $7,
         resultado_acordao = $2::varchar,
         id_desembargador = $3,
         descricao = COALESCE(descricao, $5),
         fundamentacao_acordao = COALESCE($6, fundamentacao_acordao),
         resultado = COALESCE($2::varchar, resultado),
         reformado = CASE
           WHEN $2::varchar IS NOT NULL AND resultado_sentenca IS NOT NULL THEN $2::varchar <> resultado_sentenca
           ELSE reformado END
     WHERE id_processo_pedido = $4`,
    [valor ?? null, resultado ?? null, id_desembargador ?? null, idVinculo, descricao ?? null, fundamentacao ?? null, id_acordao ?? null]
  );
}

// Marca o juiz nos pedidos que a IA não mencionou na sentença, sem mexer no
// resultado (ficam como "sem resultado" para aquele juiz). `idSentenca` guarda
// de qual sentença veio o juiz, para desfazer ao excluí-la.
async function definirJuizNosPedidos(idVinculos, idJuiz, idSentenca = null) {
  if (!idVinculos.length) return;
  await pool.query(
    'UPDATE processo_pedidos SET id_juiz = $1, id_sentenca = $3 WHERE id_processo_pedido = ANY($2::int[])',
    [idJuiz, idVinculos, idSentenca]
  );
}

// Pedidos do processo preenchidos por uma decisão (para a tela de correção da
// análise). `resultado` é o da instância da decisão (sentença ou acórdão).
const INSTANCIAS = {
  sentenca: { slot: 'id_sentenca', resultado: 'resultado_sentenca', fundamentacao: 'fundamentacao_sentenca' },
  acordao: { slot: 'id_acordao', resultado: 'resultado_acordao', fundamentacao: 'fundamentacao_acordao' },
};

async function findByDecisao(tipo, idDecisao) {
  const c = INSTANCIAS[tipo];
  const { rows } = await pool.query(
    `SELECT pp.id_processo_pedido, pe.nome_pedido, pp.descricao,
            pp.${c.resultado} AS resultado, pp.${c.fundamentacao} AS fundamentacao,
            pp.revisado_manualmente
     FROM processo_pedidos pp
     JOIN pedidos pe ON pe.id_pedido = pp.id_pedido
     WHERE pp.${c.slot} = $1
     ORDER BY pe.nome_pedido ASC, pp.descricao ASC NULLS FIRST, pp.id_processo_pedido ASC`,
    [idDecisao]
  );
  return rows;
}

// Correção manual do resultado de um pedido naquela instância. Recalcula o
// resultado atual (status) e a marca de reforma, como na análise da IA.
// Retorna a linha atualizada, ou null se o pedido não pertence à decisão.
async function corrigirResultado(tipo, idDecisao, idVinculo, resultado) {
  const sql =
    tipo === 'sentenca'
      ? `UPDATE processo_pedidos
         SET resultado_sentenca = $1::varchar,
             revisado_manualmente = TRUE,
             resultado = CASE WHEN resultado_acordao IS NULL THEN $1::varchar ELSE resultado END,
             reformado = CASE WHEN resultado_acordao IS NOT NULL AND $1::varchar IS NOT NULL
                              THEN resultado_acordao <> $1::varchar ELSE NULL END
         WHERE id_processo_pedido = $2 AND id_sentenca = $3
         RETURNING id_processo_pedido`
      : `UPDATE processo_pedidos
         SET resultado_acordao = $1::varchar,
             revisado_manualmente = TRUE,
             resultado = COALESCE($1::varchar, resultado_sentenca),
             reformado = CASE WHEN $1::varchar IS NOT NULL AND resultado_sentenca IS NOT NULL
                              THEN $1::varchar <> resultado_sentenca ELSE NULL END
         WHERE id_processo_pedido = $2 AND id_acordao = $3
         RETURNING id_processo_pedido`;
  const { rows } = await pool.query(sql, [resultado ?? null, idVinculo, idDecisao]);
  if (rows.length === 0) return null;
  const todos = await findByDecisao(tipo, idDecisao);
  return todos.find((p) => p.id_processo_pedido === idVinculo) || null;
}

async function remove(idProcesso, idVinculo) {
  const { rowCount } = await pool.query(
    'DELETE FROM processo_pedidos WHERE id_processo = $1 AND id_processo_pedido = $2',
    [idProcesso, idVinculo]
  );
  return rowCount > 0;
}

module.exports = {
  findByProcesso,
  findOne,
  create,
  update,
  registrarSentenca,
  registrarAcordao,
  definirJuizNosPedidos,
  findByDecisao,
  corrigirResultado,
  remove,
};
