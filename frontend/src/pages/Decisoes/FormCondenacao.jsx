import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../../components/ui/Button.jsx';
import CampoMoeda from '../../components/ui/CampoMoeda.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { definirCondenacaoDaAnalise } from '../../services/analises.service.js';
import { formatarMoeda } from '../../utils/formatters.js';
import { moedaParaNumero, numeroParaMoeda } from '../../utils/moeda.js';

// Valor da condenação de uma análise: mostra o que a IA identificou e deixa o
// usuário informar (ou corrigir) o valor. O valor informado vale para o
// Dashboard no lugar do valor da IA.
//   valorIa: número identificado pela IA (ou null)
//   valorManual: número já informado pelo usuário (ou null)
//   improcedente: resultado geral improcedente (condenação = 0 se nada informado)
//   onSalvo(novoValorManual): chamado após salvar ou limpar
export default function FormCondenacao({ idAnalise, valorIa, valorManual, improcedente, onSalvo }) {
  const { showToast } = useToast();
  const [texto, setTexto] = useState(numeroParaMoeda(valorManual));
  const [salvando, setSalvando] = useState(false);

  const temIa = valorIa !== null && valorIa !== undefined;
  const temManual = valorManual !== null && valorManual !== undefined;
  const pendente = !temManual && !temIa && !improcedente;

  async function salvar(valor) {
    setSalvando(true);
    try {
      const atualizada = await definirCondenacaoDaAnalise(idAnalise, valor);
      const novo = atualizada.valor_condenacao_manual ?? null;
      setTexto(numeroParaMoeda(novo));
      showToast(valor === null ? 'Valor informado removido.' : 'Valor da condenação salvo.', 'success');
      onSalvo?.(novo);
    } catch (err) {
      showToast(err.friendlyMessage || 'Não foi possível salvar o valor.', 'error');
    } finally {
      setSalvando(false);
    }
  }

  const valorDigitado = moedaParaNumero(texto);
  const alterado = valorDigitado !== (temManual ? Number(valorManual) : null);

  return (
    <div className="space-y-4">
      {pendente ? (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            A IA não identificou o valor da condenação. Informe abaixo para este processo entrar no cálculo de
            condenação e benefício do Dashboard (use 0 se não houve condenação).
          </span>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          {temManual
            ? 'Valor informado por você; ele vale no Dashboard no lugar do valor da IA.'
            : temIa
              ? 'Valor identificado pela IA. Se estiver errado, informe o correto abaixo.'
              : 'Resultado improcedente: a condenação conta como R$ 0,00. Informe um valor se houver condenação (por exemplo, em custas ou honorários).'}
        </p>
      )}

      <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-slate-500">
        <span>
          Identificado pela IA:{' '}
          <strong className="text-slate-700">{temIa ? formatarMoeda(valorIa) : 'não identificado'}</strong>
        </span>
        {temManual && (
          <span>
            Informado por você: <strong className="text-slate-700">{formatarMoeda(valorManual)}</strong>
          </span>
        )}
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valorDigitado === null) {
            showToast('Digite o valor da condenação.', 'error');
            return;
          }
          salvar(valorDigitado);
        }}
      >
        <label className="block w-full text-sm font-medium text-slate-700 sm:w-56">
          Valor da condenação (R$)
          <div className="mt-1">
            <CampoMoeda value={texto} onChange={setTexto} disabled={salvando} />
          </div>
        </label>
        <Button type="submit" disabled={salvando || !alterado || valorDigitado === null}>
          {salvando ? 'Salvando...' : 'Salvar valor'}
        </Button>
        {temManual && (
          <Button type="button" variant="secondary" disabled={salvando} onClick={() => salvar(null)}>
            Remover valor informado
          </Button>
        )}
      </form>
    </div>
  );
}
