# Configuração do banco de dados da Acegua

O sistema pode continuar usando dados locais ou conectar-se a um projeto Supabase. O Supabase fornece PostgreSQL e autenticação hospedados; não é necessário instalar um servidor de banco na máquina.

## Criar o projeto

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No **SQL Editor**, execute o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql).
3. Execute também as migrações indicadas nesta documentação, inclusive a migração de encerramento financeiro, para habilitar todos os fluxos atuais.
4. Em **Authentication → Providers → Email**, desative o cadastro público de usuários.
5. Em **Authentication → Users**, crie a conta que será o primeiro Developer do sistema.
6. No **SQL Editor**, associe essa conta ao cargo protegido **Developer**. Troque `ADMIN_EMAIL` pelo e-mail exato dessa conta:

   ```sql
   insert into public.user_profiles (user_id, full_name, email, role_id)
   select
     id,
     coalesce(nullif(raw_user_meta_data->>'full_name', ''), split_part(email, '@', 1)),
     email,
     '00000000-0000-4000-8000-000000000001'::uuid
   from auth.users
   where lower(email) = lower('ADMIN_EMAIL')
   on conflict (user_id) do update
   set role_id = excluded.role_id;
   ```

7. Em **Project Settings → API**, copie a **Project URL** e a **publishable key** (ou a chave pública `anon` legada).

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

Na inicialização, o aplicativo verifica primeiro a sessão existente e só abre as áreas protegidas depois de carregar e validar o perfil, as permissões e as empresas autorizadas. Sem uma sessão válida, apresenta o login; se a conexão ou o carregamento falhar, mostra uma opção para tentar novamente. Essa mudança não exige alteração no banco nem migration.

## Instalar no celular

O sistema pode ser instalado como um PWA (aplicativo web progressivo), com ícone na tela inicial e abertura em janela própria. Ele não é um APK/IPA e não exige publicação em loja. A instalação e o service worker exigem HTTPS; `localhost` também funciona para testes.

- **Android:** abra o endereço no Chrome, toque no menu e escolha **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone/iPad:** abra o endereço no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

O manifesto, os ícones e o service worker já fazem parte do projeto. O cache mantém apenas os arquivos estáticos da interface; autenticação, dados e arquivos do Supabase não ficam disponíveis sem internet.

## Atualizar um projeto existente para orçamentos

Antes de salvar orçamentos na nuvem, execute este bloco no **SQL Editor** do Supabase. Ele adiciona os campos de itens, desconto, validade e observações à tabela de ordens:

```sql
alter table public.service_orders
  add column if not exists quote_items jsonb not null default '[]'::jsonb check (jsonb_typeof(quote_items) = 'array'),
  add column if not exists quote_discount numeric(12, 2) not null default 0 check (quote_discount >= 0),
  add column if not exists quote_validity_days integer not null default 15 check (quote_validity_days between 1 and 365),
  add column if not exists quote_notes text not null default '';
```

Essa atualização pode ser aplicada mais de uma vez. Sem ela, o salvamento de orçamentos no banco será rejeitado.

## Vincular clientes a ordens e orçamentos

Em um projeto Supabase já existente, execute [`supabase/migrations/20261201200600_add_service_orders_client_id.sql`](./supabase/migrations/20261201200600_add_service_orders_client_id.sql) no **SQL Editor** antes de publicar a versão atualizada do aplicativo. A migração idempotente adiciona `service_orders.client_id` como chave estrangeira anulável para `clients.id`, cria um índice e associa registros antigos somente quando o nome do cliente corresponde exatamente a um único cadastro. Nomes sem correspondência ou repetidos permanecem sem vínculo; o texto original é preservado. O banco também exige `clients.view` para criar ou alterar um vínculo, preservando vínculos existentes nas demais edições permitidas. Novas instalações recebem essas regras ao executar [`supabase/schema.sql`](./supabase/schema.sql).

## Converter orçamentos aprovados em ordens de serviço

Execute [`supabase/migrations/20261202130000_link_approved_quotes_to_service_orders.sql`](./supabase/migrations/20261202130000_link_approved_quotes_to_service_orders.sql) no **SQL Editor** antes de publicar esta versão em um projeto existente. A migração adiciona o vínculo único `service_orders.source_quote_id`, o endereço de atendimento e o técnico responsável. Novas instalações recebem a mesma estrutura e as mesmas proteções ao executar [`supabase/schema.sql`](./supabase/schema.sql).

