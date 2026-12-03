const test = require('node:test');
const assert = require('node:assert/strict');
const {
  chave,
  montarMunicipios,
  analisarOrgao,
  listarTribunais,
  processarTribunal,
  SUPERIORES,
} = require('../../src/utils/cargaJudiciaria');

const municipios = montarMunicipios([
  { id: 3526902, nome: 'Limeira', uf: 'SP' },
  { id: 3527009, nome: 'Lins', uf: 'SP' },
  { id: 3550308, nome: 'São Paulo', uf: 'SP' },
  { id: 3554102, nome: 'Taubaté', uf: 'SP' },
  { id: 3544608, nome: "Palmeira d'Oeste", uf: 'SP' },
  { id: 3548906, nome: 'Santa Bárbara d\'Oeste', uf: 'SP' },
  { id: 3304557, nome: 'Rio de Janeiro', uf: 'RJ' },
  { id: 2927408, nome: 'Salvador', uf: 'BA' },
  { id: 2111300, nome: 'São Luís', uf: 'MA' },
  { id: 1600303, nome: 'Macapá', uf: 'AP' },
]);

const sp = { ufs: ['SP'], municipios };

test('chave ignora acento, caixa e pontuação', () => {
  assert.equal(chave('  São   LUÍS '), 'sao luis');
  assert.equal(chave('Santa Bárbara D Oeste'), chave("Santa Bárbara d'Oeste"));
});

test('TRT: vara numerada e vara única', () => {
  const t = { ...sp, exigir: /\bvara do trabalho\b/ };
  assert.deepEqual(analisarOrgao('1ª Vara do Trabalho de Limeira', t), {
    comarca: 'Limeira',
    vara: '1ª Vara do Trabalho de Limeira',
  });
  assert.deepEqual(analisarOrgao('Vara do Trabalho de Lins', t), {
    comarca: 'Lins',
    vara: 'Vara do Trabalho de Lins',
  });
  assert.equal(analisarOrgao('Gabinete do Desembargador X', t).descartado, 'não é vara/juízo');
  assert.equal(analisarOrgao('AIRR', t).descartado, 'fora do padrão');
});

test('TRT: "CIDADE - 02A VARA" (TRT6) e sufixo "Núcleo de Justiça 4.0"', () => {
  const t = { ufs: ['SP'], municipios, tipoVara: 'Vara do Trabalho', exigir: /\bvara do trabalho\b/ };
  assert.equal(analisarOrgao('TAUBATÉ  - 02A VARA', t).vara, '2ª Vara do Trabalho de Taubaté');
  assert.equal(
    analisarOrgao('Vara do Trabalho de Lins e Núcleo de Justiça 4.0', t).vara,
    'Vara do Trabalho de Lins',
  );
});

test('mantém o artigo oficial do nome da cidade ("do Rio de Janeiro")', () => {
  const t = { ufs: ['RJ'], municipios, exigir: /\bvara do trabalho\b/ };
  assert.equal(
    analisarOrgao('25ª Vara do Trabalho do Rio de Janeiro', t).vara,
    '25ª Vara do Trabalho do Rio de Janeiro',
  );
});

test('nomes do TJSP em maiúsculas viram nomes legíveis', () => {
  assert.equal(analisarOrgao('04 CIVEL DE TAUBATE', sp).vara, '4ª Vara Cível de Taubaté');
  assert.equal(analisarOrgao('VARA UNICA DE LINS', sp).vara, 'Vara Única de Lins');
  assert.equal(
    analisarOrgao('VARA UNICA DE PALMEIRA D OESTE', sp).vara,
    "Vara Única de Palmeira d'Oeste",
  );
  assert.equal(
    analisarOrgao('VARA JUIZADO ESP. CIVEL CRIM. DE LIMEIRA', sp).vara,
    'Juizado Especial Cível Criminal de Limeira',
  );
});

test('sem cidade no nome usa o município (IBGE) do órgão, se for da UF do tribunal', () => {
  const r = analisarOrgao('28 CIVEL DE CENTRAL', { ...sp, ibgeCodigo: 3550308 });
  assert.deepEqual(r, { comarca: 'São Paulo', vara: '28ª Vara Cível de Central de São Paulo' });
  assert.equal(
    analisarOrgao('02 FAMILIA SUCESSOES', { ...sp, ibgeCodigo: 2927408 }).descartado,
    'município não identificado',
  );
});

test('TRF: formatos "N - Cidade", JEF e Turma Recursal', () => {
  const t = { ufs: ['BA', 'MA'], municipios, tipoPadrao: 'Vara Federal', exigir: /\b(vara|juizado|jef|subsecao)\b|^\d+\s*a?\s+[a-z]/ };
  assert.equal(analisarOrgao('18ª - Salvador', t).vara, '18ª Vara Federal de Salvador');
  assert.equal(analisarOrgao('07ª Vara JEF - São Luís', t).vara, '7ª Vara JEF de São Luís');
  assert.equal(analisarOrgao('1ª Vara TR - R3 de São Luís', t).descartado, 'não é vara/juízo');
  assert.equal(analisarOrgao('Extinta (11ª Vara) - Salvador', t).descartado, 'não é vara/juízo');
});

test('juizado mantém o ordinal masculino', () => {
  const r = analisarOrgao('2º Juizado Especial de Fazenda Pública de Macapá', { ufs: ['AP'], municipios });
  assert.equal(r.vara, '2º Juizado Especial de Fazenda Pública de Macapá');
});

test('processarTribunal remove duplicadas e ordena', () => {
  const t = { ...sp, exigir: /\bvara do trabalho\b/ };
  const { linhas, descartados } = processarTribunal(
    t,
    [
      { nome: '2ª Vara do Trabalho de Limeira' },
      { nome: '1ª Vara do Trabalho de Limeira' },
      { nome: '1ª VARA DO TRABALHO DE LIMEIRA' },
      { nome: 'Vara do Trabalho de Lins' },
      { nome: 'Pesquisa Patrimonial' },
    ],
    municipios,
  );
  assert.deepEqual(
    linhas.map((l) => l.vara),
    ['1ª Vara do Trabalho de Limeira', '2ª Vara do Trabalho de Limeira', 'Vara do Trabalho de Lins'],
  );
  assert.equal(descartados.length, 1);
});

test('lista de tribunais: nomes batem com o catálogo e aliases são únicos', () => {
  const lista = listarTribunais();
  assert.equal(new Set(lista.map((t) => t.alias)).size, lista.length);
  const nomes = lista.map((t) => t.nome);
  assert.ok(nomes.includes('Tribunal Regional do Trabalho da 15ª Região'));
  assert.ok(nomes.includes('Tribunal de Justiça de São Paulo'));
  assert.ok(nomes.includes('Tribunal de Justiça do Distrito Federal e dos Territórios'));
  assert.ok(nomes.includes('Tribunal de Justiça Militar de Minas Gerais'));
  assert.ok(nomes.every((n) => n.length <= 100));
  assert.equal(SUPERIORES.length, 5);
});
