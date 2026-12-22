# Customer API

[![CI](https://github.com/hugopereira-cs/customer-app-api/actions/workflows/ci.yml/badge.svg)](https://github.com/hugopereira-cs/customer-app-api/actions/workflows/ci.yml)

API REST para gerenciamento de clientes com **autenticação JWT completa**: access token de curta duração, **refresh token com rotação em cookie `HttpOnly`**, **logout com revogação real** e **controle de acesso por papéis (RBAC)**. Construída com **TypeScript**, **Express 5**, **Prisma ORM** e **MongoDB**.

## 🌐 API em Produção

- **Base URL:** https://customer-app-api.onrender.com
- **Healthcheck:** https://customer-app-api.onrender.com/health

> **Nota (Render Free Tier):** a instância hiberna após 15 minutos sem requisições, então a primeira chamada pode levar cerca de 30–50 segundos para acordar o servidor.

## 🖥️ Frontend

O frontend desta aplicação é mantido no repositório [customer-app-ui](https://github.com/hugopereira-cs/customer-app-ui).

## 🧰 Stack

- **Runtime / Linguagem:** Node.js + TypeScript (modo `strict`)
- **Framework HTTP:** Express 5
- **Banco de dados:** MongoDB Atlas com Prisma ORM
- **Autenticação e segurança:** `jsonwebtoken` (JWT), `bcryptjs` (hash de senhas), `node:crypto` (SHA-256 + `jti` UUID), `cookie-parser`, `express-rate-limit`, `helmet`
- **Validação de entrada:** Zod v4 (schemas + sanitização + inferência de tipos)
- **Testes automatizados:** Vitest + Supertest (55 testes unitários e de integração HTTP)
- **Qualidade de código & CI/CD:** Biome (lint + format), `tsc --noEmit` (typecheck), GitHub Actions (CI) e Render (deploy contínuo)

## ✨ Funcionalidades

- **Cadastro e login de usuários** com senhas armazenadas como hash `bcrypt`.
- **Access token JWT de curta duração (15 min)** enviado no header `Authorization: Bearer`.
- **Refresh token (7 dias) em cookie `HttpOnly`** com **rotação a cada uso**, **claim `jti` única**, **detecção de reuso com revogação imediata** e **revogação no logout**.
- **Rate limiting nas rotas de autenticação** (`/auth/login`, `/auth/register` e `/auth/refresh`) e **headers HTTP de segurança** com `helmet`.
- **Controle de acesso por papéis (RBAC) + isolamento por dono (BOLA/IDOR):** usuários `USER` gerenciam apenas os próprios clientes (`Customer.userId` vinculado ao JWT); `ADMIN` visualiza/edita todos os clientes e pode remover qualquer cliente.
- **Consulta da sessão autenticada** via `GET /api/auth/me` e **healthcheck** em `GET /health`.
- **CRUD de clientes** protegido por middleware de autenticação.
- **Validação de payloads e parâmetros com Zod** (`req.body` e `req.params`), retornando `400 Bad Request` com `{ message, errors }` detalhados por campo.
- **Suíte de testes automatizados** cobrindo helpers, middlewares, rotas HTTP, segurança e healthcheck.
- **Tratamento padronizado de erros** com códigos HTTP semânticos (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`) e resposta sempre no formato `{ "message": "..." }`.

## 🎯 Decisões Técnicas em Destaque

| Decisão | Por quê |
| --- | --- |
| **Arquitetura em camadas** (`routes → middlewares → controllers → services → repositories`) | Cada camada tem uma única responsabilidade: o *controller* cuida só de HTTP (status, JSON e cookies), o *service* da regra de negócio e o *repository* do acesso a dados. Facilita manutenção e testes. |
| **Access token curto + refresh token longo, com segredos diferentes** | Se um access token vazar, ele expira em minutos. O refresh token usa outra chave (`JWT_REFRESH_SECRET`), então um não pode ser usado no lugar do outro. |
| **Refresh token em cookie `HttpOnly` + `path=/api/auth`** | `HttpOnly` impede que JavaScript (ex.: um ataque XSS) leia o token; o `path` restrito faz o navegador enviar o cookie apenas para as rotas de autenticação. Em desenvolvimento usa `SameSite=Lax`; em produção (`NODE_ENV=production`) usa `SameSite=None` + `Secure` para suportar deploy cross-site sobre HTTPS (ex.: API no Render + frontend na Vercel). |
| **Rotação de refresh token + detecção de reuso + claim `jti`** | Cada refresh token recebe um `jti` único (`crypto.randomUUID()`), garantindo rotação real mesmo dentro do mesmo segundo. Se um token antigo (já rotacionado) for reapresentado, a assinatura válida com hash divergente indica possível roubo e **revoga imediatamente a sessão ativa** (`refreshTokenHash = null`). |
| **Rate limiting + `trust proxy` + `helmet`** | Limita tentativas em `/auth/login`, `/auth/register` (10 req / 15 min) e `/auth/refresh` (30 req / 15 min) retornando `429`; `trust proxy` lê o IP real atrás de proxies reversos de deploy (Render, Railway, Fly.io); `helmet` protege headers HTTP padrão. |
| **SHA-256 (e não bcrypt) para o refresh token** | O bcrypt considera apenas os primeiros 72 bytes da entrada, e um JWT é bem maior que isso. Como o token já tem alta entropia, um hash rápido como SHA-256 é seguro e considera o token inteiro. |
| **bcrypt com salt e fator de custo para senhas** | Torna ataques de força bruta caros e faz senhas iguais gerarem hashes diferentes (inviabiliza *rainbow tables*). |
| **RBAC com *middleware factory* (`requireRole("ADMIN")`)** | Separa claramente **autenticação (`401` – quem é você?)** de **autorização (`403` – você pode fazer isso?)** e é reutilizável em qualquer rota. |
| **Isolamento de clientes por dono (`userId`) — proteção contra BOLA/IDOR (OWASP API1)** | Cada `Customer` criado é vinculado ao `req.user.id` vindo do JWT (nunca aceito do `req.body`). Usuários `USER` só listam, buscam e editam os próprios clientes (tentativas em IDs de terceiros retornam `404` para não vazar existência); `ADMIN` mantém visão global. |
| **`role` nunca é aceito no cadastro** | Todo usuário nasce como `USER` (`@default(USER)` no Prisma), evitando escalonamento de privilégio pelo `req.body`. No refresh, a `role` é relida do banco, então promoções/rebaixamentos passam a valer sem novo login. |
| **Mensagem genérica em login inválido** | E-mail inexistente e senha errada retornam o mesmo `401`, impedindo a enumeração de usuários cadastrados. |
| **Validação do payload do JWT em tempo de execução** | O retorno do `jwt.verify` é checado campo a campo (`sub`, `email`, `role`) em vez de confiar em um `as` do TypeScript; `req.user` é tipado via *declaration merging*. |
| **Validação de entrada com Zod + *middleware factory* (`validateBody` / `validateParams`)** | Valida tipos em runtime (impedindo crashes `500` com payloads malformados), sanitiza strings (`trim`/`toLowerCase`), remove campos extras indesejados automaticamente e serve como fonte única de verdade para os tipos TypeScript via `z.infer`. |
| **Testes unitários e de integração HTTP (Vitest + Supertest)** | Exercita a pilha HTTP real em memória via `createApp()` (incluindo cookies `HttpOnly`, rotação, detecção de reuso, rate limiting, revogação no logout, RBAC e proteção contra BOLA/IDOR) com mock dos repositórios, rodando 55 testes em ~1.5s sem depender de conexão externa com o banco. |
| **Fail-fast e higiene de segredos** | A API lança erro imediatamente se `JWT_SECRET`/`JWT_REFRESH_SECRET` não estiverem definidos; `.env` fica fora do Git e as variáveis necessárias são documentadas em `.env.example`. |

## 🏗️ Arquitetura

```text
routes → middlewares (auth / role / validate) → controllers → services → repositories → Prisma / MongoDB
```

O diagrama visual completo (rotas públicas e privadas, middlewares de autenticação e autorização, utilitários, models e collections) está em [docs/arch/arch.excalidraw](docs/arch/arch.excalidraw).

### Fluxo de autenticação

```mermaid
sequenceDiagram
    participant F as Frontend
    participant A as API
    participant DB as MongoDB
    F->>A: POST /api/auth/login (email e senha)
    A->>DB: Busca o usuário e compara o hash bcrypt
    A->>DB: Salva o SHA-256 do refresh token
    A-->>F: 200 com accessToken no JSON + Set-Cookie refreshToken (HttpOnly)
    F->>A: GET /api/customers (Authorization: Bearer accessToken)
    A-->>F: 200 OK
    Note over F,A: O access token expira (15 min)
    F->>A: POST /api/auth/refresh (cookie enviado automaticamente)
    A->>DB: Confere o hash e rotaciona o refresh token
    A-->>F: 200 com novo accessToken + novo Set-Cookie
    F->>A: POST /api/auth/logout
    A->>DB: Remove o hash (refreshTokenHash = null)
    A-->>F: 200 + cookie removido
```

## 🚀 Como executar o projeto

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie um arquivo `.env` na raiz do projeto tomando como base o [`.env.example`](.env.example):

   ```env
   PORT=<porta>
   DATABASE_URL=<string-de-conexao-mongodb>

   JWT_SECRET=<chave-secreta-forte>
   JWT_EXPIRES_IN=15m
   JWT_REFRESH_SECRET=<outra-chave-secreta-forte>
   JWT_REFRESH_EXPIRES_IN=7d

   FRONTEND_URL=http://localhost:5173
   ```

   Gere cada chave secreta (use valores **diferentes** para `JWT_SECRET` e `JWT_REFRESH_SECRET`) com:

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   - Se `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` não forem informados, os padrões são `15m` e `7d`.
   - `FRONTEND_URL` define a origem liberada no CORS (com `credentials: true`, necessário para o envio de cookies).
   - Com `NODE_ENV=production`, o cookie do refresh token passa a usar `Secure` (HTTPS obrigatório) e `SameSite=None` para suportar deploy cross-site.

3. Gere o Prisma Client e sincronize o schema e os índices com o MongoDB:

   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. Inicie o servidor em modo de desenvolvimento:

   ```bash
   npm run start:dev
   ```

A API escuta na porta definida em `PORT` e todos os endpoints ficam sob o prefixo `/api`.

## 🔐 Autenticação e Autorização

### Access token

As rotas protegidas exigem o access token no header `Authorization`:

```http
Authorization: Bearer <accessToken>
```

Token ausente, malformado, inválido ou expirado retorna `401 Unauthorized` com `message` igual a `Token is missing`, `Token is invalid` ou `Token is expired`.

### Refresh token

- É enviado pela API no cookie `refreshToken` (`HttpOnly`, `Path=/api/auth`, validade de 7 dias; `SameSite=Lax` em desenvolvimento e `SameSite=None` + `Secure` em produção) no login e a cada refresh.
- **Nunca** aparece no corpo JSON das respostas.
- No frontend, as requisições para `/api/auth/login`, `/api/auth/refresh` e `/api/auth/logout` precisam ser feitas com credenciais habilitadas (`credentials: "include"` no `fetch` ou `withCredentials: true` no Axios) para que o navegador armazene e envie o cookie cross-origin.

### Papéis (RBAC)

| Papel | Permissões |
| --- | --- |
| `USER` | Criar clientes e listar, buscar e atualizar **apenas os próprios clientes** |
| `ADMIN` | Visualizar e atualizar **todos os clientes** + **remover clientes** |

- Todo usuário é criado como `USER`. Para promover alguém a `ADMIN`, altere o campo `role` diretamente no banco (por exemplo, com `npx prisma studio` ou pelo MongoDB Atlas).
- Um usuário autenticado sem a permissão necessária recebe `403 Forbidden` (`Insufficient permissions`).

## 📡 Endpoints da API

Os exemplos consideram `http://localhost:<PORT>/api` como URL base.

| Método | Endpoint | Acesso | Descrição |
| --- | --- | --- | --- |
| `GET` | `/health` *(fora de `/api`)* | Público | Healthcheck da API para plataformas de deploy |
| `POST` | `/auth/register` | Público | Cadastra um novo usuário (`role` = `USER`) |
| `POST` | `/auth/login` | Público | Retorna o access token e define o cookie do refresh token |
| `POST` | `/auth/refresh` | Cookie `refreshToken` | Rotaciona o refresh token e retorna um novo access token |
| `POST` | `/auth/logout` | Cookie `refreshToken` (opcional) | Revoga o refresh token e remove o cookie |
| `GET` | `/auth/me` | Bearer JWT | Retorna o perfil do usuário autenticado |
| `GET` | `/customers` | Bearer JWT | Lista todos os clientes |
| `POST` | `/customers` | Bearer JWT | Cria um novo cliente |
| `GET` | `/customers/:id` | Bearer JWT | Busca um cliente pelo ID |
| `PATCH` | `/customers/:id` | Bearer JWT | Atualiza parcialmente um cliente (`name`, `email` e/ou `status`) |
| `DELETE` | `/customers/:id` | Bearer JWT + `ADMIN` | Remove um cliente |

### Cadastrar usuário

`POST /auth/register`

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "strongpassword"
}
```

Exige `name`, `email` e `password` (mínimo de 6 caracteres). O e-mail é normalizado (`trim` + minúsculas) e a senha é salva como hash bcrypt. Retorna `201 Created` com `id`, `name`, `email`, `role` e `created_at` — nunca a senha. E-mail já cadastrado retorna `409 Conflict`.

### Fazer login

`POST /auth/login`

```json
{
  "email": "ada@example.com",
  "password": "strongpassword"
}
```

Retorna `200 OK` com o access token e os dados públicos do usuário, além do header `Set-Cookie` com o refresh token:

```json
{
  "accessToken": "<jwt>",
  "user": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "USER"
  }
}
```

Credenciais inválidas retornam `401 Unauthorized` (`Invalid credentials`).

### Renovar o access token

`POST /auth/refresh`

Não precisa de body: o navegador envia o cookie `refreshToken` automaticamente. Em caso de sucesso, retorna `200 OK` com um novo `accessToken` (e os dados do usuário) e substitui o cookie por um novo refresh token. Se o cookie estiver ausente, inválido, expirado ou já revogado, retorna `401 Unauthorized` e o cookie é removido.

### Sair (logout)

`POST /auth/logout`

Remove o hash do refresh token no banco (invalidando a sessão), apaga o cookie e retorna `200 OK`:

```json
{ "message": "Logged out successfully" }
```

### Consultar usuário autenticado

`GET /auth/me` *(exige token `Bearer`)* retorna `200 OK` com `id`, `name`, `email`, `role` e `created_at`.

### Criar cliente

`POST /customers` *(exige token `Bearer`)*

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "status": true
}
```

Exige `name` e `email` válidos. Se `status` for omitido, o valor padrão `true` é aplicado. Retorna o cliente criado.

### Buscar cliente por ID

`GET /customers/:id` *(exige token `Bearer`)* retorna o cliente correspondente. O ID deve ser um ObjectId hexadecimal de 24 caracteres do MongoDB.

### Atualizar cliente (parcial)

`PATCH /customers/:id` *(exige token `Bearer`)*

Aceita qualquer combinação de `name`, `email` e `status` (ao menos um campo obrigatório) e retorna `200 OK` com o objeto do cliente atualizado:

```json
{
  "name": "Ada Lovelace",
  "email": "ada.lovelace@example.com",
  "status": false
}
```

### Remover cliente

`DELETE /customers/:id` *(exige token `Bearer` de um usuário `ADMIN`)* remove o cliente correspondente. Usuários `USER` recebem `403 Forbidden`.

## 🧪 Testes

A suíte possui **55 testes automatizados** (Vitest + Supertest) organizados em 9 arquivos, rodando em ~1.5s sem necessidade de banco externo:

- **Helpers (`src/utils/*.test.ts`):** hash e comparação `bcrypt` com salt aleatório, assinatura/verificação de access e refresh tokens, unicidade via `jti`, isolamento de segredos e hash determinístico SHA-256.
- **Middlewares (`src/middlewares/*.test.ts`):** `authMiddleware` (ausente, malformado, inválido, expirado e válido), `requireRole` (`401` vs. `403` vs. `next`), `validateBody` / `validateParams` e `createRateLimiter` (`429` + `RateLimit` headers).
- **Integração HTTP (`src/tests/*.test.ts`):** fluxo completo de `/auth/register`, `/auth/login`, `/auth/me`, `/auth/refresh` e `/auth/logout` com cookies `HttpOnly`, detecção de reuso de refresh token, proteção contra escalonamento de privilégio, RBAC + proteção contra BOLA/IDOR em `/customers`, rejeição de payloads malformados com `400` e `GET /health` com headers do `helmet`.

```bash
npm test
```

## ☁️ Deploy & CI/CD (Produção)

A API está publicada no **Render** (conectada ao **MongoDB Atlas**) com pipeline de **CI** no GitHub Actions (`.github/workflows/ci.yml`) validando lint, typecheck, 55 testes e build a cada `push`/`pull_request` na `main`:

- **URL de produção:** https://customer-app-api.onrender.com
- **Build command:** `npm ci --include=dev && npm run build` *(instala dependências de build mesmo com `NODE_ENV=production`, executa `prisma generate` e gera o bundle `tsdown` em `dist/server.mjs`)*
- **Start command:** `npm start` *(executa `node dist/server.mjs`)*
- **Healthcheck path:** `/health`
- **Variáveis em produção:** `NODE_ENV=production` *(ativa `Secure` e `SameSite=None` nos cookies para HTTPS cross-site)*, `NODE_VERSION=24`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` e `FRONTEND_URL` *(a variável `PORT` é injetada automaticamente pelo Render)*.
- **MongoDB Atlas (Render):** como o plano gratuito do Render não possui IP fixo de saída, o acesso de rede no Atlas está liberado via `0.0.0.0/0` com autenticação por credenciais fortes e TLS.

## 🛠️ Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run start:dev` | Inicia o servidor com `tsx`, carregando as variáveis do `.env` |
| `npm run start:watch` | Inicia o servidor em modo watch, carregando as variáveis do `.env` |
| `npm run dist` | Compila a aplicação com `tsdown` para `dist/server.mjs` |
| `npm run build` | Gera o Prisma Client e compila a aplicação para produção |
| `npm start` | Executa o servidor compilado em `dist/server.mjs` |
| `npm run start:dist` | Compila e executa o servidor gerado |
| `npm test` | Executa toda a suíte de testes automatizados com Vitest |
| `npm run test:watch` | Executa os testes em modo watch |
| `npm run typecheck` | Executa a verificação de tipos do TypeScript (`tsc --noEmit`) |
| `npm run lint` | Executa a análise de código com Biome |
| `npm run format` | Formata o projeto com Biome |

## 🗺️ Evoluções futuras (escala)

- **Multi-dispositivo:** extrair `refreshTokenHash` para uma collection `RefreshToken` separada com `familyId` para permitir múltiplas sessões simultâneas.
- **Rate limiting distribuído:** substituir o store em memória do `express-rate-limit` por Redis caso a API escale para múltiplas instâncias.
