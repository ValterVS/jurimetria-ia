-- ============================================================
-- Exclusão de sentença/acórdão com desfazimento do que a IA gerou
--
-- Guarda, em cada pedido do processo, de qual sentença/acórdão vieram o
-- resultado e o juiz/relator, e se o pedido foi criado pela análise de IA.
-- Com isso, ao excluir a decisão o sistema remove a análise, os pedidos que
-- nasceram dela e limpa os resultados que ela gravou nos demais.
--
-- Idempotente: pode ser executado quantas vezes quiser. Não apaga nada.
--
-- Como rodar:
--   Supabase: SQL Editor > New query > colar este arquivo > Run
--   Local:    psql "$DATABASE_URL" -f database/migracao_exclusao_decisao_v1.sql
--
-- Decisões já analisadas ANTES desta migração: o vínculo com a decisão é
-- reconstruído abaixo (a decisão mais recente do processo), mas não há como
-- saber quais pedidos foram criados pela IA. Por isso, ao excluir uma decisão
-- antiga, o sistema oferece a opção "excluir também os pedidos que receberam
-- resultado dela".
-- ============================================================

ALTER TABLE processo_pedidos
    ADD COLUMN IF NOT EXISTS id_sentenca INTEGER REFERENCES sentenca(id_sentenca) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS id_acordao  INTEGER REFERENCES acordao(id_acordao)   ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS criado_pela_analise BOOLEAN NOT NULL DEFAULT FALSE;

-- 1º grau: pedidos com dados de sentença -> sentença analisada mais recente do processo
UPDATE processo_pedidos pp
SET id_sentenca = (
    SELECT s.id_sentenca FROM sentenca s
    WHERE s.id_processo = pp.id_processo AND s.id_analise IS NOT NULL
    ORDER BY s.id_sentenca DESC LIMIT 1
)
WHERE pp.id_sentenca IS NULL
  AND (pp.resultado_sentenca IS NOT NULL OR pp.fundamentacao_sentenca IS NOT NULL OR pp.id_juiz IS NOT NULL);

-- 2º grau: pedidos com dados de acórdão -> acórdão analisado mais recente do processo
UPDATE processo_pedidos pp
SET id_acordao = (
    SELECT a.id_acordao FROM acordao a
    WHERE a.id_processo = pp.id_processo AND a.id_analise IS NOT NULL
    ORDER BY a.id_acordao DESC LIMIT 1
)
WHERE pp.id_acordao IS NULL
  AND (pp.resultado_acordao IS NOT NULL OR pp.fundamentacao_acordao IS NOT NULL OR pp.id_desembargador IS NOT NULL);
