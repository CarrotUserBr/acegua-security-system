# Configuração do banco de dados da Acegua

O sistema pode continuar usando dados locais ou conectar-se a um projeto Supabase. O Supabase fornece PostgreSQL e autenticação hospedados; não é necessário instalar um servidor de banco na máquina.

## Versão do aplicativo

A versão exibida na barra lateral é definida em [`index.html`](./index.html). Regra de versionamento (definida em 19/12/2026): atualização grande ou funcionalidade nova sobe a **segunda** casa (ex.: 1.14.0 → 1.15.0); correção pequena/fix sobe só a **terceira** casa (ex.: 1.14.0 → 1.14.1). Mudança incompatível sobe a primeira casa. Ao subir a versão, atualize também os assets versionados (`?v=...`) em `index.html` e a lista/cache em [`service-worker.js`](./service-worker.js), para distribuir a interface atualizada sem misturar HTML novo com script antigo.

Nos novos cadastros, selecione explicitamente a empresa. Edições mantêm a empresa salva; operações vinculadas, como conversão de orçamento em OS, preservam a empresa do registro de origem.

## Estoque: base inicial

Aplique manualmente [`20261206110000_add_stock_foundation.sql`](./supabase/migrations/20261206110000_add_stock_foundation.sql) depois de `20261206100000_add_client_recovery_and_company.sql` e das migrations anteriores. O `schema.sql` sozinho não instala as tabelas e RPCs de estoque. Não execute a migration automaticamente em produção.

A base usa os produtos e materiais existentes do catálogo; os saldos começam em zero e as quantidades já registradas nas OS não são convertidas em saídas. A migration cria `stock_balances` e o histórico `stock_movements`, com leitura por RLS para `stock.view` e acesso à empresa. A RPC `record_stock_movement` exige também `stock.move`, valida quantidade, item e saldo, grava saldo e histórico na mesma transação e identifica repetição pela requisição. `list_stock_balances` inclui itens controlados ainda sem movimentos. Usuários não podem escrever diretamente nessas tabelas, e um item com histórico não pode ser excluído, transferido de empresa, mudar de tipo ou unidade, nem deixar de controlar estoque.

### Lista de compras manual

Após as migrations anteriores, aplique manualmente [`20261207210000_add_purchase_list.sql`](./supabase/migrations/20261207210000_add_purchase_list.sql) e depois [`20261207220000_receive_purchases_to_stock.sql`](./supabase/migrations/20261207220000_receive_purchases_to_stock.sql), primeiro em desenvolvimento e após backup. A lista permite solicitar materiais, produtos e ferramentas por empresa. Ao cadastrar uma compra, é possível vinculá-la a um item ativo do catálogo; nesse caso nome, tipo e unidade são preenchidos pelo catálogo e o recebimento já identifica o item. Compras antigas ou sem vínculo continuam permitindo selecionar o item ao receber; uma correspondência única de nome, empresa, tipo e unidade é sugerida automaticamente. Se necessário, cadastre o item no próprio fluxo com permissão `catalog.create`. Cada recebimento parcial exige o custo unitário em R$ e guarda esse valor no histórico da movimentação. Recebimentos parciais mantêm o saldo pendente; ao receber tudo, a compra é concluída. A entrada aparece no histórico de estoque e não gera contas a pagar.

Em seguida, aplique manualmente [`20261207230000_edit_remove_purchase_list.sql`](./supabase/migrations/20261207230000_edit_remove_purchase_list.sql) e [`20261208100000_link_purchase_items_and_unit_cost.sql`](./supabase/migrations/20261208100000_link_purchase_items_and_unit_cost.sql). Os botões **Editar** e **Excluir** alteram apenas a lista, sem modificar saldos ou movimentações. A exclusão oculta o item e preserva seu registro para manter os vínculos do histórico. Após algum recebimento, empresa, tipo e unidade ficam bloqueados e a quantidade solicitada não pode ser reduzida abaixo da já recebida. Compras vinculadas mantêm os dados do catálogo. Aumentar a quantidade reabre o saldo restante. Alterações concorrentes exigem atualizar a lista antes de tentar novamente.

