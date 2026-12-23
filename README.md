# HelpDesk TI

Sistema web para abertura, acompanhamento e gerenciamento de chamados de suporte de TI.

## Portais do Deskio por empresa

| Portal | Caminho | Título |
|---|---|---|
| JTD Transportes | `/jtd` | Deskio - JTD Transportes |
| GMAC | `/gmac` | Deskio - GMAC |
| Administração central | `/admin` | Deskio |
| Chamados por empresa | `/admin/chamados-por-empresa` | Chamados por empresa |

O endereço raiz e os caminhos públicos antigos redirecionam para o portal JTD, mantendo os links já usados pelos colaboradores. O backend também mantém as rotas públicas antigas como aliases exclusivos da JTD. Empresas adicionais podem ser cadastradas em **Admin > Empresas**, sem alteração das rotas.

### Chamados da Empresa

O botão **Chamados da Empresa** ocupa o mesmo lugar do antigo **Meus Chamados**. Os endereços são `/jtd/chamados` e `/gmac/chamados`; `/chamados` continua redirecionando para a JTD.

A tela é compartilhada e não exige CPF, e-mail ou login. Por padrão, lista chamados abertos e em andamento da empresa do portal. A busca pelo nome do solicitante aceita partes do nome, ignora acentos e maiúsculas/minúsculas e é aplicada no PostgreSQL antes da paginação. O filtro **Situação** permite consultar também resolvidos ou todas as situações.

O endpoint público `GET /api/portais/:empresaSlug/chamados` retorna exclusivamente protocolo, nome do solicitante, título, situação, abertura e última atualização. O escopo da empresa é resolvido no backend pela rota. A lista não oferece links para os detalhes completos, não retorna WhatsApp, CPF, descrição, comentários internos, e-mails ou prints e não concede acesso a esses dados com base no nome digitado. O admin mantém a visão completa e o filtro por empresa.

### Cadastro e acesso individual dos colaboradores

1. Em **Admin > Setores**, cadastre os setores com a empresa correta.
2. Em **Admin > Colaboradores**, cadastre nome, empresa, setor e e-mail corporativo real. O ID interno é gerado automaticamente; não há cadastro de CPF.
3. Quando necessário acessar detalhes pessoais, o colaborador solicita um link em `/:empresa/acesso` para o e-mail cadastrado na empresa do portal. Esse acesso é independente da lista compartilhada. A resposta não informa se um e-mail existe no cadastro.
4. O link de e-mail vale por 15 minutos, pode ser utilizado uma vez e exige um clique em **Confirmar acesso**. A sessão dura até 7 dias e é revogada se o cadastro for desativado ou o e-mail alterado.
5. Depois do acesso, o formulário oferece autocomplete de nomes da mesma empresa. A identidade gravada no chamado é sempre a do colaborador que confirmou o acesso; digitar o nome de outra pessoa não permite assumir seu cadastro.

Sem acesso identificado, o formulário aceita nome livre e WhatsApp e não consulta a lista de colaboradores. Não há campo nem obrigatoriedade de CPF. Os dados resumidos aparecem em **Chamados da Empresa**, independentemente do vínculo com um cadastro. Nome, telefone e protocolo sozinhos não liberam detalhes privados. O suporte pode conferir a identidade e usar **Vincular ao cadastro do colaborador** no detalhe do chamado para habilitar o acesso individual ao registro. Não há associação automática por nome, pois podem existir homônimos. A API de listagem individual continua protegida em `/:empresa/meus-chamados`.

### Configuração dos e-mails

No ambiente do backend, configure:

O envio pode usar a API HTTPS do Resend ou SMTP. Para Render gratuito, use a opção HTTPS, pois o plano bloqueia as portas SMTP 25, 465 e 587 ([limitações do Render](https://render.com/docs/free#other-limitations)). Cadastre um remetente verificado no provedor e configure:

```env
PUBLIC_APP_URL=https://endereco-publico-do-frontend
RESEND_API_KEY=sua_chave_do_resend
MAIL_FROM=Deskio <suporte@empresa.com.br>
```

Alternativamente, em hospedagem que permita SMTP:

```env
PUBLIC_APP_URL=https://endereco-publico-do-frontend
SMTP_HOST=host-do-provedor-smtp
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=usuario-smtp
SMTP_PASS=senha-smtp
SMTP_FROM=Deskio <suporte@empresa.com.br>
```

`PUBLIC_APP_URL` deve apontar para o frontend e incluir sua subpasta, se houver. Se o frontend for servido em uma subpasta (por exemplo, GitHub Pages), defina também `VITE_BASE_PATH=/deskio_jtdtransportes/` no build; a instalação na raiz usa `/` por padrão. Em desenvolvimento, use `PUBLIC_APP_URL=http://localhost:3000`. Para SMTP com TLS direto na porta 465, configure `SMTP_SECURE=true`. O envio fica indisponível, com aviso na tela, enquanto o SMTP não estiver configurado. Nenhum token de acesso é exibido na resposta de solicitação ou nos logs.

#### Aviso de novos chamados

A cada chamado aberto em qualquer portal, o backend envia um aviso com protocolo, empresa, setor, solicitante, WhatsApp, prioridade, título, descrição e o link do chamado no painel admin para `jtdtransporteltda@gmail.com`. Para usar outro destinatário, defina `NOTIFICACAO_CHAMADOS_EMAIL`; deixe-a vazia para desativar o aviso. O envio usa a mesma configuração de e-mail acima e ocorre em segundo plano: se falhar, o chamado é aberto normalmente e o erro fica registrado no log do backend.

### Histórico existente e anexos

A origem dos registros antigos não foi confirmada. A atualização preserva as tabelas, os históricos e os valores legados, sem atribuir automaticamente esses registros à JTD. As colunas antigas de CPF ficam opcionais e não são usadas na autenticação nem preenchidas por novos formulários.

Em **Admin > Histórico pendente**, confira os registros, selecione a empresa e o setor de destino e confirme explicitamente a origem. A classificação só altera os registros selecionados, mantém os demais pendentes e registra o administrador e os IDs na auditoria. Registros sem empresa ficam fora dos portais. Um setor antigo compartilhado deve ser substituído, na classificação de cada chamado, por um setor cadastrado para a empresa correta.

Cada novo chamado e solicitação de equipamento recebe a empresa a partir da rota no backend. A lista compartilhada verifica a empresa e retorna apenas dados resumidos. Consulta aos detalhes por protocolo, lista pessoal, autocomplete e download de anexos verificam empresa e identidade. O admin autenticado tem acesso central às empresas. Os prints são armazenados no PostgreSQL em vez do disco temporário do Render: até 3 imagens PNG, JPEG ou WebP de 5 MB por chamado, com validação do conteúdo e download autenticado.

### Validação automatizada

```powershell
# Backend: PostgreSQL temporário e SMTP de teste, sem acessar serviços reais.
npm --prefix backend install
npm --prefix backend test

# Frontend: build e navegação completa nos dois portais.
npm --prefix frontend install
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

O teste de navegador usa Microsoft Edge instalado. Para usar Chrome, defina `$env:PLAYWRIGHT_CHANNEL="chrome"`. As capturas ficam em `backend/test-artifacts/`, fora do Git. A suíte cobre abertura com print em cada empresa, acesso por e-mail, filtro administrativo, homônimos, bloqueio entre empresas e colaboradores, preservação/classificação do legado e reinício do backend.

Para compartilhar em produção, publique o frontend e o backend, configure `DATABASE_URL`, o SMTP e `PUBLIC_APP_URL`, e use `ENDERECO_DO_FRONTEND/jtd` e `ENDERECO_DO_FRONTEND/gmac`. O código não publica automaticamente alterações na hospedagem existente.

## Estrutura do Projeto

```
helpdesk/
├── backend/          # API Node.js + Express
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── database.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/         # React + Vite
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   └── public/
│   │   ├── services/
│   │   └── App.jsx
│   └── package.json
└── docker-compose.yml
```

## Pré-requisitos

- Node.js 26 (LTS)
- PostgreSQL local ou um banco PostgreSQL no Render
- (ou Docker + Docker Compose)

## Rodando com Docker (recomendado)

```bash
docker-compose up -d
```

Acesse:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/api/health

## Iniciando pela raiz do projeto

Para iniciar backend e frontend juntos no mesmo terminal:

```powershell
cd C:\Users\camila.aguiar\Documents\deskio_jtdtransportes
npm install
npm run install:all
npm run dev
```

Os comandos de instalação só precisam ser repetidos quando as dependências mudarem. Nas próximas vezes, execute `npm run dev` na raiz. Use `Ctrl+C` para encerrar os dois serviços. Antes de iniciar, preencha `DATABASE_URL` no arquivo `backend/.env`.

O frontend abre em http://localhost:3000. Também é possível iniciar separadamente com `npm run dev:backend` e `npm run dev:frontend` em terminais diferentes, a partir da raiz.

## Rodando manualmente

### Backend

```powershell
cd backend
# No PowerShell, crie o arquivo somente se ele ainda não existir:
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Edite o .env com suas credenciais do PostgreSQL antes de iniciar.
npm install
npm run dev
```

### Usando PostgreSQL no Render

1. No [painel do Render](https://dashboard.render.com/), crie um banco em **New > Postgres**, ou abra um banco PostgreSQL existente para este projeto.
2. Quando o banco estiver disponível, copie a **External Database URL** na página **Info**, na seção de conexões.
3. No arquivo `backend/.env`, adicione ou atualize:

   ```env
   DATABASE_URL="cole_a_External_Database_URL_do_Render_aqui"
   DB_SSL=true
   ```

4. Dentro de `backend`, execute `npm install` e `npm run dev`. Se o backend já estiver aberto, pare com `Ctrl+C` e inicie novamente depois de alterar o `.env`.
5. Verifique a API em http://localhost:3001/api/health.

`DATABASE_URL` é obrigatória e é a única variável usada para ler host, porta, banco, usuário e senha. Não é necessário instalar MySQL ou PostgreSQL no computador ao usar o banco do Render. Com `DB_SSL=true`, a conexão externa usa TLS com verificação do certificado. A aplicação também aceita `DATABASE_URL` configurada diretamente nas variáveis de ambiente do serviço.

O backend cria as tabelas dos modelos na inicialização e sincroniza a estrutura com `sync({ alter: true })`. Use um banco dedicado a este projeto; os dados de um banco MySQL anterior não são transferidos por essa configuração.

Se o backend também for hospedado no Render, na mesma região e conta do banco, configure `DATABASE_URL` no serviço com a **Internal Database URL** e `DB_SSL=false` para a conexão pela rede privada. No serviço do backend, use `backend` como diretório raiz, `npm install` como comando de build e `npm start` para iniciar. As variáveis devem ser cadastradas na seção **Environment** do serviço; o `.env` local não é enviado pelo Git. Para rodar no seu computador, use a URL externa com `DB_SSL=true`. Consulte a [documentação de conexão do Render](https://render.com/docs/postgresql-creating-connecting).

Para PostgreSQL local, configure uma URL como `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/helpdesk"` e `DB_SSL=false`. O Docker Compose já fornece a URL do banco local ao backend. O arquivo `.env` fica fora do Git. Se a URL não estiver preenchida, o backend encerra a inicialização com uma mensagem indicando a configuração ausente.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Credenciais padrão

Ao iniciar o backend pela primeira vez, um usuário admin é criado automaticamente:

- **E-mail:** admin@helpdesk.com
- **Senha:** admin123

> ⚠️ Altere a senha em produção!

## Stack

- **Frontend:** React 18, React Router v6, React Hook Form, Zod, Axios, Vite
- **Backend:** Node.js, Express, Sequelize ORM, JWT, Bcrypt
- **Banco:** PostgreSQL

## Rotas

### Área Pública
| Rota | Descrição |
|------|-----------|
| `/` | Abrir chamado |
| `/chamado/confirmacao/:protocolo` | Confirmação após abertura |
| `/chamado/:protocolo` | Detalhes do chamado |
| `/chamados` | Listagem pública |

### Painel Administrativo
| Rota | Descrição |
|------|-----------|
| `/admin/login` | Login |
| `/admin` | Dashboard |
| `/admin/chamados` | Listagem administrativa |
| `/admin/chamados/:id` | Detalhes + ações |
| `/admin/setores` | Gerenciar setores |

## Endpoints da API

### Públicos
- `POST /api/chamados` — Criar chamado
- `GET /api/chamados` — Listar chamados (paginado, filtro por status)
- `GET /api/chamados/:protocolo` — Buscar por protocolo
- `GET /api/setores` — Listar setores ativos

### Administrativos (requer JWT)
- `POST /api/admin/login`
- `GET /api/admin/dashboard`
- `GET /api/admin/chamados` — Lista com filtros
- `GET /api/admin/chamados/:id` — Detalhes completos
- `PATCH /api/admin/chamados/:id/status`
- `PATCH /api/admin/chamados/:id/tecnico`
- `POST /api/admin/chamados/:id/observacoes`
- `GET /api/admin/chamados/:id/historico`
- `GET /api/admin/setores`
- `POST /api/admin/setores` (admin only)
- `PATCH /api/admin/setores/:id` (admin only)
- `PATCH /api/admin/setores/:id/status` (admin only)
- `GET /api/admin/tecnicos`

## Formato do Protocolo

`TK + YYMMDD + 4 dígitos + letra aleatória`

Exemplo: `TK260428906E`

## Permissões

| Funcionalidade | Admin | Técnico |
|---------------|-------|---------|
| Ver chamados | ✅ | ✅ |
| Alterar status | ✅ | ✅ (atribuídos) |
| Atribuir técnico | ✅ | ❌ |
| Observações internas | ✅ | ✅ |
| Gerenciar setores | ✅ | ❌ |
