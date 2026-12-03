-- ============================================================
-- Carga de comarcas e varas da Justiça do Trabalho
--
-- Cobertura: TRT da 15ª Região (Campinas/SP), 99 comarcas (municípios-sede)
-- e 153 varas do trabalho. Fonte: relação oficial de varas publicada pelo
-- próprio TRT-15 (trt15.jus.br > Contato > Informações das Varas).
--
-- Idempotente: pode ser executado quantas vezes quiser. Não duplica o que já
-- existe (compara sem acento e sem diferença de maiúsculas/minúsculas) e
-- não altera nem apaga nada do que já foi cadastrado.
--
-- Como rodar:
--   Supabase: SQL Editor > New query > colar este arquivo > Run
--   Local:    psql "$DATABASE_URL" -f database/comarcas_varas_trt.sql
-- ============================================================

BEGIN;

-- garante o tribunal (já existe em bancos criados pelo schema.sql)
INSERT INTO tribunal (nome_tribunal)
SELECT v.t FROM (VALUES ('Tribunal Regional do Trabalho da 15ª Região')) AS v(t)
WHERE NOT EXISTS (SELECT 1 FROM tribunal x WHERE x.nome_tribunal = v.t);

CREATE TEMP TABLE _carga (
    tribunal     TEXT,
    comarca      TEXT,
    chave_comarca TEXT,
    vara         TEXT,
    chave_vara   TEXT
) ON COMMIT DROP;