No Cloud, a RPC `receive_purchase_item` exige `stock.view`, `stock.move` e acesso à empresa; registra compra e entrada na mesma transação e protege tentativas repetidas por identificador. No DEMO usa uma transação IndexedDB e no legacy-local grava compra e movimentos em conjunto usando journal e Web Locks. Em caso de falha sem confirmação, tente novamente com os mesmos dados ou confira o histórico antes de descartar a tentativa. Compras antigas já marcadas como compradas não geram entradas retroativas; podem ser reabertas explicitamente. Compras recebidas pelo novo fluxo não podem ser reabertas; ajustes de estoque são registrados separadamente.

Após as migrações anteriores, aplique [`20261213150000_update_catalog_cost_on_receipt.sql`](./supabase/migrations/20261213150000_update_catalog_cost_on_receipt.sql). Cada novo recebimento atualiza o custo do item para o valor unitário informado, inclusive em recebimentos parciais; não altera o preço de venda nem os custos dos recebimentos anteriores. É o último valor recebido, não uma média. Quem tem `stock.view` e `stock.move` pode atualizar o custo apenas por esse recebimento, sem ganhar permissão de edição direta do catálogo. Repetir a mesma tentativa não sobrescreve um custo mais recente; recebimentos anteriores à atualização não são aplicados retroativamente. No DEMO e no modo local, catálogo, compra e movimento também são gravados juntos.

Ferramentas usam o catálogo e o mesmo histórico de estoque, com aba própria e controle por quantidade, sem controle individual ou empréstimos. O modo local não oferece autenticação ou isolamento equivalente ao RLS; a cópia local inclui a lista, mas sua importação ao Cloud ainda não é suportada. Testes PostgreSQL simulados não substituem a validação em um projeto Supabase de desenvolvimento.

As permissões de estoque não são concedidas automaticamente aos cargos existentes; o Developer mantém acesso pelo mecanismo atual. A seção Estoque exige `stock.view`; entradas e saídas manuais exigem também `stock.move`. Cadastre produtos ou materiais com controle de estoque no catálogo antes de movimentá-los. No DEMO, selecione o perfil fictício Estoque DEMO para experimentar as movimentações nos itens fictícios, inicialmente com saldo zero. No modo local não há autenticação nem isolamento de segurança equivalente ao RLS. A cópia local inclui o histórico; importá-lo para o Cloud ainda não é suportado.

Se uma movimentação não receber confirmação, a tela permite repetir a mesma tentativa com o mesmo identificador. Ao descartar a tentativa ou recarregar a página, confira o histórico antes de registrar novamente: a operação anterior pode ter sido concluída.

## Integração do estoque com ordens de serviço

Depois da migration da base inicial, aplique manualmente [`20261206120000_integrate_stock_order_items.sql`](./supabase/migrations/20261206120000_integrate_stock_order_items.sql) e [`20261208090000_add_internal_service_order_materials.sql`](./supabase/migrations/20261208090000_add_internal_service_order_materials.sql). Elas adicionam o vínculo dos movimentos às ordens/itens e a RPC `change_order_item_with_stock`; o trigger aplica débito/devolução e altera a quantidade contabilizada na mesma transação PostgreSQL. A nova ação de OS **Registrar material usado** cria um item marcado como uso interno, não faturável, e baixa imediatamente a quantidade do estoque. Ela exige `orders.view`, `orders.edit`, `catalog.view`, `stock.view`, `stock.move` e acesso à empresa. Reduzir ou remover o item devolve somente a quantidade efetivamente baixada. O trigger bloqueia saldo negativo, registra o responsável e impede mudar a empresa de uma OS com histórico. Não há escrita direta permitida para contornar os RPCs existentes; as permissões já aplicadas a itens da OS continuam sendo usadas. As migrations não são executadas pela aplicação: revise, faça backup e aplique em ambiente de desenvolvimento antes de produção.

Apenas aumentos feitos após a integração geram novas saídas; quantidades anteriores permanecem sem baixa retroativa. Reduções e remoções devolvem somente a quantidade que foi efetivamente baixada. No DEMO, item e histórico são gravados na mesma transação IndexedDB; no legacy-local, a OS e os movimentos usam a gravação local com journal e Web Locks. Os testes PostgreSQL usam PGlite simulado, não comprovam execução em um projeto Supabase real. No ambiente local não há autenticação/RLS equivalente ao Cloud.

