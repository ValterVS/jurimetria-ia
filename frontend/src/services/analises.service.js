import api from './api';

export async function buscarAnalise(id) {
  const { data } = await api.get(`/analises/${id}`);
  return data;
}

// Valor da condenação informado pelo usuário (null remove e volta ao da IA)
export async function definirCondenacaoDaAnalise(idAnalise, valor) {
  const { data } = await api.put(`/analises/${idAnalise}/condenacao`, { valor });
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
