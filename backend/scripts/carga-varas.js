// Carga nacional de comarcas e varas.
//
// Lê da API pública do DataJud (CNJ) os órgãos julgadores de cada tribunal,
// organiza em comarca (município sede, nome oficial do IBGE) e vara, e grava no
// banco apontado por DATABASE_URL. Idempotente: nunca apaga nem duplica nada
// (compara sem acento e sem diferença de maiúsculas/minúsculas).
//
//   npm run carga:varas                          -> todos os tribunais, grava no banco
//   npm run carga:varas -- --tribunal=trt15,tjsp -> só alguns (alias do DataJud)
//   npm run carga:varas -- --dry-run             -> não grava; só mostra contagens e o relatório
//   npm run carga:varas -- --sql=saida.sql       -> gera um arquivo SQL em vez de gravar
//   npm run carga:varas -- --refazer             -> ignora o cache e consulta tudo de novo
//
// A consulta ao DataJud é lenta (30 a 60 s por tribunal) e fica em cache em
// backend/.cache-carga, então dá para interromper e continuar depois.
// Chave pública do DataJud: https://datajud-wiki.cnj.jus.br/api-publica/acesso
// (pode ser trocada pelo CNJ; defina DATAJUD_API_KEY no .env se isso acontecer).
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  chave,
  montarMunicipios,
  ibgeParaLista,
  listarTribunais,
  processarTribunal,
  SUPERIORES,
} = require('../src/utils/cargaJudiciaria');

const DATAJUD_URL = 'https://api-publica.datajud.cnj.jus.br';
const DATAJUD_KEY =
  process.env.DATAJUD_API_KEY || 'cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==';
const IBGE_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios';
const CACHE_DIR = path.resolve(__dirname, '../.cache-carga');
const CONCORRENCIA = 3;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  }),
);

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function chamar(url, opcoes, tentativas = 6) {
  let ultimo;
  for (let i = 0; i < tentativas; i++) {
    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), 240000);
    try {
      const resp = await fetch(url, { ...opcoes, signal: controle.signal });
      clearTimeout(timer);
      if (resp.ok) return resp.json();
      ultimo = new Error(`HTTP ${resp.status}`);
      if (resp.status === 404) throw Object.assign(ultimo, { definitivo: true });
      if (![429, 500, 502, 503, 504].includes(resp.status)) {
        throw Object.assign(ultimo, { definitivo: true });
      }
    } catch (err) {
      clearTimeout(timer);
      ultimo = err;
      if (err.definitivo) throw err;
    }
    await dormir(3000 * (i + 1));
  }
  throw ultimo;
}

async function buscarMunicipios() {
  console.log('[carga] Baixando a lista de municípios do IBGE ...');
  const json = await chamar(IBGE_URL, {});
  return montarMunicipios(ibgeParaLista(json));
}

