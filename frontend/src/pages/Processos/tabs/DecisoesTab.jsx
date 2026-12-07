import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FileText, Gavel, Trash2, AlertTriangle } from 'lucide-react';
import Card from '../../../components/ui/Card.jsx';
import Button from '../../../components/ui/Button.jsx';
import Table from '../../../components/ui/Table.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import LoadingState from '../../../components/ui/LoadingState.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import { StatusAnaliseBadge } from '../../../components/ui/Badge.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import {
  listarSentencasDoProcesso,
  listarAcordaosDoProcesso,
  excluirSentenca,
  excluirAcordao,
} from '../../../services/processos.service.js';
import { formatarData, formatarMoeda } from '../../../utils/formatters.js';
import FormCondenacao from '../../Decisoes/FormCondenacao.jsx';

const STATUS_EM_ANDAMENTO = ['Pendente', 'Em Análise'];

function paraNumero(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Coluna "Condenação": valor (informado ou da IA) ou, quando a IA não
// identificou e ninguém informou, um alerta para o usuário informar.
function CelulaCondenacao({ r, onInformar }) {
  if (r.status_analise !== 'Concluída') return <span className="text-slate-400">-</span>;
  const manual = paraNumero(r.valor_condenacao_manual);
  const ia = paraNumero(r.valor_condenacao_ia);

  if (r.condenacao_pendente) {
    return (
      <button
        type="button"
        title="A IA não identificou o valor da condenação. Clique para informar."
        onClick={(e) => {
          e.stopPropagation();
          onInformar(r);
        }}
        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-200"
      >
        <AlertTriangle className="h-3.5 w-3.5" /> Informar valor
      </button>
    );
  }

  const valor = manual ?? ia;
  return (
    <button
      type="button"
      title="Ver ou alterar o valor da condenação"
      onClick={(e) => {
        e.stopPropagation();
        onInformar(r);
      }}
      className="text-left text-slate-700 hover:underline"
    >
      {valor !== null ? formatarMoeda(valor) : '-'}
      {manual !== null && <span className="ml-1 text-xs text-slate-400">(informado)</span>}
    </button>
  );
}

function BotaoExcluir({ onClick, disabled, titulo }) {
  return (
    <button
      type="button"
      title={titulo}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation(); // não abrir a análise ao clicar na lixeira
        onClick();
      }}
      className="text-slate-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-400"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export default function DecisoesTab({ idProcesso }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data: sentencas, loading: carregandoSentencas, reload: recarregarSentencas } = useApi(
    () => listarSentencasDoProcesso(idProcesso),
    [idProcesso]
  );
  const { data: acordaos, loading: carregandoAcordaos, reload: recarregarAcordaos } = useApi(
    () => listarAcordaosDoProcesso(idProcesso),
    [idProcesso]
  );

  // decisão marcada para exclusão: { tipo: 'sentenca' | 'acordao', id }
  const [alvo, setAlvo] = useState(null);
  const [excluirPedidos, setExcluirPedidos] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  function pedirExclusao(tipo, id) {
    setExcluirPedidos(false);
    setAlvo({ tipo, id });
  }

  async function confirmarExclusao() {
    setExcluindo(true);
    try {
      const excluir = alvo.tipo === 'sentenca' ? excluirSentenca : excluirAcordao;
      const resumo = await excluir(alvo.id, { excluirPedidos });
      const partes = [`${alvo.tipo === 'sentenca' ? 'Sentença' : 'Acórdão'} e análise excluídos.`];
      if (resumo.pedidos_excluidos) partes.push(`${resumo.pedidos_excluidos} pedido(s) removido(s).`);
      if (resumo.pedidos_atualizados) partes.push(`${resumo.pedidos_atualizados} pedido(s) voltaram ao estado anterior.`);
      showToast(partes.join(' '), 'success');
      setAlvo(null);
      recarregarSentencas();
      recarregarAcordaos();
    } catch (err) {
      showToast(err.friendlyMessage || 'Não foi possível excluir.', 'error');
    } finally {
      setExcluindo(false);
    }
  }

  const rotuloAlvo = alvo?.tipo === 'sentenca' ? 'sentença' : 'acórdão';

  // decisão cujo valor de condenação está sendo informado
  const [condenacaoAlvo, setCondenacaoAlvo] = useState(null);
  function fecharCondenacao() {
    setCondenacaoAlvo(null);
    recarregarSentencas();
    recarregarAcordaos();
  }

  const pendencias = [...(sentencas || []), ...(acordaos || [])].filter((d) => d.condenacao_pendente).length;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Cadastrar os pedidos antes é opcional: a análise de IA identifica os pedidos da decisão, o resultado de cada
        um, o juiz e o relator, e adiciona o que ainda não estiver na aba <strong>Pedidos</strong>. Colocou a decisão
        no lugar errado? Use a lixeira para excluir a decisão e tudo o que a análise gerou, e cadastre de novo.
      </div>
      {pendencias > 0 && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            A IA não identificou o valor da condenação desta decisão. Clique em <strong>Informar valor</strong> na
            coluna Condenação para este processo entrar no cálculo do Dashboard.
          </span>
        </div>
      )}
      <Card
        title="Sentenças"
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate(`/processos/${idProcesso}/sentencas/nova`)}
          >
            <Plus className="h-4 w-4" /> Adicionar sentença
          </Button>
        }
      >
        {carregandoSentencas ? (
          <LoadingState label="Carregando sentenças..." />
        ) : sentencas.length === 0 ? (
          <EmptyState icon={FileText} title="Nenhuma sentença cadastrada" />
        ) : (
          <Table
            rowKey="id_sentenca"
            onRowClick={(r) => r.id_analise && navigate(`/analises/${r.id_analise}`)}
            columns={[
              { key: 'data_sentenca', header: 'Data', render: (r) => formatarData(r.data_sentenca) },
              { key: 'nome_juiz', header: 'Juiz', render: (r) => r.nome_juiz || '-' },
              { key: 'nome_tipo_sentenca', header: 'Tipo', render: (r) => r.nome_tipo_sentenca || '-' },
              {
                key: 'condenacao',
                header: 'Condenação',
                render: (r) => <CelulaCondenacao r={r} onInformar={(d) => setCondenacaoAlvo(d)} />,
              },
              {
                key: 'status_analise',
                header: 'Análise de IA',
                render: (r) =>
                  r.status_analise ? (
                    <StatusAnaliseBadge status={r.status_analise} />
                  ) : (
                    <span className="text-slate-400">Não enviada</span>
                  ),
              },
              {
                key: 'acoes',
                header: '',
                render: (r) => (
                  <BotaoExcluir
                    titulo="Excluir sentença e análise"
                    disabled={STATUS_EM_ANDAMENTO.includes(r.status_analise)}
                    onClick={() => pedirExclusao('sentenca', r.id_sentenca)}
                  />
                ),
              },
            ]}
            rows={sentencas}
          />
        )}
      </Card>

      <Card
        title="Acórdãos"
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate(`/processos/${idProcesso}/acordaos/novo`)}
          >
            <Plus className="h-4 w-4" /> Adicionar acórdão
          </Button>
        }
      >
        {carregandoAcordaos ? (
          <LoadingState label="Carregando acórdãos..." />
        ) : acordaos.length === 0 ? (
          <EmptyState icon={Gavel} title="Nenhum acórdão cadastrado" />
        ) : (
          <Table
            rowKey="id_acordao"
            onRowClick={(r) => r.id_analise && navigate(`/analises/${r.id_analise}`)}
            columns={[
              { key: 'data_acordao', header: 'Data', render: (r) => formatarData(r.data_acordao) },
              { key: 'nome_relator', header: 'Relator', render: (r) => r.nome_relator || '-' },
              { key: 'nome_tipo_acordao', header: 'Tipo', render: (r) => r.nome_tipo_acordao || '-' },
              {
                key: 'reforma_sentenca',
                header: 'Reformou?',
                render: (r) => (r.reforma_sentenca === null ? '-' : r.reforma_sentenca ? 'Sim' : 'Não'),
              },
              {
                key: 'condenacao',
                header: 'Condenação',
                render: (r) => <CelulaCondenacao r={r} onInformar={(d) => setCondenacaoAlvo(d)} />,
              },
              {
                key: 'status_analise',
                header: 'Análise de IA',
                render: (r) =>
                  r.status_analise ? (
                    <StatusAnaliseBadge status={r.status_analise} />
                  ) : (
                    <span className="text-slate-400">Não enviada</span>
                  ),
              },
              {
                key: 'acoes',
                header: '',
                render: (r) => (
                  <BotaoExcluir
                    titulo="Excluir acórdão e análise"
                    disabled={STATUS_EM_ANDAMENTO.includes(r.status_analise)}
                    onClick={() => pedirExclusao('acordao', r.id_acordao)}
                  />
                ),
              },
            ]}
            rows={acordaos}
          />
        )}
      </Card>

      <Modal open={Boolean(condenacaoAlvo)} onClose={fecharCondenacao} title="Valor da condenação">
        {condenacaoAlvo && (
          <FormCondenacao
            key={condenacaoAlvo.id_analise}
            idAnalise={condenacaoAlvo.id_analise}
            valorIa={paraNumero(condenacaoAlvo.valor_condenacao_ia)}
            valorManual={paraNumero(condenacaoAlvo.valor_condenacao_manual)}
            improcedente={condenacaoAlvo.resultado_geral_ia === 'improcedente'}
            onSalvo={(novo) =>
              setCondenacaoAlvo((d) => ({
                ...d,
                valor_condenacao_manual: novo,
                condenacao_pendente: novo === null && d.valor_condenacao_ia === null && d.resultado_geral_ia !== 'improcedente',
              }))
            }
          />
        )}
      </Modal>

      <Modal open={Boolean(alvo)} onClose={() => !excluindo && setAlvo(null)} title={`Excluir ${rotuloAlvo}`}>
        <p className="text-sm text-slate-700">
          {alvo?.tipo === 'sentenca' ? 'Esta sentença será excluída' : 'Este acórdão será excluído'} junto com a
          análise de IA, e o que a análise gerou neste processo também sai:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>pedidos que foram criados pela análise;</li>
          <li>
            resultado, fundamentação e {alvo?.tipo === 'sentenca' ? 'juiz' : 'relator'} que ela gravou nos demais
            pedidos (eles voltam a ficar sem resultado nessa instância).
          </li>
        </ul>
        <label className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={excluirPedidos}
            onChange={(e) => setExcluirPedidos(e.target.checked)}
          />
          <span>
            Excluir também os pedidos que receberam resultado desta decisão, mesmo os cadastrados por mim.
            <span className="block text-xs text-slate-400">
              Marque para decisões analisadas antes desta função existir, quando o sistema não sabe quais pedidos
              foram criados pela IA.
            </span>
          </span>
        </label>
        <p className="mt-3 text-xs text-slate-400">Essa ação não pode ser desfeita.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={excluindo} onClick={() => setAlvo(null)}>
            Cancelar
          </Button>
          <Button type="button" variant="danger" disabled={excluindo} onClick={confirmarExclusao}>
            {excluindo ? 'Excluindo...' : 'Excluir'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