Contas a pagar estão integradas ao IndexedDB DEMO, ao armazenamento legacy-local e ao Supabase após a aplicação manual da migration de contas a pagar. Pagamentos são associados à carteira, tarifas são lançadas separadamente, e pagamentos/cancelamentos/estornos preservam os registros originais. O Cloud usa RPCs transacionais e políticas RLS; não aplique as migrations automaticamente nem em produção.

Recorrências semanais, mensais ou anuais criam a primeira conta e permitem gerar explicitamente novas ocorrências até uma data, sem pagar automaticamente. Pausar, retomar ou cancelar a série exige justificativa e preserva as contas já geradas. A geração é limitada a 500 por operação e 12.000 por série. Usuários com `finance.edit` podem editar a próxima ocorrência gerada ou todas as ocorrências futuras pendentes; pagamentos e lançamentos históricos não são reescritos. A edição é auditada e sincronizada nos três provedores.

Conciliação por carteira, fechamento mensal, relatórios com separação BRL/UYU e exportação CSV estão integrados aos provedores local, DEMO e Cloud. Conciliações e fechamentos guardam histórico e justificativas; diferenças de extrato não criam movimentações financeiras. No Cloud, a gravação e reabertura usam RPCs e triggers para bloquear alterações em competências fechadas. O teste PostgreSQL local é simulado e não substitui a validação em um projeto Supabase de desenvolvimento.

## Clientes e recuperação

Aplique manualmente [`20261206100000_add_client_recovery_and_company.sql`](./supabase/migrations/20261206100000_add_client_recovery_and_company.sql) após as migrations anteriores, incluindo `20261205100000_add_financial_reconciliation_and_closures.sql`. Ela adiciona situação, empresa e histórico de recuperação ao cadastro existente, restringe o acesso por empresa e cria a RPC transacional de importação. O `schema.sql` também precisa dessa migration para instalar a auditoria e a RPC; não a execute automaticamente em produção.

Por decisão do responsável, cadastros existentes sem empresa são atribuídos à Cenoura Tech Solutions. Vínculos históricos com ordens de outra empresa não são apagados, mas usuários sem acesso à Cenoura não poderão consultar esses cadastros. Antes de aplicar, faça backup e revise os impactos. Novos cadastros exigem empresa; a empresa de um cadastro existente não pode ser alterada. A importação aceita CSV UTF-8; salve planilhas Excel como CSV antes de importar.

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

## Horário opcional nas ordens de serviço

Em projetos existentes, aplique manualmente [`supabase/migrations/20261219210000_add_service_order_scheduled_time.sql`](./supabase/migrations/20261219210000_add_service_order_scheduled_time.sql) no **SQL Editor**, de preferência **antes de publicar esta versão do frontend**. A migration adiciona `service_orders.scheduled_time` (`time`, anulável) e inclui a coluna nas proteções que já exigem `orders.edit` para alterar os dados do atendimento; ela não altera políticas RLS nem permissões. Ordens existentes ficam com horário nulo e continuam válidas. Novas instalações recebem a coluna ao executar [`supabase/schema.sql`](./supabase/schema.sql).

O horário é opcional nos formulários de criar e editar OS. Quando preenchido, aparece junto à data na listagem de ordens, na agenda e nos próximos atendimentos, e a ordenação passa a ser por data e horário (ordens sem horário ficam depois das com horário no mesmo dia). Se o frontend for publicado antes da migration, o salvamento na nuvem tenta novamente sem a coluna e avisa que o horário não foi gravado; nesse caso, aplique a migration e salve a ordem novamente para registrar o horário. DEMO (IndexedDB) e legacy-local guardam o horário no próprio registro, sem migration.

## Previsão do tempo no dashboard e na agenda

A agenda e o dashboard consultam a mesma previsão da API Locationforecast do **MET Norway** para Aceguá (RS), sem chave de API e sem persistir dados meteorológicos no Supabase. O dashboard exibe o resumo diário dos próximos sete dias; a agenda também apresenta a previsão por horário, com as datas selecionáveis sincronizadas com o calendário. O cache local respeita o intervalo mínimo de três horas da fonte, acrescenta um pequeno atraso aleatório e só mantém uma previsão em cache por até 12 horas; quando a API falha, os dados em cache são identificados como desatualizados e as telas continuam funcionando. A exibição agrega e converte os dados meteorológicos; a atribuição e o link para CC BY 4.0 estão nos painéis.