O sistema ainda não tem um status separado chamado “aprovado”: a conversão identifica como orçamento aprovado o registro de orçamento com itens cujo status existente foi alterado para **Agendada**. Na área Orçamentos, a ação **Gerar ordem de serviço** cria um novo registro e mantém o orçamento original como histórico somente leitura. Cliente e endereço são obtidos pelo `client_id`, sem procura por nome; para converter um orçamento com cliente vinculado, o usuário também precisa de `clients.view`. O agendamento pode ser ajustado e o técnico responsável pode ser preenchido em texto livre. Itens, quantidades, valores, desconto, condições, observações, cliente e empresa são preservados.

A conversão requer `orders.view` e `orders.create`, além do acesso à empresa. Uma restrição única no banco impede conversões duplicadas; a OS convertida e o orçamento de origem não podem ser excluídos, preservando a relação histórica. Converter não cria lançamentos financeiros.

## Previsão do tempo no dashboard e na agenda

A agenda e o dashboard consultam a mesma previsão da API Locationforecast do **MET Norway** para Aceguá (RS), sem chave de API e sem persistir dados meteorológicos no Supabase. O dashboard exibe o resumo diário dos próximos sete dias; a agenda também apresenta a previsão por horário, com as datas selecionáveis sincronizadas com o calendário. O cache local respeita o intervalo mínimo de três horas da fonte, acrescenta um pequeno atraso aleatório e só mantém uma previsão em cache por até 12 horas; quando a API falha, os dados em cache são identificados como desatualizados e as telas continuam funcionando. A exibição agrega e converte os dados meteorológicos; a atribuição e o link para CC BY 4.0 estão nos painéis.

Os destaques são indicativos de planejamento, não alertas oficiais: chuva/trovoadas, vento a partir de 40 km/h, temperatura máxima de 35 °C ou mínima de 5 °C. A probabilidade de chuva é exibida apenas quando vier no retorno da API; o MET Norway pode não fornecer esse campo para Aceguá, caso em que a interface mostra “—”. A resolução é horária no curto prazo e pode passar a intervalos de seis horas nos dias mais distantes. Atribuição da fonte e licença CC BY 4.0 aparecem no painel. Nenhuma migração é necessária.

## Vincular movimentações financeiras a clientes

Depois de aplicar a migração de clientes às ordens, execute [`supabase/migrations/20261201202900_add_financial_transactions_client_id.sql`](./supabase/migrations/20261201202900_add_financial_transactions_client_id.sql) no **SQL Editor** de projetos existentes, antes de publicar esta versão. Ela adiciona `financial_transactions.client_id` como chave estrangeira anulável para `clients.id`, preenche vínculos antigos somente pelo `service_order_id` correspondente e pela relação já existente `service_orders.client_id`, e mantém intactos os lançamentos e vínculos com ordens. Não há associação por nome. A exclusão de um cliente apenas limpa o vínculo financeiro (`ON DELETE SET NULL`), sem excluir movimentações. A seleção manual exige `clients.view`; as permissões e políticas RLS financeiras existentes permanecem inalteradas. Novas instalações recebem a estrutura ao executar [`supabase/schema.sql`](./supabase/schema.sql).

## Atualizar o Catálogo Inteligente

Em projetos Supabase existentes, execute [`supabase/migrations/20261202140000_add_smart_catalog_fields.sql`](./supabase/migrations/20261202140000_add_smart_catalog_fields.sql) no **SQL Editor** antes de publicar a versão atualizada. A migração é idempotente. Ela adiciona empresa, unidade de comercialização, custo, referência, situação ativa e indicação de controle de estoque; amplia os tipos para incluir materiais; e aplica isolamento por empresa no RLS. Os itens existentes, que não tinham empresa, recebem **Acegua Security** como contexto inicial, seguindo o padrão existente para registros antigos. Usuários com acesso às duas empresas podem reatribuir itens pela edição do catálogo.

O preço existente continua sendo o preço de venda; o custo é armazenado separadamente. Unidades personalizadas são aceitas como texto, sem migração ou alteração do código. A inativação usa `catalog.delete`; a edição e reativação usam `catalog.edit`. A listagem requer `catalog.view` e o cadastro requer `catalog.create`. Nenhuma permissão é concedida automaticamente. Esta etapa não movimenta estoque nem adiciona itens à composição das OS; orçamentos já salvos mantêm seus valores como cópias históricas.

Para permitir exclusão definitiva somente pelo cargo protegido **Developer**, execute [`supabase/migrations/20261202190000_allow_catalog_item_deletion_for_developer.sql`](./supabase/migrations/20261202190000_allow_catalog_item_deletion_for_developer.sql) em projetos existentes. O botão **Excluir** também só é exibido para Developer. `catalog.delete` continua controlando apenas a inativação para os demais cargos. Ao excluir, o vínculo de catálogo nas OS pode ser removido, mas os snapshots históricos de nome, quantidade e valores são mantidos. A política RLS e o gatilho do banco também recusam a exclusão por outros cargos.

