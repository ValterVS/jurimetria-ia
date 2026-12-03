// Preenche o tipo da sentença a partir da análise da IA.
//  - Só preenche se o usuário não informou: o que ele escolheu é mantido.
//  - Reaproveita o tipo já cadastrado (sem duplicar variações de maiúscula ou
//    acento); só cadastra um novo quando nenhum existente corresponde.
const sentencaRepository = require('../repositories/sentenca.repository');
const { tipoSentencaRepository } = require('../repositories/cadastros.repository');
const { acharOuCriar, limpar } = require('./acordaoAutofill');

const MAX_TIPO = 80; // tipo_sentenca VARCHAR(80)

// "sentença de improcedência" / "SENTENÇA DE IMPROCEDÊNCIA" -> "Sentença de improcedência"
// (texto já com caixa mista é mantido como veio)
function nomeDoTipo(nome) {
  const limpo = nome.replace(/\s+/g, ' ').trim();
  const semMistura = limpo === limpo.toLowerCase() || limpo === limpo.toUpperCase();
  const base = semMistura ? limpo.toLowerCase() : limpo;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

async function nomesDosTiposDeSentenca() {
  try {
    const tipos = await tipoSentencaRepository.findAll();
    return tipos.map((t) => t.tipo_sentenca).filter(Boolean);
  } catch {
    return []; // a lista só ajuda a IA a padronizar; não pode derrubar a análise
  }
}

async function preencherSentenca(sentenca, analise) {
  if (!sentenca || sentenca.id_tipo_sentenca) return sentenca;

  const tipo = limpar(analise.tipo_sentenca);
  if (!tipo) return sentenca;

  const idTipo = await acharOuCriar(tipoSentencaRepository, tipo.slice(0, MAX_TIPO), { exibicao: nomeDoTipo });
  return sentencaRepository.preencherCamposVazios(sentenca.id_sentenca, { id_tipo_sentenca: idTipo });
}

module.exports = { preencherSentenca, nomesDosTiposDeSentenca };