Os destaques são indicativos de planejamento, não alertas oficiais: chuva/trovoadas, vento a partir de 40 km/h, temperatura máxima de 35 °C ou mínima de 5 °C. A probabilidade de chuva é exibida apenas quando vier no retorno da API; o MET Norway pode não fornecer esse campo para Aceguá, caso em que a interface mostra “—”. A resolução é horária no curto prazo e pode passar a intervalos de seis horas nos dias mais distantes. Atribuição da fonte e licença CC BY 4.0 aparecem no painel. Nenhuma migração é necessária.

## Vincular movimentações financeiras a clientes

Depois de aplicar a migração de clientes às ordens, execute [`supabase/migrations/20261201202900_add_financial_transactions_client_id.sql`](./supabase/migrations/20261201202900_add_financial_transactions_client_id.sql) no **SQL Editor** de projetos existentes, antes de publicar esta versão. Ela adiciona `financial_transactions.client_id` como chave estrangeira anulável para `clients.id`, preenche vínculos antigos somente pelo `service_order_id` correspondente e pela relação já existente `service_orders.client_id`, e mantém intactos os lançamentos e vínculos com ordens. Não há associação por nome. A exclusão de um cliente apenas limpa o vínculo financeiro (`ON DELETE SET NULL`), sem excluir movimentações. A seleção manual exige `clients.view`; as permissões e políticas RLS financeiras existentes permanecem inalteradas. Novas instalações recebem a estrutura ao executar [`supabase/schema.sql`](./supabase/schema.sql).

## Atualizar o Catálogo Inteligente

Em projetos Supabase existentes, execute [`supabase/migrations/20261202140000_add_smart_catalog_fields.sql`](./supabase/migrations/20261202140000_add_smart_catalog_fields.sql) no **SQL Editor** antes de publicar a versão atualizada. A migração é idempotente. Ela adiciona empresa, unidade de comercialização, custo, referência, situação ativa e indicação de controle de estoque; amplia os tipos para incluir materiais; e aplica isolamento por empresa no RLS. Os itens existentes, que não tinham empresa, recebem **Acegua Security** como contexto inicial, seguindo o padrão existente para registros antigos. Usuários com acesso às duas empresas podem reatribuir itens pela edição do catálogo.

O preço existente continua sendo o preço de venda; o custo é armazenado separadamente. Unidades personalizadas são aceitas como texto, sem migração ou alteração do código. A inativação usa `catalog.delete`; a edição e reativação usam `catalog.edit`. A listagem requer `catalog.view` e o cadastro requer `catalog.create`. Nenhuma permissão é concedida automaticamente. Esta etapa não movimenta estoque nem adiciona itens à composição das OS; orçamentos já salvos mantêm seus valores como cópias históricas.

Após as migrações de estoque, OS e compras, aplique [`supabase/migrations/20261213130000_archive_catalog_items.sql`](./supabase/migrations/20261213130000_archive_catalog_items.sql). O botão **Excluir** é exibido somente para Developer e oculta o item do catálogo, preservando o cadastro e seus vínculos históricos. O saldo deve ser zero; compras pendentes vinculadas e materiais ainda contabilizados em OS também impedem a exclusão, para evitar saldo ou recebimento inacessível. `catalog.delete` continua controlando apenas a inativação para os demais cargos. O estoque e seu histórico continuam disponíveis para consulta.

Depois, aplique [`supabase/migrations/20261213140000_add_minimum_stock.sql`](./supabase/migrations/20261213140000_add_minimum_stock.sql) antes de publicar o frontend. No catálogo, defina o estoque mínimo opcional de produtos, materiais e ferramentas que controlam estoque. Campo vazio desativa o alerta; zero alerta quando o saldo chega a zero. Na visão geral e no estoque, itens ativos alertam no mínimo ou abaixo e mostram aviso até 30% acima dele. Os avisos são visuais, sem notificações. A consulta respeita `stock.view` e o acesso às empresas; configurar o mínimo exige `catalog.create` ou `catalog.edit`.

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

