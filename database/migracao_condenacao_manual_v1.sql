-- Valor da condenação informado manualmente pelo usuário.
-- Usado quando a IA não consegue identificar o valor: o usuário informa na
-- análise e o processo passa a entrar no cálculo do Dashboard.
-- Idempotente: pode ser executado mais de uma vez.

ALTER TABLE analise_decisao
    ADD COLUMN IF NOT EXISTS valor_condenacao_manual NUMERIC(15,2);
