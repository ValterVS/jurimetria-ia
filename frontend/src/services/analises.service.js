import api from './api';

export async function buscarAnalise(id) {
  const { data } = await api.get(`/analises/${id}`);
  return data;
}

// Pedidos preenchidos pela análise (para corrigir o resultado à mão)
export async function listarPedidosDaAnalise(id) {
  const { data } = await api.get(`/analises/${id}/pedidos`);
  return data;
}

// resultado: 'procedente' | 'improcedente' | 'parcialmente_procedente' | null
export async function corrigirResultadoDoPedido(idAnalise, idVinculo, resultado) {
  const { data } = await api.put(`/analises/${idAnalise}/pedidos/${idVinculo}`, { resultado });
  return data;
}