O financeiro destaca os saldos pendentes por empresa e oferece acesso direto às contas a receber. Para usuários com `finance.view`, as OS concluídas exibem a situação calculada a partir da declaração e do saldo, separada do status operacional. Com as permissões financeiras necessárias, **Registrar pagamento** nos detalhes da OS com saldo pendente abre o mesmo fluxo da conta a receber; pagamentos parciais mantêm o saldo pendente e a quitação atualiza a etiqueta para recebido.

A área de conferência e os recebíveis só aparecem para quem tem `finance.view`; as ações de aprovação e pagamento também verificam `finance.create` e `finance.edit` no banco. Não foi criada uma permissão nova nem concedido acesso financeiro por cargo técnico. Os vínculos são copiados da OS por ID e nenhum cliente é identificado pelo nome.

## Carteiras e câmbio financeiro

Em projetos Supabase existentes, aplique manualmente [`supabase/migrations/20261203100000_add_financial_wallets_and_exchange_rates.sql`](./supabase/migrations/20261203100000_add_financial_wallets_and_exchange_rates.sql) antes de publicar a versão que usa carteiras e câmbio. A migração é incremental e não atribui carteira aos lançamentos antigos: eles continuam disponíveis e aparecem como **Sem carteira (registro antigo)**. Novos lançamentos diretos exigem carteira ativa; a carteira deve pertencer à mesma empresa e moeda. Carteiras com histórico são arquivadas, nunca removidas fisicamente.

A mesma migração associa recebimentos iniciais de OS e pagamentos de contas a receber a uma carteira BRL, usando RPCs atômicas que validam empresa e status da carteira. Ela também restringe a execução direta das RPCs antigas de recebimento para evitar lançamentos novos sem carteira. Aplicar a migração antes de publicar a nova versão é necessário para esses fluxos cloud.

As moedas habilitadas são BRL e UYU. A cotação é informada manualmente no sentido **1 BRL = X UYU**; cada atualização cria uma nova linha histórica, com vigência e responsável, sem alterar snapshots anteriores. Saldos de carteiras permanecem apresentados em sua moeda original; o total consolidado das carteiras também pode ser visualizado em BRL usando a cotação vigente, sem somar valores nominais entre moedas. Os cartões superiores mostram esse saldo por empresa separadamente do resultado do mês escolhido no filtro de movimentações. O resumo do período é convertido para BRL usando o snapshot de câmbio gravado no lançamento em UYU. A aplicação da migration não cria saldo inicial nem converte registros antigos.

Em novas instalações, a estrutura-base também está incluída em [`supabase/schema.sql`](./supabase/schema.sql), mas execute a migration `20261203100000` depois da migration de encerramento financeiro para instalar as RPCs com carteira. Não execute migrations automaticamente em produção; confira o ambiente e aplique a migration com autorização.

## Transferências entre carteiras

Em projetos Supabase existentes, aplique manualmente [`supabase/migrations/20261203110000_add_financial_transfers.sql`](./supabase/migrations/20261203110000_add_financial_transfers.sql), depois das migrations de encerramento financeiro e de carteiras (`20261202120000` e `20261203100000`) e antes de publicar a versão que usa transferências. A migration cria `financial_transfers`, snapshots cambiais, vínculos de estorno e o identificador da tarifa em `financial_transactions`; preserva os registros anteriores e não deve ser executada automaticamente nem em produção sem autorização.

Em seguida, aplique [`supabase/migrations/20261203120000_fix_transfer_fee_snapshots.sql`](./supabase/migrations/20261203120000_fix_transfer_fee_snapshots.sql). Ela corrige os snapshots de novas tarifas: tarifas em BRL não recebem cotação e tarifas em UYU usam a cotação histórica da operação ou a vigente na data. Se não existir cotação para uma tarifa em UYU, a transferência é recusada sem gravar movimentações parciais. A migration não modifica lançamentos anteriores nem altera políticas RLS.

As RPCs `create_financial_transfer` e `reverse_financial_transfer` realizam as operações no banco em uma única transação. As transferências exigem `finance.view`, `finance.create` e acesso à empresa; ajuste manual de cotação exige também `finance.edit` e justificativa; estorno exige `finance.view`, `finance.edit` e `finance.delete`. A tabela de transferências permite leitura somente por RLS para usuários autorizados, sem gravação direta. A RPC valida empresa, carteiras ativas, moeda, saldo, cotação e idempotência. O estorno preserva a transferência original e registra o movimento inverso; tarifas já cobradas permanecem como despesas financeiras.