async function buscarOrgaos(tribunal, refazer) {
  const arquivo = path.join(CACHE_DIR, `${tribunal.alias}.json`);
  if (!refazer && fs.existsSync(arquivo)) return JSON.parse(fs.readFileSync(arquivo, 'utf8'));

  const corpo = {
    size: 0,
    track_total_hits: false,
    aggs: {
      oj: {
        terms: { field: 'orgaoJulgador.nome.keyword', size: 10000 },
        aggs: { mun: { terms: { field: 'orgaoJulgador.codigoMunicipioIBGE', size: 1 } } },
      },
    },
  };
  const url = `${DATAJUD_URL}/api_publica_${tribunal.alias.replace('-', '_')}/_search`;
  const json = await chamar(url, {
    method: 'POST',
    headers: { Authorization: `APIKey ${DATAJUD_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const orgaos = json.aggregations.oj.buckets.map((b) => ({
    nome: b.key,
    ibge: b.mun.buckets[0]?.key || null,
  }));
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(arquivo, JSON.stringify(orgaos));
  return orgaos;
}

// ---------- grava no banco ----------

async function gravarNoBanco(pool, nomeTribunal, linhas) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'INSERT INTO tribunal (nome_tribunal) VALUES ($1) ON CONFLICT (nome_tribunal) DO NOTHING',
      [nomeTribunal],
    );
    const { rows: t } = await client.query(
      'SELECT id_tribunal FROM tribunal WHERE nome_tribunal = $1',
      [nomeTribunal],
    );
    const idTribunal = t[0].id_tribunal;

    const comarcas = new Map(); // chave -> id
    const { rows: ja } = await client.query(
      'SELECT id_comarca, nome_comarca FROM comarca WHERE id_tribunal = $1',
      [idTribunal],
    );
    ja.forEach((c) => comarcas.set(chave(c.nome_comarca), c.id_comarca));

    const novasComarcas = [...new Set(linhas.map((l) => l.comarca))].filter(
      (n) => !comarcas.has(chave(n)),
    );
    if (novasComarcas.length) {
      const { rows } = await client.query(
        'INSERT INTO comarca (nome_comarca, id_tribunal) SELECT unnest($1::text[]), $2 RETURNING id_comarca, nome_comarca',
        [novasComarcas, idTribunal],
      );
      rows.forEach((c) => comarcas.set(chave(c.nome_comarca), c.id_comarca));
    }

    const existentes = new Set();
    const { rows: vs } = await client.query(
      `SELECT v.nome_vara, v.id_comarca FROM vara v
         JOIN comarca c ON c.id_comarca = v.id_comarca WHERE c.id_tribunal = $1`,
      [idTribunal],
    );
    vs.forEach((v) => existentes.add(`${v.id_comarca}|${chave(v.nome_vara)}`));

    const nomes = [];
    const ids = [];
    for (const l of linhas) {
      const idComarca = comarcas.get(chave(l.comarca));
      if (existentes.has(`${idComarca}|${chave(l.vara)}`)) continue;
      nomes.push(l.vara);
      ids.push(idComarca);
    }
    if (nomes.length) {
      await client.query(
        'INSERT INTO vara (nome_vara, id_comarca) SELECT * FROM unnest($1::text[], $2::int[])',
        [nomes, ids],
      );
    }
    await client.query('COMMIT');
    return { comarcas: novasComarcas.length, varas: nomes.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ---------- gera SQL ----------

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SQL_CHAVE = (col) =>
  `btrim(regexp_replace(regexp_replace(translate(lower(${col}), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9'' ]+', ' ', 'g'), '\\s+', ' ', 'g'))`;

function gerarSql(blocos) {
  const valores = [];
  for (const b of blocos) {
    for (const l of b.linhas) {
      valores.push(`    (${q(b.nome)}, ${q(l.comarca)}, ${q(chave(l.comarca))}, ${q(l.vara)}, ${q(chave(l.vara))})`);
    }
  }
  const nomesTribunais = blocos.map((b) => `(${q(b.nome)})`).join(',\n    ');
  return `-- Carga nacional de comarcas e varas (gerado por backend/scripts/carga-varas.js)
-- Fonte: órgãos julgadores do DataJud/CNJ + municípios do IBGE.
-- Idempotente: pode rodar várias vezes; não duplica nem apaga nada.

BEGIN;

INSERT INTO tribunal (nome_tribunal)
SELECT v.t FROM (VALUES
    ${nomesTribunais}
) AS v(t)
WHERE NOT EXISTS (SELECT 1 FROM tribunal x WHERE x.nome_tribunal = v.t);

CREATE TEMP TABLE _carga (
    tribunal      TEXT,
    comarca       TEXT,
    chave_comarca TEXT,
    vara          TEXT,
    chave_vara    TEXT
) ON COMMIT DROP;

INSERT INTO _carga (tribunal, comarca, chave_comarca, vara, chave_vara) VALUES
${valores.join(',\n')};

INSERT INTO comarca (nome_comarca, id_tribunal)
SELECT DISTINCT ON (t.id_tribunal, c.chave_comarca) c.comarca, t.id_tribunal
FROM _carga c
JOIN tribunal t ON t.nome_tribunal = c.tribunal
WHERE NOT EXISTS (
    SELECT 1 FROM comarca x
    WHERE x.id_tribunal = t.id_tribunal AND ${SQL_CHAVE('x.nome_comarca')} = c.chave_comarca
);

INSERT INTO vara (nome_vara, id_comarca)
SELECT DISTINCT ON (cm.id_comarca, c.chave_vara) c.vara, cm.id_comarca
FROM _carga c
JOIN tribunal t ON t.nome_tribunal = c.tribunal
JOIN comarca cm ON cm.id_tribunal = t.id_tribunal AND ${SQL_CHAVE('cm.nome_comarca')} = c.chave_comarca
WHERE NOT EXISTS (
    SELECT 1 FROM vara x
    WHERE x.id_comarca = cm.id_comarca AND ${SQL_CHAVE('x.nome_vara')} = c.chave_vara
);

COMMIT;
`;
}

// ---------- principal ----------

async function main() {
  const soSql = typeof args.sql === 'string';
  const seco = Boolean(args['dry-run']);
  const filtro = typeof args.tribunal === 'string' ? args.tribunal.toLowerCase().split(',') : null;

  let tribunais = listarTribunais();
  if (filtro) tribunais = tribunais.filter((t) => filtro.includes(t.alias));
  const superiores = filtro ? [] : SUPERIORES;

  if (!soSql && !seco && !process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida. Configure o backend/.env (ou use --dry-run / --sql=arquivo).');
  }

  const municipios = await buscarMunicipios();
  const blocos = [];
  const relatorio = [];

  for (const s of superiores) {
    blocos.push({ nome: s.nome, linhas: s.varas.map((v) => ({ comarca: s.comarca, vara: v })) });
  }

  // consulta em paralelo limitado; o processamento é sequencial para manter a ordem
  const fila = [...tribunais];
  const resultados = new Map();
  async function trabalhador() {
    while (fila.length) {
      const t = fila.shift();
      const ini = Date.now();
      try {
        const orgaos = await buscarOrgaos(t, Boolean(args.refazer));
        resultados.set(t.alias, { orgaos });
        console.log(`[carga] ${t.alias}: ${orgaos.length} órgãos (${Math.round((Date.now() - ini) / 1000)}s)`);
      } catch (err) {
        resultados.set(t.alias, { erro: err.message });
        console.warn(`[carga] ${t.alias}: FALHOU (${err.message}) - rode de novo para tentar este.`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCORRENCIA }, trabalhador));

  for (const t of tribunais) {
    const r = resultados.get(t.alias);
    if (!r || r.erro) {
      relatorio.push(`## ${t.nome}\nNÃO CARREGADO: ${r?.erro || 'sem resposta'}\n`);
      continue;
    }
    const { linhas, descartados } = processarTribunal(t, r.orgaos, municipios);
    blocos.push({ nome: t.nome, linhas });
    relatorio.push(
      `## ${t.nome}\n${linhas.length} varas em ${new Set(linhas.map((l) => l.comarca)).size} comarcas; ${descartados.length} órgãos descartados.\n` +
        descartados.filter((d) => !/não é vara\/juízo|fora do padrão|vazio/.test(d)).slice(0, 60).map((d) => `  - ${d}`).join('\n') +
        '\n',
    );
  }

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(path.join(CACHE_DIR, 'relatorio.txt'), relatorio.join('\n'));
  const totalVaras = blocos.reduce((n, b) => n + b.linhas.length, 0);
  console.log(`[carga] ${blocos.length} tribunais, ${totalVaras} varas prontas. Relatório: backend/.cache-carga/relatorio.txt`);

  if (seco) return;
  if (soSql) {
    fs.writeFileSync(path.resolve(process.cwd(), args.sql), gerarSql(blocos));
    console.log(`[carga] SQL gravado em ${args.sql}`);
    return;
  }

  const pool = require('../src/config/db');
  try {
    let comarcas = 0;
    let varas = 0;
    for (const b of blocos) {
      const r = await gravarNoBanco(pool, b.nome, b.linhas);
      comarcas += r.comarcas;
      varas += r.varas;
      console.log(`[carga] ${b.nome}: +${r.comarcas} comarcas, +${r.varas} varas`);
    }
    console.log(`[carga] Concluído: ${comarcas} comarcas e ${varas} varas novas.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[carga] Falhou:', err.message);
  process.exit(1);
});
