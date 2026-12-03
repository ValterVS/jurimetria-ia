// Regras (puras, sem rede nem banco) para transformar os órgãos julgadores do
// DataJud/CNJ em comarcas e varas padronizadas do catálogo do sistema.
//
//  - comarca = município sede, com o nome oficial do IBGE (acentos corretos);
//  - vara    = nome do órgão julgador organizado ("4ª Vara Cível de Taubaté").
//
// Usado por scripts/carga-varas.js.

const { normalizarChave } = require('./nomeCatalogo');

const CONECTORES = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas']);
const SIGLAS = new Set(['jef', 'jec', 'jecc', 'jecrim', 'trt', 'raj', 'sj', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii', 'ix', 'xi', 'xii']);

// palavras que costumam vir sem acento em nomes escritos em MAIÚSCULAS
const ACENTOS = {
  civel: 'Cível', civeis: 'Cíveis', familia: 'Família', publica: 'Pública', publicas: 'Públicas',
  publico: 'Público', publicos: 'Públicos', infancia: 'Infância', execucoes: 'Execuções',
  execucao: 'Execução', sucessoes: 'Sucessões', violencia: 'Violência', domestica: 'Doméstica',
  orfaos: 'Órfãos', juri: 'Júri', falencias: 'Falências', recuperacoes: 'Recuperações',
  tributaria: 'Tributária', previdenciaria: 'Previdenciária', previdenciarias: 'Previdenciárias',
  unica: 'Única', competencia: 'Competência', transito: 'Trânsito', criancas: 'Crianças',
  conciliacao: 'Conciliação', precatorias: 'Precatórias', acoes: 'Ações', judiciaria: 'Judiciária',
  secao: 'Seção', subsecao: 'Subseção', economico: 'Econômico', economica: 'Econômica',
  administrativo: 'Administrativo', mediacao: 'Mediação', saude: 'Saúde', funcao: 'Função',
  juizo: 'Juízo', cartorio: 'Cartório', ambiental: 'Ambiental', militar: 'Militar',
  fiscais: 'Fiscais', fiscal: 'Fiscal', municipal: 'Municipal', esp: 'Especial',
  crim: 'Criminal', exec: 'Execuções', fisc: 'Fiscais', mun: 'Municipal',
};

// Órgãos que não são varas/juízos de 1º grau (gabinetes, câmaras, turmas, etc.)
const DESCARTAR = /\b(camara|camaras|gabinete|gab|presidencia|vice presidencia|corregedoria|turma|turmas|secao|secoes|nucleo|conselho|desembargador|desembargadora|escola|cejusc|cesol|cejuscon|centro|divisao|secretaria|plantao|coordenadoria|ouvidoria|orgao especial|tribunal pleno|plenario|juiz|juiza|relator|relatora|posto avancado|nupemec|nugep|cumprimento|assessoria|gerencia|setor|comissao|diretoria|extinta|extinto|tr|cejuc)\b/;

// Palavras que, sozinhas no fim do prefixo, são "ligação" e não fazem parte do nome da vara
const LIGACAO = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'comarca', 'foro', 'sj', 'subsecao', 'secao', 'judiciaria', 'regional', 'sub']);