Valores de origem e destino são mantidos em suas moedas. O saldo debita o principal da origem, credita o destino e registra a tarifa separadamente como despesa vinculada à transferência. O principal não entra no consolidado de receitas/despesas; tarifas entram nas despesas financeiras. DEMO usa IndexedDB sem chamadas ao Supabase.

No legacy-local, gravações agrupadas mantêm temporariamente um registro dos valores anteriores e restauram esses valores após uma interrupção, antes de carregar ou importar os dados. Web Locks serializa as operações entre abas atualizadas; uma aba com dados desatualizados deve ser recarregada antes de salvar. O navegador precisa oferecer Web Locks em contexto seguro; uma falha de recuperação impede o carregamento local em vez de usar dados parciais. Feche outras abas com versões antigas do aplicativo antes de usar este mecanismo. Ele não protege contra alteração direta ou exclusão dos dados do navegador.

Em novas instalações, execute `supabase/schema.sql` e depois as migrations na ordem indicada nesta seção e na seção de carteiras; o schema contém as tabelas e políticas-base, enquanto as migrations instalam as RPCs e proteções específicas.

O teste isolado [`tests/financial-transfer-postgres.test.cjs`](./tests/financial-transfer-postgres.test.cjs) usa `@electric-sql/pglite` disponível no ambiente Node.js ou no caminho indicado por `PGLITE_PATH`. Execute-o a partir da raiz com `node tests/financial-transfer-postgres.test.cjs`. Ele usa PostgreSQL em memória e simula autenticação; não substitui testes em um projeto Supabase de desenvolvimento.

## Contas a pagar e recorrências

Em projetos existentes, aplique manualmente a migration [`supabase/migrations/20261204100000_add_accounts_payable_cloud.sql`](./supabase/migrations/20261204100000_add_accounts_payable_cloud.sql) depois das migrations de encerramento financeiro (`20261202120000`), carteiras/câmbio (`20261203100000`), transferências (`20261203110000`) e snapshots das tarifas (`20261203120000`). A migration cria contas, pagamentos, recorrências e auditoria, protege as tabelas com RLS e oferece RPCs para cadastro/edição/cancelamento, pagamento/estorno, criação/geração, edição de ocorrências futuras e pausa/retomada/cancelamento de recorrências. Aplicar a migration é uma ação manual de administrador; não a execute automaticamente nem em produção sem autorização.

Pagamentos parciais mantêm o saldo pendente na moeda original da conta; a carteira debita o valor pago convertido, quando necessário, mais a tarifa separada. Cada pagamento armazena a cotação vigente como snapshot, inclusive quando a carteira e a conta têm moedas distintas ou são UYU. A repetição da mesma solicitação é idempotente e a reutilização do identificador com dados diferentes é rejeitada. O estorno é uma nova receita na carteira, ligado ao pagamento original; a tarifa já cobrada não é reembolsada. Usuários precisam de `finance.view` e `finance.create` para criar/pagar e de `finance.view` e `finance.edit` para editar/cancelar/estornar, além do acesso à empresa.

No legacy-local, contas, pagamentos e recorrências são persistidos junto às movimentações por meio do journal existente; a gravação agrupada não altera o formato das coleções financeiras antigas. O mecanismo de concorrência depende de Web Locks e contexto seguro do navegador. O DEMO continua em IndexedDB e não consulta o Supabase. Edições de recorrência alteram somente contas futuras pendentes que já foram geradas; elas não reescrevem ocorrências pagas nem mudam os dados-base usados para gerar novas ocorrências.

O teste [`tests/accounts-payable-postgres.test.cjs`](./tests/accounts-payable-postgres.test.cjs) exercita a sequência de migrations em PostgreSQL embutido, inclusive pagamentos parciais, tarifa separada, snapshots nos dois sentidos de câmbio, idempotência, insuficiência de saldo, estorno, recorrências e controles simulados de empresa/permissão. Execute com `node tests/accounts-payable-postgres.test.cjs` quando Node.js e `@electric-sql/pglite` estiverem disponíveis. Esse teste **não é um teste real do Supabase**: validação contra um projeto de desenvolvimento, com Auth, grants e RLS reais, permanece pendente.

