const sentencaRepository = require('../repositories/sentenca.repository');
const processoRepository = require('../repositories/processo.repository');
const {
  juizRepository,
  tipoSentencaRepository,
  tribunalRepository,
  comarcaRepository,
  varaRepository,
} = require('../repositories/cadastros.repository');
const analiseDecisaoRepository = require('../repositories/analiseDecisao.repository');
const decisaoExclusaoRepository = require('../repositories/decisaoExclusao.repository');
const { httpError } = require('../utils/httpError');

async function ensureProcessoExists(idProcesso, idEmpresa) {
  const processo = await processoRepository.findById(idProcesso, idEmpresa);
  if (!processo) {
    throw httpError(404, 'Processo não encontrado.');
  }
}

async function ensureExists(repository, id, label) {
  if (id === undefined || id === null) return;
  const found = await repository.findById(id);
  if (!found) {
    throw httpError(400, `${label} informado (id ${id}) não existe.`);
  }
}

// O tipo de sentença é opcional: se não for informado, a IA preenche na análise.
async function validateFKs(data, { requireJuizETipo }) {
  if (requireJuizETipo) {
    if (!data.id_juiz) throw httpError(400, 'Sentença: o campo id_juiz é obrigatório.');
  }
  await ensureExists(juizRepository, data.id_juiz, 'Juiz');
  await ensureExists(tipoSentencaRepository, data.id_tipo_sentenca, 'Tipo de sentença');
  await ensureExists(tribunalRepository, data.id_tribunal, 'Tribunal');
  await ensureExists(comarcaRepository, data.id_comarca, 'Comarca');
  await ensureExists(varaRepository, data.id_vara, 'Vara');
}

async function listByProcesso(idProcesso, idEmpresa) {
  await ensureProcessoExists(idProcesso, idEmpresa);
  return sentencaRepository.findByProcesso(idProcesso);
}

// idEmpresa é opcional: quando informado, confirma que a sentença
// pertence a um processo da empresa logada antes de expor o registro.
async function getById(id, idEmpresa) {
  const sentenca = await sentencaRepository.findById(id);
  if (!sentenca) {
    throw httpError(404, 'Sentença não encontrada.');
  }
  if (idEmpresa !== undefined && idEmpresa !== null) {
    await ensureProcessoExists(sentenca.id_processo, idEmpresa);
  }
  return sentenca;
}

async function create(idProcesso, data, idEmpresa) {
  await ensureProcessoExists(idProcesso, idEmpresa);
  await validateFKs(data, { requireJuizETipo: true });
  return sentencaRepository.create({ ...data, id_processo: idProcesso });
}

async function update(id, data, idEmpresa) {
  const atual = await getById(id, idEmpresa);
  await validateFKs(data, { requireJuizETipo: true });
  // tipo opcional: se a requisição não o menciona, mantém o que já estava (ex.: preenchido pela IA)
  const dados = data.id_tipo_sentenca === undefined ? { ...data, id_tipo_sentenca: atual.id_tipo_sentenca } : data;
  return sentencaRepository.update(id, dados);
}

// Exclui a decisão junto com a análise de IA e tudo o que ela gerou no processo
// (pedidos criados, resultados, juiz/relator). Ver decisaoExclusao.repository.js.
async function remove(id, idEmpresa, { excluirPedidos = false } = {}) {
  const decisao = await getById(id, idEmpresa);

  if (decisao.id_analise) {
    const analise = await analiseDecisaoRepository.findById(decisao.id_analise);
    if (analise && ['Pendente', 'Em Análise'].includes(analise.status)) {
      throw httpError(409, 'A análise desta decisão ainda está em andamento. Aguarde terminar para excluir.');
    }
  }

  const resultado = await decisaoExclusaoRepository.excluirDecisao('sentenca', id, { excluirPedidos });
  if (!resultado) throw httpError(404, 'Sentença não encontrada.');
  return resultado;
}

module.exports = { listByProcesso, getById, create, update, remove };
