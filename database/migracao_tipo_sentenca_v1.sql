-- ============================================================
-- Tipo de sentença: opcional + tipos padrão
--
-- 1) o tipo deixa de ser obrigatório ao cadastrar a sentença (a IA preenche
--    na análise, reaproveitando os tipos já cadastrados);
-- 2) carrega tipos de sentença padrão para o usuário só escolher.
--
-- Idempotente: pode ser executado quantas vezes quiser, inclusive em banco em
-- uso. Não altera nem apaga nada do que já existe e não duplica tipos (compara
-- sem acento e sem diferença de maiúsculas/minúsculas).
--
-- Como rodar:
--   Supabase: SQL Editor > New query > colar este arquivo > Run
--   Local:    psql "$DATABASE_URL" -f database/migracao_tipo_sentenca_v1.sql
-- ============================================================

ALTER TABLE sentenca ALTER COLUMN id_tipo_sentenca DROP NOT NULL;

INSERT INTO tipo_sentenca (tipo_sentenca)
SELECT v.nome
FROM (VALUES
    ('Sentença de procedência'),
    ('Sentença de improcedência'),
    ('Sentença de procedência parcial'),
    ('Sentença de improcedência liminar'),
    ('Sentença homologatória de acordo'),
    ('Sentença sem resolução do mérito'),
    ('Sentença de homologação de desistência'),
    ('Sentença de reconhecimento da prescrição'),
    ('Sentença em embargos de declaração'),
    ('Sentença em embargos à execução'),
    ('Sentença de extinção da execução'),
    ('Sentença em liquidação'),
    ('Sentença de mérito')
) AS v(nome)
WHERE NOT EXISTS (
    SELECT 1 FROM tipo_sentenca t
    WHERE translate(lower(t.tipo_sentenca), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
        = translate(lower(v.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
);