## Conciliação, relatórios e fechamento mensal

Em projetos Supabase existentes, aplique manualmente [`supabase/migrations/20261205100000_add_financial_reconciliation_and_closures.sql`](./supabase/migrations/20261205100000_add_financial_reconciliation_and_closures.sql) depois das migrations `20261202120000`, `20261203100000`, `20261203110000`, `20261203120000` e `20261204100000`. Ela cria as tabelas `financial_reconciliations` e `financial_period_closures`, políticas RLS somente de leitura direta, RPCs `save_financial_reconciliation`, `reopen_financial_reconciliation`, `close_financial_period` e `reopen_financial_period`, além de triggers que bloqueiam gravações financeiras em competências fechadas. A aplicação é manual no SQL Editor; nunca aplique automaticamente nem em produção sem autorização.

A conciliação compara saldos do extrato com o razão da carteira e permite registrar diferenças com justificativa sem criar receitas/despesas artificiais. Transferências aparecem como débito/crédito da carteira, separadas do resultado operacional. O fechamento guarda snapshot por empresa, carteira, moeda, tarifas, transferências, pendências e cotações; reabrir exige `finance.delete` e motivo. A proteção retroativa inclui recebíveis e pagamentos, além de movimentações, contas a pagar, transferências, câmbio e alterações no saldo inicial das carteiras. O bloqueio local depende das chaves de armazenamento e dos Web Locks documentados acima; não protege contra alteração direta do armazenamento do navegador.

Os relatórios incluem receitas/despesas/resultados por moeda e categoria, saldos e equivalentes BRL, pendências, transferências/estornos e comparação entre períodos; CSV pode ser exportado pelo painel. Valores BRL e UYU permanecem discriminados e conversões históricas usam o snapshot disponível no lançamento. A exportação PDF não foi implementada, pois o projeto não possui gerador PDF.

O teste [`tests/financial-workflows.test.html`](./tests/financial-workflows.test.html) cobre cálculos de saldo, conciliação e conversão. [`tests/accounts-payable-postgres.test.cjs`](./tests/accounts-payable-postgres.test.cjs) também aplica a nova migration e testa RPCs, bloqueio e reabertura em PostgreSQL embutido com autenticação simulada. Ainda é necessário validar a migration, RPCs e políticas em um projeto Supabase de desenvolvimento real; os testes simulados não comprovam a integração com Auth/RLS reais. A importação inicial do arquivo local para Cloud também não importa contas a pagar, pagamentos ou recorrências.

## Exceção de conclusão de ordem

Para concluir uma ordem existente sem os relatos de chegada/execução ou sem fotos, pessoas autorizadas podem usar **Concluir com exceção** nos detalhes da ordem. A justificativa é obrigatória (mínimo de 10 caracteres). O banco grava uma trilha de auditoria com a ordem, empresa, responsável, data, justificativa e quais registros estavam ausentes; o histórico aparece nos detalhes da ordem para quem tem acesso a ela. O Row Level Security permite apenas a leitura do histórico e o trigger do banco impede que usuários sem a permissão usem ou forjem a exceção.

Em **Equipe → Cargos e permissões**, a permissão **Concluir ordens com exceção** pode ser liberada para um cargo (junto com **Concluir ordens**). Na edição de acesso de um usuário, alguém que já tenha essa permissão também pode concedê-la individualmente a uma pessoa cujo cargo permita concluir ordens. O Developer mantém acesso automático. A exceção não se aplica à criação de ordens já concluídas.

Os cargos têm um nível hierárquico numérico: níveis maiores aparecem primeiro e podem ser alterados ao editar o cargo. A hierarquia organiza os cargos, sem conceder permissões automaticamente. **Excluir usuários** e **Excluir cargos** são permissões separadas; ambas pedem confirmação. Usuários não podem excluir a própria conta nem contas Developer. Um cargo só pode ser excluído depois que seus usuários forem transferidos para outro cargo.

Para habilitar essas opções em um projeto já conectado, execute novamente o conteúdo completo de [`supabase/schema.sql`](./supabase/schema.sql) no **SQL Editor** e publique novamente a Edge Function `manage-team` para atualizar a gestão de usuários. O banco valida as concessões individuais e por cargo, além de registrar cada uso da exceção.

