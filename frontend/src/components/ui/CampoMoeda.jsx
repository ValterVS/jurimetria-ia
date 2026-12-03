import { useLayoutEffect, useRef } from 'react';
import { TextInput } from './FormField.jsx';
import { mascararMoeda } from '../../utils/moeda.js';

// Campo de valor em reais. `value` é o texto mascarado ("53.820,50") e
// `onChange` recebe o novo texto já mascarado. Use moedaParaNumero() ao salvar.
export default function CampoMoeda({ value, onChange, ...props }) {
  const elemento = useRef(null);
  const cursor = useRef(null);

  // devolve o cursor para perto de onde a pessoa estava digitando
  useLayoutEffect(() => {
    if (cursor.current !== null && elemento.current) {
      elemento.current.setSelectionRange(cursor.current, cursor.current);
      cursor.current = null;
    }
  });

  function handleChange(e) {
    const el = e.target;
    const bruto = el.value;
    const posicao = el.selectionStart ?? bruto.length;
    const novo = mascararMoeda(bruto);

    // quantos dígitos/vírgula havia antes do cursor -> mesma quantidade no texto novo
    const alvo = bruto.slice(0, posicao).replace(/[^\d,]/g, '').length;
    let conta = 0;
    let p = 0;
    if (alvo > 0) {
      for (; p < novo.length; p++) {
        if (/[\d,]/.test(novo[p])) conta++;
        if (conta === alvo) {
          p++;
          break;
        }
      }
    }
    elemento.current = el;
    cursor.current = p;
    onChange(novo);
  }

  return (
    <TextInput
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0,00"
      {...props}
      value={value}
      onChange={handleChange}
    />
  );
}