INSERT INTO _carga (tribunal, comarca, chave_comarca, vara, chave_vara) VALUES
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '10ª Vara do Trabalho de Campinas', '10ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '11ª Vara do Trabalho de Campinas', '11ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '12ª Vara do Trabalho de Campinas', '12ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Americana', 'americana', '1ª Vara do Trabalho de Americana', '1ª vara do trabalho de americana'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araraquara', 'araraquara', '1ª Vara do Trabalho de Araraquara', '1ª vara do trabalho de araraquara'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araçatuba', 'aracatuba', '1ª Vara do Trabalho de Araçatuba', '1ª vara do trabalho de aracatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Assis', 'assis', '1ª Vara do Trabalho de Assis', '1ª vara do trabalho de assis'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bauru', 'bauru', '1ª Vara do Trabalho de Bauru', '1ª vara do trabalho de bauru'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '1ª Vara do Trabalho de Campinas', '1ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Catanduva', 'catanduva', '1ª Vara do Trabalho de Catanduva', '1ª vara do trabalho de catanduva'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Franca', 'franca', '1ª Vara do Trabalho de Franca', '1ª vara do trabalho de franca'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jaboticabal', 'jaboticabal', '1ª Vara do Trabalho de Jaboticabal', '1ª vara do trabalho de jaboticabal'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jacareí', 'jacarei', '1ª Vara do Trabalho de Jacareí', '1ª vara do trabalho de jacarei'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jaú', 'jau', '1ª Vara do Trabalho de Jaú', '1ª vara do trabalho de jau'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jundiaí', 'jundiai', '1ª Vara do Trabalho de Jundiaí', '1ª vara do trabalho de jundiai'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Lençóis Paulista', 'lencois paulista', '1ª Vara do Trabalho de Lençóis Paulista', '1ª vara do trabalho de lencois paulista'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Limeira', 'limeira', '1ª Vara do Trabalho de Limeira', '1ª vara do trabalho de limeira'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Marília', 'marilia', '1ª Vara do Trabalho de Marília', '1ª vara do trabalho de marilia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Paulínia', 'paulinia', '1ª Vara do Trabalho de Paulínia', '1ª vara do trabalho de paulinia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Piracicaba', 'piracicaba', '1ª Vara do Trabalho de Piracicaba', '1ª vara do trabalho de piracicaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Presidente Prudente', 'presidente prudente', '1ª Vara do Trabalho de Presidente Prudente', '1ª vara do trabalho de presidente prudente'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '1ª Vara do Trabalho de Ribeirão Preto', '1ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sertãozinho', 'sertaozinho', '1ª Vara do Trabalho de Sertãozinho', '1ª vara do trabalho de sertaozinho'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sorocaba', 'sorocaba', '1ª Vara do Trabalho de Sorocaba', '1ª vara do trabalho de sorocaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São Carlos', 'sao carlos', '1ª Vara do Trabalho de São Carlos', '1ª vara do trabalho de sao carlos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José do Rio Preto', 'sao jose do rio preto', '1ª Vara do Trabalho de São José do Rio Preto', '1ª vara do trabalho de sao jose do rio preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José dos Campos', 'sao jose dos campos', '1ª Vara do Trabalho de São José dos Campos', '1ª vara do trabalho de sao jose dos campos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Taubaté', 'taubate', '1ª Vara do Trabalho de Taubaté', '1ª vara do trabalho de taubate'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Americana', 'americana', '2ª Vara do Trabalho de Americana', '2ª vara do trabalho de americana'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araraquara', 'araraquara', '2ª Vara do Trabalho de Araraquara', '2ª vara do trabalho de araraquara'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araçatuba', 'aracatuba', '2ª Vara do Trabalho de Araçatuba', '2ª vara do trabalho de aracatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Assis', 'assis', '2ª Vara do Trabalho de Assis', '2ª vara do trabalho de assis'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bauru', 'bauru', '2ª Vara do Trabalho de Bauru', '2ª vara do trabalho de bauru'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '2ª Vara do Trabalho de Campinas', '2ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Catanduva', 'catanduva', '2ª Vara do Trabalho de Catanduva', '2ª vara do trabalho de catanduva'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Franca', 'franca', '2ª Vara do Trabalho de Franca', '2ª vara do trabalho de franca'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jaboticabal', 'jaboticabal', '2ª Vara do Trabalho de Jaboticabal', '2ª vara do trabalho de jaboticabal'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jacareí', 'jacarei', '2ª Vara do Trabalho de Jacareí', '2ª vara do trabalho de jacarei'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jaú', 'jau', '2ª Vara do Trabalho de Jaú', '2ª vara do trabalho de jau'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jundiaí', 'jundiai', '2ª Vara do Trabalho de Jundiaí', '2ª vara do trabalho de jundiai'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Lençóis Paulista', 'lencois paulista', '2ª Vara do Trabalho de Lençóis Paulista', '2ª vara do trabalho de lencois paulista'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Limeira', 'limeira', '2ª Vara do Trabalho de Limeira', '2ª vara do trabalho de limeira'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Marília', 'marilia', '2ª Vara do Trabalho de Marília', '2ª vara do trabalho de marilia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Paulínia', 'paulinia', '2ª Vara do Trabalho de Paulínia', '2ª vara do trabalho de paulinia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Piracicaba', 'piracicaba', '2ª Vara do Trabalho de Piracicaba', '2ª vara do trabalho de piracicaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Presidente Prudente', 'presidente prudente', '2ª Vara do Trabalho de Presidente Prudente', '2ª vara do trabalho de presidente prudente'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '2ª Vara do Trabalho de Ribeirão Preto', '2ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sertãozinho', 'sertaozinho', '2ª Vara do Trabalho de Sertãozinho', '2ª vara do trabalho de sertaozinho'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sorocaba', 'sorocaba', '2ª Vara do Trabalho de Sorocaba', '2ª vara do trabalho de sorocaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São Carlos', 'sao carlos', '2ª Vara do Trabalho de São Carlos', '2ª vara do trabalho de sao carlos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José do Rio Preto', 'sao jose do rio preto', '2ª Vara do Trabalho de São José do Rio Preto', '2ª vara do trabalho de sao jose do rio preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José dos Campos', 'sao jose dos campos', '2ª Vara do Trabalho de São José dos Campos', '2ª vara do trabalho de sao jose dos campos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Taubaté', 'taubate', '2ª Vara do Trabalho de Taubaté', '2ª vara do trabalho de taubate'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araraquara', 'araraquara', '3ª Vara do Trabalho de Araraquara', '3ª vara do trabalho de araraquara'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araçatuba', 'aracatuba', '3ª Vara do Trabalho de Araçatuba', '3ª vara do trabalho de aracatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bauru', 'bauru', '3ª Vara do Trabalho de Bauru', '3ª vara do trabalho de bauru'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '3ª Vara do Trabalho de Campinas', '3ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jundiaí', 'jundiai', '3ª Vara do Trabalho de Jundiaí', '3ª vara do trabalho de jundiai'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Piracicaba', 'piracicaba', '3ª Vara do Trabalho de Piracicaba', '3ª vara do trabalho de piracicaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '3ª Vara do Trabalho de Ribeirão Preto', '3ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sorocaba', 'sorocaba', '3ª Vara do Trabalho de Sorocaba', '3ª vara do trabalho de sorocaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José do Rio Preto', 'sao jose do rio preto', '3ª Vara do Trabalho de São José do Rio Preto', '3ª vara do trabalho de sao jose do rio preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José dos Campos', 'sao jose dos campos', '3ª Vara do Trabalho de São José dos Campos', '3ª vara do trabalho de sao jose dos campos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bauru', 'bauru', '4ª Vara do Trabalho de Bauru', '4ª vara do trabalho de bauru'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '4ª Vara do Trabalho de Campinas', '4ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jundiaí', 'jundiai', '4ª Vara do Trabalho de Jundiaí', '4ª vara do trabalho de jundiai'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '4ª Vara do Trabalho de Ribeirão Preto', '4ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sorocaba', 'sorocaba', '4ª Vara do Trabalho de Sorocaba', '4ª vara do trabalho de sorocaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José do Rio Preto', 'sao jose do rio preto', '4ª Vara do Trabalho de São José do Rio Preto', '4ª vara do trabalho de sao jose do rio preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José dos Campos', 'sao jose dos campos', '4ª Vara do Trabalho de São José dos Campos', '4ª vara do trabalho de sao jose dos campos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '5ª Vara do Trabalho de Campinas', '5ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jundiaí', 'jundiai', '5ª Vara do Trabalho de Jundiaí', '5ª vara do trabalho de jundiai'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '5ª Vara do Trabalho de Ribeirão Preto', '5ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José dos Campos', 'sao jose dos campos', '5ª Vara do Trabalho de São José dos Campos', '5ª vara do trabalho de sao jose dos campos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '6ª Vara do Trabalho de Campinas', '6ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ribeirão Preto', 'ribeirao preto', '6ª Vara do Trabalho de Ribeirão Preto', '6ª vara do trabalho de ribeirao preto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '7ª Vara do Trabalho de Campinas', '7ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '8ª Vara do Trabalho de Campinas', '8ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campinas', 'campinas', '9ª Vara do Trabalho de Campinas', '9ª vara do trabalho de campinas'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Adamantina', 'adamantina', 'Vara do Trabalho de Adamantina', 'vara do trabalho de adamantina'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Amparo', 'amparo', 'Vara do Trabalho de Amparo', 'vara do trabalho de amparo'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Andradina', 'andradina', 'Vara do Trabalho de Andradina', 'vara do trabalho de andradina'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Aparecida', 'aparecida', 'Vara do Trabalho de Aparecida', 'vara do trabalho de aparecida'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Araras', 'araras', 'Vara do Trabalho de Araras', 'vara do trabalho de araras'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Atibaia', 'atibaia', 'Vara do Trabalho de Atibaia', 'vara do trabalho de atibaia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Avaré', 'avare', 'Vara do Trabalho de Avaré', 'vara do trabalho de avare'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Barretos', 'barretos', 'Vara do Trabalho de Barretos', 'vara do trabalho de barretos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Batatais', 'batatais', 'Vara do Trabalho de Batatais', 'vara do trabalho de batatais'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bebedouro', 'bebedouro', 'Vara do Trabalho de Bebedouro', 'vara do trabalho de bebedouro'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Birigui', 'birigui', 'Vara do Trabalho de Birigui', 'vara do trabalho de birigui'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Botucatu', 'botucatu', 'Vara do Trabalho de Botucatu', 'vara do trabalho de botucatu'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Bragança Paulista', 'braganca paulista', 'Vara do Trabalho de Bragança Paulista', 'vara do trabalho de braganca paulista'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Cajuru', 'cajuru', 'Vara do Trabalho de Cajuru', 'vara do trabalho de cajuru'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Campo Limpo Paulista', 'campo limpo paulista', 'Vara do Trabalho de Campo Limpo Paulista', 'vara do trabalho de campo limpo paulista'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Capivari', 'capivari', 'Vara do Trabalho de Capivari', 'vara do trabalho de capivari'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Capão Bonito', 'capao bonito', 'Vara do Trabalho de Capão Bonito', 'vara do trabalho de capao bonito'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Caraguatatuba', 'caraguatatuba', 'Vara do Trabalho de Caraguatatuba', 'vara do trabalho de caraguatatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Caçapava', 'cacapava', 'Vara do Trabalho de Caçapava', 'vara do trabalho de cacapava'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Cravinhos', 'cravinhos', 'Vara do Trabalho de Cravinhos', 'vara do trabalho de cravinhos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Cruzeiro', 'cruzeiro', 'Vara do Trabalho de Cruzeiro', 'vara do trabalho de cruzeiro'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Dracena', 'dracena', 'Vara do Trabalho de Dracena', 'vara do trabalho de dracena'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Fernandópolis', 'fernandopolis', 'Vara do Trabalho de Fernandópolis', 'vara do trabalho de fernandopolis'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Garça', 'garca', 'Vara do Trabalho de Garça', 'vara do trabalho de garca'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Guaratinguetá', 'guaratingueta', 'Vara do Trabalho de Guaratinguetá', 'vara do trabalho de guaratingueta'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Hortolândia', 'hortolandia', 'Vara do Trabalho de Hortolândia', 'vara do trabalho de hortolandia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Indaiatuba', 'indaiatuba', 'Vara do Trabalho de Indaiatuba', 'vara do trabalho de indaiatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itanhaém', 'itanhaem', 'Vara do Trabalho de Itanhaém', 'vara do trabalho de itanhaem'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itapetininga', 'itapetininga', 'Vara do Trabalho de Itapetininga', 'vara do trabalho de itapetininga'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itapeva', 'itapeva', 'Vara do Trabalho de Itapeva', 'vara do trabalho de itapeva'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itapira', 'itapira', 'Vara do Trabalho de Itapira', 'vara do trabalho de itapira'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itararé', 'itarare', 'Vara do Trabalho de Itararé', 'vara do trabalho de itarare'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itatiba', 'itatiba', 'Vara do Trabalho de Itatiba', 'vara do trabalho de itatiba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itu', 'itu', 'Vara do Trabalho de Itu', 'vara do trabalho de itu'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ituverava', 'ituverava', 'Vara do Trabalho de Ituverava', 'vara do trabalho de ituverava'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Itápolis', 'itapolis', 'Vara do Trabalho de Itápolis', 'vara do trabalho de itapolis'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Jales', 'jales', 'Vara do Trabalho de Jales', 'vara do trabalho de jales'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'José Bonifácio', 'jose bonifacio', 'Vara do Trabalho de José Bonifácio', 'vara do trabalho de jose bonifacio'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Leme', 'leme', 'Vara do Trabalho de Leme', 'vara do trabalho de leme'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Lins', 'lins', 'Vara do Trabalho de Lins', 'vara do trabalho de lins'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Lorena', 'lorena', 'Vara do Trabalho de Lorena', 'vara do trabalho de lorena'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Matão', 'matao', 'Vara do Trabalho de Matão', 'vara do trabalho de matao'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Mococa', 'mococa', 'Vara do Trabalho de Mococa', 'vara do trabalho de mococa'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Mogi Guaçu', 'mogi guacu', 'Vara do Trabalho de Mogi Guaçu', 'vara do trabalho de mogi guacu'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Mogi Mirim', 'mogi mirim', 'Vara do Trabalho de Mogi Mirim', 'vara do trabalho de mogi mirim'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Olímpia', 'olimpia', 'Vara do Trabalho de Olímpia', 'vara do trabalho de olimpia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Orlândia', 'orlandia', 'Vara do Trabalho de Orlândia', 'vara do trabalho de orlandia'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ourinhos', 'ourinhos', 'Vara do Trabalho de Ourinhos', 'vara do trabalho de ourinhos'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Pederneiras', 'pederneiras', 'Vara do Trabalho de Pederneiras', 'vara do trabalho de pederneiras'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Penápolis', 'penapolis', 'Vara do Trabalho de Penápolis', 'vara do trabalho de penapolis'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Piedade', 'piedade', 'Vara do Trabalho de Piedade', 'vara do trabalho de piedade'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Pindamonhangaba', 'pindamonhangaba', 'Vara do Trabalho de Pindamonhangaba', 'vara do trabalho de pindamonhangaba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Pirassununga', 'pirassununga', 'Vara do Trabalho de Pirassununga', 'vara do trabalho de pirassununga'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Porto Ferreira', 'porto ferreira', 'Vara do Trabalho de Porto Ferreira', 'vara do trabalho de porto ferreira'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Presidente Venceslau', 'presidente venceslau', 'Vara do Trabalho de Presidente Venceslau', 'vara do trabalho de presidente venceslau'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Registro', 'registro', 'Vara do Trabalho de Registro', 'vara do trabalho de registro'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Rio Claro', 'rio claro', 'Vara do Trabalho de Rio Claro', 'vara do trabalho de rio claro'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Salto', 'salto', 'Vara do Trabalho de Salto', 'vara do trabalho de salto'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Santa Bárbara d''Oeste', 'santa barbara d''oeste', 'Vara do Trabalho de Santa Bárbara d''Oeste', 'vara do trabalho de santa barbara d''oeste'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Santa Cruz do Rio Pardo', 'santa cruz do rio pardo', 'Vara do Trabalho de Santa Cruz do Rio Pardo', 'vara do trabalho de santa cruz do rio pardo'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Sumaré', 'sumare', 'Vara do Trabalho de Sumaré', 'vara do trabalho de sumare'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São Joaquim da Barra', 'sao joaquim da barra', 'Vara do Trabalho de São Joaquim da Barra', 'vara do trabalho de sao joaquim da barra'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São José do Rio Pardo', 'sao jose do rio pardo', 'Vara do Trabalho de São José do Rio Pardo', 'vara do trabalho de sao jose do rio pardo'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São João da Boa Vista', 'sao joao da boa vista', 'Vara do Trabalho de São João da Boa Vista', 'vara do trabalho de sao joao da boa vista'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São Roque', 'sao roque', 'Vara do Trabalho de São Roque', 'vara do trabalho de sao roque'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'São Sebastião', 'sao sebastiao', 'Vara do Trabalho de São Sebastião', 'vara do trabalho de sao sebastiao'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Tanabi', 'tanabi', 'Vara do Trabalho de Tanabi', 'vara do trabalho de tanabi'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Taquaritinga', 'taquaritinga', 'Vara do Trabalho de Taquaritinga', 'vara do trabalho de taquaritinga'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Tatuí', 'tatui', 'Vara do Trabalho de Tatuí', 'vara do trabalho de tatui'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Teodoro Sampaio', 'teodoro sampaio', 'Vara do Trabalho de Teodoro Sampaio', 'vara do trabalho de teodoro sampaio'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Tietê', 'tiete', 'Vara do Trabalho de Tietê', 'vara do trabalho de tiete'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Tupã', 'tupa', 'Vara do Trabalho de Tupã', 'vara do trabalho de tupa'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Ubatuba', 'ubatuba', 'Vara do Trabalho de Ubatuba', 'vara do trabalho de ubatuba'),
    ('Tribunal Regional do Trabalho da 15ª Região', 'Votuporanga', 'votuporanga', 'Vara do Trabalho de Votuporanga', 'vara do trabalho de votuporanga');

-- 1) comarcas
INSERT INTO comarca (nome_comarca, id_tribunal)
SELECT DISTINCT ON (t.id_tribunal, c.chave_comarca) c.comarca, t.id_tribunal
FROM _carga c
JOIN tribunal t ON t.nome_tribunal = c.tribunal
WHERE NOT EXISTS (
    SELECT 1 FROM comarca x
    WHERE x.id_tribunal = t.id_tribunal
      AND translate(lower(x.nome_comarca), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') = c.chave_comarca
);

-- 2) varas
INSERT INTO vara (nome_vara, id_comarca)
SELECT DISTINCT ON (cm.id_comarca, c.chave_vara) c.vara, cm.id_comarca
FROM _carga c
JOIN tribunal t ON t.nome_tribunal = c.tribunal
JOIN comarca cm ON cm.id_tribunal = t.id_tribunal
 AND translate(lower(cm.nome_comarca), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') = c.chave_comarca
WHERE NOT EXISTS (
    SELECT 1 FROM vara x
    WHERE x.id_comarca = cm.id_comarca
      AND translate(lower(x.nome_vara), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') = c.chave_vara
);

COMMIT;
