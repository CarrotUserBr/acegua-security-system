# Configuração do banco de dados da Acegua

O sistema pode continuar usando dados locais ou conectar-se a um projeto Supabase. O Supabase fornece PostgreSQL e autenticação hospedados; não é necessário instalar um servidor de banco na máquina.

## Criar o projeto

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No **SQL Editor**, execute o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql).
3. Em **Authentication → Providers → Email**, desative o cadastro público de usuários. O acesso às tabelas é compartilhado por todos os usuários autenticados deste projeto.
4. Em **Authentication → Users**, crie o primeiro usuário da Acegua e convide somente membros autorizados da equipe.
5. Em **Project Settings → API**, copie a **Project URL** e a **publishable key** (ou a chave pública `anon` legada).

## Conectar o aplicativo

Abra [`assets/scripts/supabase-config.js`](./assets/scripts/supabase-config.js) e preencha os dois valores:

```js
window.ACEGUA_SUPABASE_CONFIG = {
  projectUrl: "https://SEU-PROJETO.supabase.co",
  publishableKey: "SUA_CHAVE_PUBLICA",
};
```

Use somente a publishable key/anon key. **Nunca** coloque a `service_role` key, senha do banco ou outras chaves secretas no frontend.

Abra o aplicativo por um servidor web (por exemplo, extensão Live Server no VS Code) ou publique os arquivos em uma hospedagem HTTPS estática. Não use `file://` para testar a conexão com a nuvem. Depois, entre com o usuário criado no Supabase.

## Dados existentes no navegador

Antes de trocar do endereço `file://` para uma hospedagem, use **Baixar cópia** no sistema local. Como o navegador separa os dados por endereço, o site hospedado não consegue ler diretamente o armazenamento da página aberta como arquivo.

Com o banco vazio, **Importar dados** aceita o arquivo JSON baixado e envia ordens, clientes e catálogo para a equipe. Se a página estiver no mesmo endereço que contém os dados locais, o sistema também pode importá-los diretamente.

O arquivo de cópia inclui dados de clientes e fotos; mantenha-o em local protegido e remova-o quando não precisar mais dele.

Sem URL e chave configuradas, o sistema continua funcionando em modo local, com os dados neste navegador. O acesso em nuvem usa o banco e exige login.

## Segurança e armazenamento

As tabelas têm Row Level Security habilitado e só aceitam operações de usuários autenticados. Como os registros são compartilhados entre os usuários do projeto, mantenha o cadastro público desativado e convide apenas a equipe da Acegua.

Miniaturas e fotos são comprimidas no navegador e guardadas nos registros do PostgreSQL. Esse formato é adequado para começar com uma equipe pequena; se o volume de fotos crescer, migre as imagens para um bucket privado do Supabase Storage.
