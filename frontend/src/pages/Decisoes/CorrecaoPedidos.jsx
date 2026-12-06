import { useEffect, useState } from 'react';
import { PencilLine } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import LoadingState from '../../components/ui/LoadingState.jsx';
import { Select } from '../../components/ui/FormField.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { listarPedidosDaAnalise, corrigirResultadoDoPedido } from '../../services/analises.service.js';

const OPCOES = [
  { valor: '', rotulo: 'Sem resultado (revisar)' },
  { valor: 'procedente', rotulo: 'Procedente' },
  { valor: 'improcedente', rotulo: 'Improcedente' },
  { valor: 'parcialmente_procedente', rotulo: 'Parcialmente procedente' },
];

// Lista TODOS os pedidos que esta análise gravou no processo e deixa o usuário
// corrigir o resultado de cada um, tenha a IA marcado revisão humana ou não.
export default function CorrecaoPedidos({ idAnalise }) {
  const { showToast } = useToast();
  const [pedidos, setPedidos] = useState(null);
  const [instancia, setInstancia] = useState('');
  const [salvando, setSalvando] = useState(null); // id do pedido sendo salvo

  useEffect(() => {
    let ativo = true;
    listarPedidosDaAnalise(idAnalise)
      .then((dados) => {
        if (!ativo) return;
        setPedidos(dados.pedidos);
        setInstancia(dados.tipo_decisao === 'acordao' ? 'acórdão' : 'sentença');
      })
      .catch(() => {
        if (ativo) setPedidos([]);
      });
    return () => {
      ativo = false;
    };
  }, [idAnalise]);

  async function alterar(pedido, valor) {
    const novo = valor === '' ? null : valor;
    if ((pedido.resultado ?? null) === novo) return;
    setSalvando(pedido.id_processo_pedido);
    try {
      const atualizado = await corrigirResultadoDoPedido(idAnalise, pedido.id_processo_pedido, novo);
      setPedidos((lista) =>
        lista.map((p) => (p.id_processo_pedido === atualizado.id_processo_pedido ? { ...p, ...atualizado } : p))
      );
      showToast('Resultado atualizado.', 'success');
    } catch (err) {
      showToast(err.friendlyMessage || 'Não foi possível atualizar o resultado.', 'error');
    } finally {
      setSalvando(null);
    }
  }

  if (pedidos === null) {
    return (
      <Card title="Resultado dos pedidos">
        <LoadingState label="Carregando pedidos..." />
      </Card>
    );
  }
  if (pedidos.length === 0) return null;

  const semResultado = pedidos.filter((p) => !p.resultado).length;

  return (
    <Card title={`Resultado dos pedidos (${instancia})`}>
      <p className="mb-4 text-sm text-slate-500">
        A IA pode errar. Confira e corrija o resultado de qualquer pedido: o status do processo, a Jurimetria e o
        Dashboard passam a usar o valor corrigido.
        {semResultado > 0 && (
          <span className="ml-1 font-medium text-amber-700">
            {semResultado} pedido(s) sem resultado definido.
          </span>
        )}
      </p>
      <div className="space-y-3">
        {pedidos.map((p) => (
          <div
            key={p.id_processo_pedido}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
              p.resultado ? 'border-slate-200' : 'border-amber-300 bg-amber-50/50'
            }`}
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{p.nome_pedido}</p>
              {p.descricao && <p className="text-xs text-slate-500">{p.descricao}</p>}
              {p.revisado_manualmente && (
                <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                  <PencilLine className="h-3 w-3" /> Corrigido manualmente
                </span>
              )}
            </div>
            <div className="w-full sm:w-64">
              <Select
                value={p.resultado || ''}
                disabled={salvando === p.id_processo_pedido}
                onChange={(e) => alterar(p, e.target.value)}
                aria-label={`Resultado de ${p.nome_pedido}`}
              >
                {OPCOES.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.rotulo}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