### Preparar um recadastro completo do catálogo

Se for necessário começar o catálogo novamente, execute [`supabase/deactivate_catalog_for_reset.sql`](./supabase/deactivate_catalog_for_reset.sql) **uma única vez** no SQL Editor como proprietário do projeto. Ele inativa todos os itens ativos das duas empresas, sem apagar linhas, IDs ou vínculos históricos com OS e orçamentos. O script desativa temporariamente, dentro da transação, somente o gatilho de permissão de edição do catálogo e o restaura antes do commit. Execute-o antes de cadastrar os novos itens; não o execute novamente depois do recadastro, pois isso também inativaria os novos itens. O script afeta somente o banco Supabase, não os dados de modo local no `localStorage`.

## Compor e acompanhar itens nas ordens de serviço

Em projetos existentes, aplique [`supabase/migrations/20261202150000_add_service_order_items.sql`](./supabase/migrations/20261202150000_add_service_order_items.sql) depois das migrações de conversão de orçamento e do Catálogo Inteligente (`20261202130000` e `20261202140000`). A migração é idempotente, cria as tabelas de composição e valores históricos, protege os dados com RLS e funções RPC, e materializa os itens de orçamentos em OS já convertidas quando ainda não existem. Em novas instalações, execute [`supabase/schema.sql`](./supabase/schema.sql).

Se o login falhar com `permission denied for table catalog_items`, aplique [`supabase/migrations/20261202160000_fix_catalog_items_rpc_owner.sql`](./supabase/migrations/20261202160000_fix_catalog_items_rpc_owner.sql) no SQL Editor. Ela alinha o proprietário da RPC protegida ao proprietário da tabela; não libera leitura direta da tabela para usuários autenticados nem expõe custos.

Para permitir editar ou salvar itens do catálogo em projetos existentes, aplique também [`supabase/migrations/20261202170000_allow_catalog_item_updates.sql`](./supabase/migrations/20261202170000_allow_catalog_item_updates.sql). Ela libera leitura somente das colunas `id` e `company`, necessárias para localizar e validar o item durante a atualização; `cost_price` continua sem leitura direta. Aplique-a depois da migração 1600.

Em **Detalhes da OS**, usuários com `orders.edit` podem adicionar itens ativos do catálogo da mesma empresa e registrar andamento, quantidade executada/utilizada e observações. A consulta exige `orders.view`; a seleção de catálogo também exige `catalog.view`. Os estados de cada item são independentes da conclusão operacional da OS. Se houver itens pendentes ou em andamento, o sistema pede confirmação antes de iniciar o encerramento. Itens concluídos não encerram a OS.

Para permitir remover itens da composição em projetos Supabase existentes, aplique [`supabase/migrations/20261202200000_allow_service_order_item_deletion.sql`](./supabase/migrations/20261202200000_allow_service_order_item_deletion.sql), depois da migração 1500. Em **Detalhes da OS**, a ação exige `orders.edit` e `orders.view`, pede confirmação e remove somente o item daquela OS; não altera o catálogo nem o orçamento original. OS concluídas e registros de orçamento não permitem essa remoção.

Nome, descrição, tipo, unidade, quantidades e preços são copiados para preservar o histórico. A alteração ou inativação posterior do catálogo não reescreve essas cópias; itens legados sem ID continuam sem vínculo, sem associação por nome. Novas conversões copiam o custo atual do catálogo; OS convertidas antes desta etapa ficam com custo não informado, pois não havia um snapshot confiável. Custos e totais só são retornados/exibidos a usuários com `finance.view`; a composição não movimenta estoque nem gera lançamentos financeiros. Uma importação de composição no Supabase exige também `orders.edit`; quando o arquivo não contém custo ou quem importa não tem `finance.view`, o custo importado fica sem informação, não é inferido pelo nome nem exposto.

## Ativar o fluxo de caixa

