-- ============================================================
-- Correção manual do resultado dos pedidos analisados pela IA
--
-- Marca o pedido cujo resultado foi corrigido pelo usuário (para exibir
-- "corrigido manualmente" e diferenciar do que a IA decidiu sozinha).
-- Uma nova análise de IA sobre o pedido zera a marca.
--
-- Idempotente: pode ser executado quantas vezes quiser. Não altera dados.
--   Supabase: SQL Editor > New query > colar este arquivo > Run
--   Local:    psql "$DATABASE_URL" -f database/migracao_revisao_pedidos_v1.sql
-- ============================================================

ALTER TABLE processo_pedidos
    ADD COLUMN IF NOT EXISTS revisado_manualmente BOOLEAN NOT NULL DEFAULT FALSE;
