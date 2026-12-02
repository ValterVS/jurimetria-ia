# Jurimetria IA

Sistema web que organiza processos judiciais trabalhistas e mostra, com números, como os juízes e desembargadores costumam decidir cada tipo de pedido.

## O que é

Um escritório cadastra seus processos, envia o texto das sentenças e acórdãos, e uma IA (Claude, da Anthropic) lê cada decisão e extrai as informações importantes: quais pedidos foram julgados, o resultado de cada um (procedente, improcedente ou parcialmente procedente), valores, juiz, relator e se o acórdão reformou a sentença. Com o histórico acumulado, o sistema calcula estatísticas de jurimetria.

## Para que serve

Ajudar o advogado a entender a tendência de quem vai julgar o caso. Em vez de depender só da experiência, ele consulta o histórico: "em danos morais, este juiz julgou 70% improcedente". Com isso pode ajustar a estratégia e os argumentos antes de peticionar ou recorrer.

## O que faz

- **Cadastro de processos**, partes, pedidos, sentenças e acórdãos, com tribunal, comarca, vara, juiz e desembargadores.
- **Análise por IA** do texto da decisão (colado ou enviado em PDF, DOCX ou TXT). Dados pessoais como CPF, CNPJ e e-mail são mascarados antes do envio.
- **Pedidos do processo**: cada pedido guarda o resultado da sentença (com o juiz) e do acórdão (com o relator), e é marcado quando o acórdão reformou a sentença.
- **Dashboard**: total de processos, por tipo e por andamento, valor das causas, valor de condenação, total de benefícios e os pedidos mais frequentes.
- **Jurimetria**, com filtros por tribunal, comarca, vara, juiz, desembargador, pedido e período:
  - **Resumo:** como os pedidos foram julgados e a taxa de reforma em 2º grau.
  - **Por pedido:** resultado de cada tipo de pedido.
  - **Por julgador:** chance histórica de cada resultado, por pedido, para cada juiz e desembargador.
  - **Por tribunal:** estatísticas por tribunal, comarca e vara.
- **Contas por empresa**: login com verificação por e-mail, e cada empresa vê só os próprios processos.

## Benefícios

- Economiza tempo: a IA lê a decisão e preenche os dados, sem digitação manual.
- Decisões com base em dados do próprio escritório, não só em percepção.
- Mostra onde os pedidos têm mais ou menos chance, com aviso quando a amostra é pequena.
- Visão geral do portfólio de processos e do valor economizado (benefício).
- Dados organizados e consultáveis, em vez de espalhados em pastas e planilhas.

## Importante

Os percentuais são estatísticas históricas dos processos cadastrados. Não são previsão nem garantia de resultado, e não substituem a análise do advogado. Quanto mais decisões cadastradas, mais confiável fica o número.

## Tecnologias

- **Backend:** Node.js, Express e PostgreSQL
- **Frontend:** React, Vite e Tailwind CSS
- **IA:** Claude (Anthropic)
- **Hospedagem:** Render (API e site) e Supabase (banco)

## Como rodar localmente

Precisa de Node.js 18 ou mais e PostgreSQL.

```
# banco: crie um banco vazio e aplique database/schema.sql
# (opcional) database/seed.sql carrega dados fictícios de demonstração

# backend
cd backend
cp .env.example .env     # preencha DATABASE_URL, JWT_SECRET e ANTHROPIC_API_KEY
npm install
npm run dev              # http://localhost:3000

# frontend (outro terminal)
cd frontend
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm install
npm run dev              # http://localhost:5173
```

Testes do backend: `cd backend && npm test`.

## Publicação (deploy)

O passo a passo de Supabase + Render está em [docs/DEPLOY.md](docs/DEPLOY.md).

## Estrutura

```
backend/    API (rotas, serviços, repositórios, integração com a IA)
frontend/   interface web
database/   schema.sql, seed.sql e scripts de migração
docs/       documentação de deploy
```
