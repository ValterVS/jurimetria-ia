// Campo de valor em reais: a vírgula separa os centavos, o ponto dos milhares é
// colocado automaticamente (e qualquer ponto digitado é ignorado).
//   "53820"     -> "53.820"
//   "53820,5"   -> "53.820,5"
//   "1.234.567" -> "1.234.567"

const MAX_DIGITOS_INTEIROS = 13; // NUMERIC(15,2) no banco

/** Formata o texto digitado para o padrão brasileiro enquanto a pessoa digita. */
export function mascararMoeda(texto) {
  const limpo = String(texto ?? '').replace(/[^\d,]/g, '');
  const posVirgula = limpo.indexOf(',');
  const temVirgula = posVirgula !== -1;

  let inteiro = temVirgula ? limpo.slice(0, posVirgula) : limpo;
  inteiro = inteiro.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITOS_INTEIROS);
  inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (!temVirgula) return inteiro;
  const centavos = limpo.slice(posVirgula + 1).replace(/,/g, '').slice(0, 2);
  return `${inteiro || '0'},${centavos}`;
}

/** Texto do campo ("53.820,50") -> número (53820.5). Vazio -> null. */
export function moedaParaNumero(texto) {
  const t = String(texto ?? '').trim();
  if (t === '') return null;
  const n = Number(t.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Número vindo da API (53820 ou "53820.50") -> texto do campo ("53.820,50"). */
export function numeroParaMoeda(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  const n = Number(valor);
  if (!Number.isFinite(n)) return '';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
