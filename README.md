# Customer API

API REST para gerenciamento de clientes com autenticação baseada em **JWT (JSON Web Token)**. Construída com **TypeScript**, **Express 5** e **Prisma ORM**, utilizando **MongoDB** como banco de dados.

## 🖥️ Frontend

O frontend desta aplicação é mantido no repositório [customer-app-ui](https://github.com/hugopereira-cs/customer-app-ui).

## ✨ Funcionalidades

- **Cadastro e login de usuários** com hash seguro de senhas usando `bcryptjs` (salt aleatório + fator de custo) e emissão de tokens JWT assinados com `jsonwebtoken`.
- **Consulta da sessão autenticada** via `GET /api/auth/me` utilizando o usuário extraído do token.
- **CRUD completo de clientes** (listar, criar, buscar por ID, atualizar e-mail e deletar) protegido por middleware de autenticação JWT (`Authorization: Bearer <token>`).
- **Validação de entrada e tratamento padronizado de erros** com códigos HTTP semânticos (`200`, `201`, `400`, `401`, `403`, `404`, `409`).
- Registros de clientes com nome, e-mail, status e timestamps opcionais de criação e atualização.
- IDs de usuários e clientes utilizando MongoDB ObjectIds.

## 🏗️ Arquitetura e Decisões Técnicas

A API segue uma **arquitetura em camadas** para separar responsabilidades e facilitar manutenção e testes:

```text
routes → middlewares → controllers → services → repositories → Prisma / MongoDB
```

- **Separação de domínio (`User` vs. `Customer`):** quem se autentica na API (`User`, com e-mail único e senha em hash) é modelado separadamente dos clientes gerenciados (`Customer`).
- **Autenticação Stateless com JWT:** após o login, o servidor assina um token contendo `sub` (ID do usuário), `email`, `iat` e `exp`. Nas rotas protegidas, o `authMiddleware` valida a assinatura e a expiração sem precisar armazenar sessão em memória e injeta `req.user` (tipado via *declaration merging* do TypeScript em `src/types/express.d.ts`).
- **Segurança no fluxo de auth:**
  - Senhas nunca são salvas em texto puro nem retornadas nas respostas JSON.
  - E-mails são normalizados (`trim` + `toLowerCase`) e protegidos por índice `@unique` no MongoDB.
  - Credenciais inválidas no login retornam sempre a mesma resposta `401 Unauthorized`, evitando enumeração de usuários.

O diagrama visual completo da arquitetura (rotas públicas e privadas, middleware JWT, utilitários e collections do banco) pode ser consultado em [docs/arch/arch.excalidraw](docs/arch/arch.excalidraw).

## 🧰 Requisitos

- Node.js e npm
- Um banco de dados MongoDB e sua string de conexão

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
   JWT_EXPIRES_IN=1h
   ```

   Você pode gerar uma `JWT_SECRET` forte localmente com:

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   Se `JWT_EXPIRES_IN` não for informado, o padrão adotado é `1h`.

3. Gere o Prisma Client e sincronize o schema e os índices com o MongoDB:

   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. Inicie o servidor em modo de desenvolvimento:

   ```bash
   npm run start:dev
   ```

A API escuta na porta definida em `PORT` e todos os endpoints são expostos sob o prefixo `/api`.

## 🔐 Autenticação

As rotas protegidas exigem um token JWT válido enviado no header `Authorization` no formato `Bearer`:

```http
Authorization: Bearer <accessToken>
```

- Tokens ausentes, malformados, inválidos ou expirados retornam `401 Unauthorized` com o campo `message` (`Token is missing`, `Token is invalid` ou `Token expired`).
- Tentar cadastrar um e-mail já existente retorna `409 Conflict`.

## 📡 Endpoints da API

Os exemplos abaixo consideram `http://localhost:<PORT>/api` como URL base.

| Método | Endpoint | Autenticação | Descrição |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Pública | Cadastra um novo usuário |
| `POST` | `/auth/login` | Pública | Autentica o usuário e retorna um JWT |
| `GET` | `/auth/me` | Bearer JWT | Retorna o perfil do usuário autenticado |
| `GET` | `/customers` | Bearer JWT | Lista todos os clientes |
| `POST` | `/customers` | Bearer JWT | Cria um novo cliente |
| `GET` | `/customers/:id` | Bearer JWT | Busca um cliente pelo ID |
| `PATCH` | `/customers/:id` | Bearer JWT | Atualiza o e-mail de um cliente |
| `DELETE` | `/customers/:id` | Bearer JWT | Remove um cliente |

### Cadastrar usuário

`POST /auth/register`

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "strongpassword"
}
```

A requisição deve conter `name`, `email` e `password` (mínimo de 6 caracteres). O e-mail é normalizado e a senha é armazenada como hash bcrypt. Em caso de sucesso, retorna `201 Created` com os dados públicos do usuário (`id`, `name`, `email`, `created_at`) — sem nunca expor a senha.

### Fazer login

`POST /auth/login`

```json
{
  "email": "ada@example.com",
  "password": "strongpassword"
}
```

Em caso de sucesso, retorna `200 OK` com o JWT assinado e os dados públicos do usuário:

```json
{
  "accessToken": "<jwt>",
  "user": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "name": "Ada Lovelace",
    "email": "ada@example.com"
  }
}
```

Credenciais inválidas retornam `401 Unauthorized`.

### Consultar usuário autenticado

`GET /auth/me`

Exige o header `Authorization: Bearer <accessToken>`. Retorna `200 OK` com o perfil público do usuário logado (`id`, `name`, `email`, `created_at`).

### Criar cliente

`POST /customers` *(exige token `Bearer`)*

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "status": true
}
```

A requisição deve incluir `name` e `email`. Caso `status` seja omitido ou falsy, o service define o valor como `true`. Em caso de sucesso, retorna o cliente criado.

### Buscar cliente por ID

`GET /customers/:id` *(exige token `Bearer`)* retorna o cliente correspondente. O ID deve ser um ObjectId hexadecimal de 24 caracteres do MongoDB.

### Atualizar e-mail do cliente

`PATCH /customers/:id` *(exige token `Bearer`)*

```json
{
  "email": "ada.lovelace@example.com"
}
```

A requisição deve informar o novo `email`.

### Deletar cliente

`DELETE /customers/:id` *(exige token `Bearer`)* remove o cliente correspondente.

Entradas inválidas, falhas de autenticação e registros inexistentes retornam uma resposta de erro contendo o campo `message`.

## 🛠️ Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run start:dev` | Inicia o servidor com `tsx`, carregando as variáveis do `.env` |
| `npm run start:watch` | Inicia o servidor em modo watch, carregando as variáveis do `.env` |
| `npm run dist` | Compila a aplicação para a pasta `dist` |
| `npm run start:dist` | Compila a aplicação e executa o servidor gerado |
| `npm run typecheck` | Executa a verificação de tipos do TypeScript (`tsc --noEmit`) |
| `npm run lint` | Executa a análise de código com Biome |
| `npm run format` | Formata o projeto com Biome |