## Ativar usuários, cargos e permissões

A área **Equipe** usa uma função segura do Supabase para criar usuários com nome de usuário e senha temporária. A senha é trocada pelo usuário no primeiro acesso. O Supabase Auth ainda recebe um endereço interno terminado em `users.acegua.invalid`, derivado do nome de usuário; ele não é um email real e não recebe mensagens. A conta inicial do Developer continua podendo entrar com o email cadastrado no Supabase.

No menu da conta na barra lateral, usuários Cloud autenticados podem alterar a própria senha pelo Supabase Auth ou sair da conta. O menu também permite entrar no DEMO e sair dele, apagando os dados fictícios após confirmação; no modo local, não há conta ou senha.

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

O arquivo de cópia inclui dados de clientes, movimentações financeiras, declarações de encerramento, recebíveis, contas a pagar, pagamentos, recorrências e fotos; mantenha-o em local protegido e remova-o quando não precisar mais dele. A importação inicial para o Supabase ainda não migra declarações, recebíveis, contas a pagar, pagamentos ou recorrências; o aplicativo interrompe essa importação antes de gravar os demais registros para evitar perder trilhas ou contabilizar valores sem conferência.

Sem URL e chave configuradas, o sistema continua funcionando em `legacy-local`, com os dados existentes neste navegador e em `localStorage`. Com as duas configurações, o ambiente é `cloud`, usa o Supabase e exige login; uma configuração incompleta interrompe a inicialização em vez de usar o armazenamento local. O ambiente `demo` usa IndexedDB e dados fictícios, isolados dos demais ambientes e sem acesso ao Supabase.

## Segurança e armazenamento

As tabelas têm Row Level Security habilitado. Operações em ordens e movimentações financeiras exigem tanto a permissão do cargo quanto acesso à empresa correspondente; clientes e catálogo dependem das permissões do cargo e permanecem compartilhados. Perfis e cargos também têm políticas próprias. Mantenha o cadastro público desativado e compartilhe senhas temporárias com segurança. Como os novos usuários não fornecem um email real, a recuperação de senha por email não está disponível; use **Equipe → Redefinir senha**. A redefinição é restrita a usuários cujo cargo não tenha permissões acima das do solicitante, e o cargo protegido do sistema não pode ser redefinido por esse fluxo.

Miniaturas e fotos são comprimidas no navegador e guardadas nos registros do PostgreSQL. Esse formato é adequado para começar com uma equipe pequena; se o volume de fotos crescer, migre as imagens para um bucket privado do Supabase Storage.

## Assinatura do cliente e comprovante em PDF (v1.18.0)

Em projeto existente, aplique [`supabase/migrations/20261220030000_add_service_order_client_signature.sql`](./supabase/migrations/20261220030000_add_service_order_client_signature.sql) **antes** de publicar o front-end da v1.18.0. A migration adiciona `client_signature`, `client_signer_name` e `client_signed_at` em `service_orders`, cria o bucket privado `service-order-signatures` (limite de 1 MB, somente JPEG/PNG/WebP) e instala políticas de Storage por permissão e empresa. O `schema.sql` contém o mesmo estado para instalações novas e reaplicações.

A imagem da assinatura fica no caminho `<empresa>/<ordem>/signature/<arquivo>.jpg`; a OS guarda apenas a referência `storage:<caminho>`, o nome de quem assinou e a data/hora. Leitura exige `orders.view` e acesso à empresa. Coletar a primeira assinatura exige `orders.edit` ou `orders.complete`; substituir ou remover uma assinatura existente exige `orders.edit`. O banco recusa assinatura já na criação da OS e referências fora da empresa/OS correspondente. A assinatura é opcional e não bloqueia a conclusão. No DEMO, a imagem fica somente no IndexedDB local.

O comprovante em PDF é gerado no navegador, sem biblioteca externa, e pode ser baixado ou compartilhado pelo detalhe da OS. Ele usa a identidade da empresa da OS e inclui até quatro fotos (duas de chegada e duas de saída). Por coerência com as permissões, valores unitários, desconto, total e situação de pagamento só entram no PDF de quem tem `finance.view`; sem essa permissão, o comprovante é operacional e omite valores. Custos e margens nunca entram no comprovante do cliente.