Em um projeto Supabase já conectado, execute novamente o conteúdo completo de [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor**. O script atualiza as permissões e políticas, cria a tabela de movimentações financeiras, acrescenta a empresa responsável às ordens e aos lançamentos, adiciona as empresas autorizadas ao perfil dos usuários, renomeia o cargo protegido para **Developer** e restaura nele todas as permissões do sistema. A atualização é idempotente e preserva os registros existentes; usuários atuais recebem acesso às duas empresas como valor inicial.

As ordens e os orçamentos passam a indicar **Cenoura Tech Solutions** ou **Acegua Security**. Registros existentes recebem Acegua como valor inicial para evitar classificar automaticamente pelo nome do serviço; revise as ordens antigas e troque a empresa quando necessário. Movimentações vinculadas a uma ordem herdam a empresa dela, e continuam sincronizadas se a empresa da ordem mudar; lançamentos sem vínculo permitem escolher a empresa manualmente. Os resumos mensais mostram cada caixa separadamente, sem somá-los.

Na área **Equipe → Usuários**, atribua a cada usuário acesso à Cenoura, à Acegua ou às duas. Ordens, orçamentos e movimentações ficam restritos no aplicativo **e no Row Level Security** às empresas selecionadas, além das permissões do cargo. Clientes e catálogo continuam compartilhados. O cargo protegido **Developer** vê as duas empresas independentemente da atribuição e mantém todas as permissões.

O Financeiro registra receitas somente quando o pagamento for recebido e despesas lançadas pela equipe. Criar um orçamento não gera receita automaticamente. Ao concluir uma OS, o sistema solicita a situação financeira; declarações aguardando conferência não entram no caixa.

## Encerramento financeiro das ordens de serviço

Em projetos Supabase novos ou existentes, execute [`supabase/migrations/20261202120000_add_service_order_financial_closure.sql`](./supabase/migrations/20261202120000_add_service_order_financial_closure.sql) no **SQL Editor** antes de publicar a versão atualizada. A migração é idempotente. Ela cria a trilha de declarações financeiras, a conferência, contas a receber e registros de pagamentos futuros; não altera nem reclassifica lançamentos anteriores. No modo local, esses dados ficam em `localStorage`.

Ao concluir uma OS, o responsável informa valor total, valor recebido, data e forma de pagamento quando aplicável, saldo, previsão de quitação, condições e observações. A conclusão operacional não depende da aprovação financeira; se houver falha no registro da declaração, é possível usar **Informar financeiro** nos detalhes da OS concluída.

O lançamento direto ou a aprovação/rejeição exige as permissões efetivas `finance.view`, `finance.create` e `finance.edit`, além do acesso à empresa. Quem tem `orders.complete`, mas não todas essas permissões financeiras, pode declarar a situação; ela fica pendente e não contabiliza recebimento. A aprovação permite confirmar ou ajustar os valores declarados. Após aprovada, somente o valor confirmado entra em `financial_transactions`; o saldo gera uma conta a receber. Rejeições guardam a declaração original, o motivo e a autoria da conferência.

Pagamentos futuros são registrados na conta a receber, sem reabrir a OS. Cada pagamento autorizado cria uma receita realizada vinculada à OS/cliente e atualiza o saldo, com prevenção de repetição e auditoria de responsável, data, valor e forma. A remoção de cliente mantém os registros financeiros e apenas limpa o vínculo anulável.

A área de conferência e os recebíveis só aparecem para quem tem `finance.view`; as ações de aprovação e pagamento também verificam `finance.create` e `finance.edit` no banco. Não foi criada uma permissão nova nem concedido acesso financeiro por cargo técnico. Os vínculos são copiados da OS por ID e nenhum cliente é identificado pelo nome.

## Exceção de conclusão de ordem

Para concluir uma ordem existente sem os relatos de chegada/execução ou sem fotos, pessoas autorizadas podem usar **Concluir com exceção** nos detalhes da ordem. A justificativa é obrigatória (mínimo de 10 caracteres). O banco grava uma trilha de auditoria com a ordem, empresa, responsável, data, justificativa e quais registros estavam ausentes; o histórico aparece nos detalhes da ordem para quem tem acesso a ela. O Row Level Security permite apenas a leitura do histórico e o trigger do banco impede que usuários sem a permissão usem ou forjem a exceção.

Em **Equipe → Cargos e permissões**, a permissão **Concluir ordens com exceção** pode ser liberada para um cargo (junto com **Concluir ordens**). Na edição de acesso de um usuário, alguém que já tenha essa permissão também pode concedê-la individualmente a uma pessoa cujo cargo permita concluir ordens. O Developer mantém acesso automático. A exceção não se aplica à criação de ordens já concluídas.

Os cargos têm um nível hierárquico numérico: níveis maiores aparecem primeiro e podem ser alterados ao editar o cargo. A hierarquia organiza os cargos, sem conceder permissões automaticamente. **Excluir usuários** e **Excluir cargos** são permissões separadas; ambas pedem confirmação. Usuários não podem excluir a própria conta nem contas Developer. Um cargo só pode ser excluído depois que seus usuários forem transferidos para outro cargo.

Para habilitar essas opções em um projeto já conectado, execute novamente o conteúdo completo de [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor** e publique novamente a Edge Function `manage-team` para atualizar a gestão de usuários. O banco valida as concessões individuais e por cargo, além de registrar cada uso da exceção.

## Ativar usuários, cargos e permissões

A área **Equipe** usa uma função segura do Supabase para criar usuários com nome de usuário e senha temporária. A senha é trocada pelo usuário no primeiro acesso. O Supabase Auth ainda recebe um endereço interno terminado em `users.acegua.invalid`, derivado do nome de usuário; ele não é um email real e não recebe mensagens. A conta inicial do Developer continua podendo entrar com o email cadastrado no Supabase.

1. Instale e autentique o [Supabase CLI](https://supabase.com/docs/guides/cli) no seu computador.
2. Na pasta do projeto, associe a CLI ao projeto Supabase e publique ou atualize a função:

   ```bash
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   supabase functions deploy manage-team
   ```

3. Confirme em **Edge Functions → Secrets** que a função tem `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_ANON_KEY` (ou `SUPABASE_PUBLISHABLE_KEY`). O Supabase disponibiliza as variáveis do projeto; se a chave `service_role` não estiver disponível, adicione-a como segredo nessa área. Nunca salve esse valor no repositório.
4. Entre no sistema com a conta associada ao cargo **Developer**. Em **Equipe → Cargos e permissões**, crie cargos e marque permissões individuais para cada ação; em **Equipe → Usuários**, crie pessoas e atribua cargo e empresas. Os usuários entram com o nome de usuário e senha temporária; pessoas com permissão para gerenciar usuários podem redefinir a senha na lista da equipe, e a pessoa deverá trocá-la no acesso seguinte.

As permissões também são aplicadas pelo Row Level Security no banco, não apenas escondidas na interface. O cargo protegido **Developer** mantém todas as permissões do sistema; o cargo e as contas Developer ficam ocultos para os demais usuários, inclusive em consultas diretas ao banco. Os outros usuários — incluindo quem tem o cargo **Sócio** — só podem conceder permissões que eles próprios possuem e não podem editar o cargo atualmente atribuído a si mesmos nem alterar a própria atribuição.

Para aplicar essas regras em um projeto Supabase já conectado, execute novamente o conteúdo completo de [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor**.

## Dados existentes no navegador

Antes de trocar do endereço `file://` para uma hospedagem, use **Baixar cópia** no sistema local. Como o navegador separa os dados por endereço, o site hospedado não consegue ler diretamente o armazenamento da página aberta como arquivo.

Com o banco vazio, **Importar dados** aceita o arquivo JSON baixado e envia ordens, clientes, catálogo e movimentações financeiras para a equipe. Se a página estiver no mesmo endereço que contém os dados locais, o sistema também pode importá-los diretamente.

O arquivo de cópia inclui dados de clientes, movimentações financeiras, declarações de encerramento, recebíveis, pagamentos e fotos; mantenha-o em local protegido e remova-o quando não precisar mais dele. A importação inicial para o Supabase ainda não migra declarações, recebíveis ou pagamentos de saldo; o aplicativo interrompe essa importação antes de gravar os demais registros para evitar perder a trilha ou contabilizar valores sem conferência.

Sem URL e chave configuradas, o sistema continua funcionando em `legacy-local`, com os dados existentes neste navegador e em `localStorage`. Com as duas configurações, o ambiente é `cloud`, usa o Supabase e exige login; uma configuração incompleta interrompe a inicialização em vez de usar o armazenamento local. A camada de provedores desta etapa centraliza as operações de coleções e ordens já encapsuladas, sem copiar dados entre ambientes. O identificador `demo` ainda não tem provedor disponível, interface de alternância ou armazenamento IndexedDB.

## Segurança e armazenamento

As tabelas têm Row Level Security habilitado. Operações em ordens e movimentações financeiras exigem tanto a permissão do cargo quanto acesso à empresa correspondente; clientes e catálogo dependem das permissões do cargo e permanecem compartilhados. Perfis e cargos também têm políticas próprias. Mantenha o cadastro público desativado e compartilhe senhas temporárias com segurança. Como os novos usuários não fornecem um email real, a recuperação de senha por email não está disponível; use **Equipe → Redefinir senha**. A redefinição é restrita a usuários cujo cargo não tenha permissões acima das do solicitante, e o cargo protegido do sistema não pode ser redefinido por esse fluxo.

Miniaturas e fotos são comprimidas no navegador e guardadas nos registros do PostgreSQL. Esse formato é adequado para começar com uma equipe pequena; se o volume de fotos crescer, migre as imagens para um bucket privado do Supabase Storage.