function chave(texto) {
  return normalizarChave(texto)
    .replace(/[’`´]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\bd oeste\b/g, "d'oeste") // "Santa Bárbara D Oeste" -> "Santa Bárbara d'Oeste"
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- municípios (IBGE) ----------

/** ibge: [{ id, nome, uf }] */
function montarMunicipios(ibge) {
  const porId = new Map();
  const porUf = new Map();
  for (const m of ibge) {
    porId.set(Number(m.id), m);
    if (!porUf.has(m.uf)) porUf.set(m.uf, new Map());
    porUf.get(m.uf).set(chave(m.nome), m);
  }
  return { porId, porUf };
}

/** Converte a resposta da API de localidades do IBGE para [{ id, nome, uf }] */
function ibgeParaLista(json) {
  return json
    .map((m) => ({
      id: m.id,
      nome: m.nome,
      uf:
        m.microrregiao?.mesorregiao?.UF?.sigla ||
        m['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla ||
        '',
    }))
    .filter((m) => m.uf);
}

// ---------- formatação do nome da vara ----------

function tituloPalavra(palavra, indice) {
  const k = chave(palavra);
  if (!k) return palavra;
  if (SIGLAS.has(k)) return palavra.toUpperCase();
  if (ACENTOS[k]) return ACENTOS[k];
  if (indice > 0 && CONECTORES.has(k)) return k;
  return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
}

function ehTodoMaiusculo(texto) {
  return texto === texto.toUpperCase() && /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(texto);
}

// "07", "07ª", "7º", "07a" no início -> { numero: 7, marca: 'ª' | 'º' | '' } + resto
function separarOrdinal(texto) {
  const m = texto.match(/^0*(\d{1,3})\s*([ªº°]|a\b|o\b)?\s*[-–.]?\s*(.*)$/i);
  if (!m) return { numero: null, marca: '', resto: texto };
  let marca = m[2] || '';
  if (marca === 'a' || marca === 'A') marca = 'ª';
  if (marca === 'o' || marca === 'O' || marca === '°') marca = 'º';
  return { numero: Number(m[1]), marca, resto: m[3] };
}

// ---------- análise de um órgão ----------

/**
 * @param {string} nomeOrgao  nome do órgão julgador no DataJud
 * @param {{ufs: string[], municipios: object, ibgeCodigo?: number, exigir?: RegExp}} ctx
 * @returns {{comarca: string, vara: string} | {descartado: string}}
 */
function analisarOrgao(nomeOrgao, ctx) {
  let bruto = String(nomeOrgao ?? '')
    .replace(/\s+e\s+N[úu]cleo de Justiça 4\.0.*$/i, '') // "Vara do Trabalho de Maruim e Núcleo de Justiça 4.0"
    .replace(/\s+/g, ' ')
    .trim();
  // "RECIFE - 17A VARA" (TRT6) -> "17ª Vara do Trabalho de RECIFE"
  const formatoCidadeNumero = ctx.tipoVara && bruto.match(/^(.+?) - 0*(\d+) ?[Aªº]? VARA$/i);
  if (formatoCidadeNumero) bruto = `${formatoCidadeNumero[2]}ª ${ctx.tipoVara} de ${formatoCidadeNumero[1]}`;
  if (!bruto) return { descartado: 'vazio' };
  const k = chave(bruto);
  if (DESCARTAR.test(k)) return { descartado: 'não é vara/juízo' };
  if (ctx.exigir && !ctx.exigir.test(k)) return { descartado: 'fora do padrão' };

  // "18ª - Salvador" (TRF1) chega aqui como número 18 + resto "Salvador"
  let { numero, marca, resto } = separarOrdinal(bruto);

  const tokens = resto.split(' ').filter(Boolean);
  const chaves = tokens.map(chave);

  // procura a cidade no fim do nome (do maior trecho para o menor)
  let cidade = null;
  let inicioCidade = -1;
  for (let i = 0; i < tokens.length && !cidade; i++) {
    if (!chaves[i]) continue;
    const trecho = chave(tokens.slice(i).join(' '));
    for (const uf of ctx.ufs) {
      const m = ctx.municipios.porUf.get(uf)?.get(trecho);
      if (m) {
        cidade = m;
        inicioCidade = i;
        break;
      }
    }
  }

  let prefixo;
  if (cidade) {
    prefixo = tokens.slice(0, inicioCidade);
  } else {
    // não achou a cidade no nome: usa o município do órgão (IBGE), se for da UF do tribunal
    const m = ctx.ibgeCodigo ? ctx.municipios.porId.get(Number(ctx.ibgeCodigo)) : null;
    if (!m || !ctx.ufs.includes(m.uf)) return { descartado: 'município não identificado' };
    cidade = m;
    prefixo = tokens;
  }

  // tira palavras de ligação do fim do prefixo ("Vara Federal de" -> "Vara Federal"),
  // guardando o conector colado na cidade ("do Rio de Janeiro", "de Lins")
  let conector = 'de';
  let primeiro = true;
  while (prefixo.length && LIGACAO.has(chave(prefixo[prefixo.length - 1]) || '-')) {
    const palavra = chave(prefixo.pop());
    if (primeiro && ['de', 'da', 'do', 'das', 'dos'].includes(palavra)) conector = palavra;
    primeiro = false;
  }
  while (prefixo.length && /^[-–/]+$/.test(prefixo[prefixo.length - 1])) prefixo.pop();

  const nomeSemCidade = prefixo.join(' ');
  const textoPrefixo = ehTodoMaiusculo(bruto)
    ? nomeSemCidade.split(' ').map(tituloPalavra).join(' ')
    : nomeSemCidade;

  const kPrefixo = chave(textoPrefixo);
  const jaTemTipo = /\b(vara|varas|juizado|juizados|zona|jef|juizo|foro|tribunal)\b/.test(kPrefixo);
  let base = textoPrefixo.replace(/^Vara (?=Juizado)/i, '');
  if (!jaTemTipo) {
    base = textoPrefixo ? `Vara ${textoPrefixo}` : ctx.tipoPadrao || 'Vara';
  }
  if (numero !== null && !marca) marca = /^juizado/i.test(base) ? 'º' : 'ª';

  const comNumero = numero !== null ? `${numero}${marca} ${base}` : base;
  const vara = `${comNumero.replace(/\s+/g, ' ').trim()} ${conector} ${cidade.nome}`;

  if (vara.length > 100) return { descartado: 'nome da vara maior que 100 caracteres' };
  return { comarca: cidade.nome, vara };
}

// ---------- tribunais ----------

const UFS = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná',
  PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo',
  SE: 'Sergipe', TO: 'Tocantins',
};

// Artigo certo de cada UF para os nomes oficiais ("do Acre", "de Alagoas", "da Bahia")
const TJ_NOME = {
  AC: 'do Acre', AL: 'de Alagoas', AP: 'do Amapá', AM: 'do Amazonas', BA: 'da Bahia', CE: 'do Ceará',
  DF: 'do Distrito Federal e dos Territórios', ES: 'do Espírito Santo', GO: 'de Goiás',
  MA: 'do Maranhão', MT: 'de Mato Grosso', MS: 'de Mato Grosso do Sul', MG: 'de Minas Gerais',
  PA: 'do Pará', PB: 'da Paraíba', PR: 'do Paraná', PE: 'de Pernambuco', PI: 'do Piauí',
  RJ: 'do Rio de Janeiro', RN: 'do Rio Grande do Norte', RS: 'do Rio Grande do Sul',
  RO: 'de Rondônia', RR: 'de Roraima', SC: 'de Santa Catarina', SP: 'de São Paulo',
  SE: 'de Sergipe', TO: 'do Tocantins',
};
const TRT_UFS = {
  1: ['RJ'], 2: ['SP'], 3: ['MG'], 4: ['RS'], 5: ['BA'], 6: ['PE'], 7: ['CE'], 8: ['PA', 'AP'],
  9: ['PR'], 10: ['DF', 'TO'], 11: ['AM', 'RR'], 12: ['SC'], 13: ['PB'], 14: ['RO', 'AC'],
  15: ['SP'], 16: ['MA'], 17: ['ES'], 18: ['GO'], 19: ['AL'], 20: ['SE'], 21: ['RN'], 22: ['PI'],
  23: ['MT'], 24: ['MS'],
};
const TRF_UFS = {
  1: ['AC', 'AM', 'AP', 'BA', 'DF', 'GO', 'MA', 'MT', 'PA', 'PI', 'RO', 'RR', 'TO'],
  2: ['ES', 'RJ'],
  3: ['MS', 'SP'],
  4: ['PR', 'RS', 'SC'],
  5: ['AL', 'CE', 'PB', 'PE', 'RN', 'SE'],
  6: ['MG'],
};

/** Lista de tribunais cobertos pela carga: { alias, nome, ufs, exigir } */
function listarTribunais() {
  const lista = [];
  for (let n = 1; n <= 6; n++) {
    lista.push({
      alias: `trf${n}`,
      nome: `Tribunal Regional Federal da ${n}ª Região`,
      ufs: TRF_UFS[n],
      tipoPadrao: 'Vara Federal',
      exigir: /\b(vara|juizado|jef|subsecao)\b|^\d+\s*a?\s+[a-z]/,
    });
  }
  for (let n = 1; n <= 24; n++) {
    lista.push({
      alias: `trt${n}`,
      nome: `Tribunal Regional do Trabalho da ${n}ª Região`,
      ufs: TRT_UFS[n],
      tipoVara: 'Vara do Trabalho',
      exigir: /\bvara do trabalho\b/,
    });
  }
  for (const uf of Object.keys(TJ_NOME)) {
    lista.push({
      alias: `tj${uf.toLowerCase()}`,
      nome: `Tribunal de Justiça ${TJ_NOME[uf]}`,
      ufs: [uf],
    });
  }
  for (const uf of ['MG', 'RS', 'SP']) {
    lista.push({
      alias: `tjm${uf.toLowerCase()}`,
      nome: `Tribunal de Justiça Militar ${TJ_NOME[uf]}`,
      ufs: [uf],
    });
  }
  // Tribunais Regionais Eleitorais não constam na API pública do DataJud.
  return lista;
}

// Tribunais superiores: não têm comarca/vara; ficam com sede em Brasília e os
// seus órgãos de julgamento. Lista fixa (estrutura regimental estável).
const SUPERIORES = [
  {
    nome: 'Supremo Tribunal Federal',
    comarca: 'Brasília',
    varas: ['Plenário', '1ª Turma', '2ª Turma'],
  },
  {
    nome: 'Superior Tribunal de Justiça',
    comarca: 'Brasília',
    varas: ['Corte Especial', '1ª Seção', '2ª Seção', '3ª Seção', '1ª Turma', '2ª Turma', '3ª Turma', '4ª Turma', '5ª Turma', '6ª Turma'],
  },
  {
    nome: 'Tribunal Superior do Trabalho',
    comarca: 'Brasília',
    varas: ['Tribunal Pleno', 'Órgão Especial', 'Seção Especializada em Dissídios Coletivos', '1ª Subseção de Dissídios Individuais', '2ª Subseção de Dissídios Individuais', '1ª Turma', '2ª Turma', '3ª Turma', '4ª Turma', '5ª Turma', '6ª Turma', '7ª Turma', '8ª Turma'],
  },
  {
    nome: 'Tribunal Superior Eleitoral',
    comarca: 'Brasília',
    varas: ['Plenário'],
  },
  {
    nome: 'Superior Tribunal Militar',
    comarca: 'Brasília',
    varas: ['Plenário'],
  },
];

/** Converte a lista de órgãos [{nome, ibge}] de um tribunal em { linhas, descartados } */
function processarTribunal(tribunal, orgaos, municipios) {
  const vistos = new Set();
  const linhas = [];
  const descartados = [];
  for (const o of orgaos) {
    const r = analisarOrgao(o.nome, {
      ufs: tribunal.ufs,
      municipios,
      ibgeCodigo: o.ibge,
      exigir: tribunal.exigir,
      tipoPadrao: tribunal.tipoPadrao,
      tipoVara: tribunal.tipoVara,
    });
    if (r.descartado) {
      descartados.push(`${o.nome} (${r.descartado})`);
      continue;
    }
    const id = `${chave(r.comarca)}|${chave(r.vara)}`;
    if (vistos.has(id)) continue;
    vistos.add(id);
    linhas.push({ comarca: r.comarca, vara: r.vara });
  }
  linhas.sort((a, b) => a.comarca.localeCompare(b.comarca, 'pt-BR') || a.vara.localeCompare(b.vara, 'pt-BR', { numeric: true }));
  return { linhas, descartados };
}

module.exports = {
  chave,
  montarMunicipios,
  ibgeParaLista,
  analisarOrgao,
  listarTribunais,
  processarTribunal,
  SUPERIORES,
};
