const STORAGE_KEY = "acegua-service-orders-v1";
const CLIENT_STORAGE_KEY = "acegua-clients-v1";
const CATALOG_STORAGE_KEY = "acegua-catalog-v1";
const FINANCE_STORAGE_KEY = "acegua-financial-transactions-v1";
const FINANCIAL_DECLARATIONS_STORAGE_KEY = "acegua-financial-declarations-v1";
const RECEIVABLES_STORAGE_KEY = "acegua-accounts-receivable-v1";
const RECEIVABLE_PAYMENTS_STORAGE_KEY = "acegua-receivable-payments-v1";
const WEATHER_CACHE_KEY = "acegua-weather-forecast-v1";
const WEATHER_REQUEST_STATE_KEY = "acegua-weather-request-state-v1";
const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const WEATHER_CACHE_JITTER_MS = 10 * 60 * 1000;
const WEATHER_STALE_LIMIT_MS = 12 * 60 * 60 * 1000;
const WEATHER_TIME_ZONE = "America/Sao_Paulo";
const WEATHER_API_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-31.8653&lon=-54.1672";
const COMPANY_CENOURA_TECH = "cenoura_tech_solutions";
const COMPANY_ACEGUA_SECURITY = "acegua_security";
const DEVELOPER_ROLE_ID = "00000000-0000-4000-8000-000000000001";
const THEME_STORAGE_KEY = "acegua-theme";
const TEAM_AUTH_DOMAIN = "users.acegua.invalid";
const companyLabels = {
  [COMPANY_CENOURA_TECH]: "Cenoura Tech Solutions",
  [COMPANY_ACEGUA_SECURITY]: "Acegua Security",
};
const ALL_COMPANIES = Object.keys(companyLabels);

const permissionGroups = [
  { title: "Visão geral", permissions: [["dashboard.view", "Acessar a visão geral"]] },
  { title: "Ordens de serviço", permissions: [
    ["orders.view", "Visualizar ordens"],
    ["orders.create", "Criar ordens"],
    ["orders.edit", "Editar dados e atendimento"],
    ["orders.complete", "Concluir ordens"],
    ["orders.complete_with_exception", "Concluir ordens com exceção (justificativa obrigatória)"],
    ["orders.delete", "Excluir ordens"],
  ] },
  { title: "Clientes", permissions: [
    ["clients.view", "Visualizar clientes"],
    ["clients.create", "Cadastrar clientes"],
    ["clients.edit", "Editar clientes"],
    ["clients.delete", "Excluir clientes"],
  ] },
  { title: "Catálogo", permissions: [
    ["catalog.view", "Visualizar o catálogo"],
    ["catalog.create", "Cadastrar itens"],
    ["catalog.edit", "Editar itens"],
    ["catalog.delete", "Inativar itens"],
  ] },
  { title: "Financeiro", permissions: [
    ["finance.view", "Visualizar movimentações financeiras"],
    ["finance.create", "Registrar receitas e despesas"],
    ["finance.edit", "Editar movimentações financeiras"],
    ["finance.delete", "Excluir movimentações financeiras"],
  ] },
  { title: "Equipe", permissions: [
    ["team.view", "Acessar a área da equipe"],
    ["users.manage", "Criar usuários e atribuir cargos"],
    ["users.delete", "Excluir usuários"],
    ["roles.manage", "Criar cargos e definir permissões"],
    ["roles.delete", "Excluir cargos"],
  ] },
];

const daysFromToday = (offset) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
};

const demoOrders = [
  { id: "AS-1048", client: "Carlos Mendes", service: "Instalação de câmeras", date: daysFromToday(0), value: 1480, status: "andamento" },
  { id: "AS-1047", client: "Ana Ribeiro", service: "Manutenção de alarme", date: daysFromToday(1), value: 420, status: "agendada" },
  { id: "AS-1046", client: "Marina Costa", service: "Controle de acesso", date: daysFromToday(2), value: 2350, status: "orcamento" },
  { id: "AS-1045", client: "Comercial Horizonte", service: "Instalação de interfone", date: daysFromToday(-2), value: 890, status: "concluida" },
  { id: "AS-1044", client: "Renato Alves", service: "Manutenção de CFTV", date: daysFromToday(3), value: 650, status: "agendada" },
];

const demoClients = [
  { id: "CL-1001", name: "Carlos Mendes", kind: "pf", phone: "", email: "", address: "" },
  { id: "CL-1002", name: "Ana Ribeiro", kind: "pf", phone: "", email: "", address: "" },
  { id: "CL-1003", name: "Marina Costa", kind: "pf", phone: "", email: "", address: "" },
  { id: "CL-1004", name: "Comercial Horizonte", kind: "pj", phone: "", email: "", address: "" },
];

const demoCatalog = [
  { id: "CT-2001", name: "Instalação de câmeras", kind: "servico", category: "CFTV", price: 480, description: "Instalação e configuração de sistema de câmeras." },
  { id: "CT-2002", name: "Manutenção de alarme", kind: "servico", category: "Alarme", price: 220, description: "Inspeção e manutenção preventiva do sistema." },
  { id: "CT-2003", name: "Configuração de controle de acesso", kind: "servico", category: "Acesso", price: 350, description: "Configuração de equipamentos de controle de acesso." },
  { id: "CT-2004", name: "Câmera IP 4 MP", kind: "produto", category: "CFTV", price: 690, description: "Equipamento demonstrativo." },
  { id: "CT-2005", name: "Sensor magnético", kind: "produto", category: "Alarme", price: 85, description: "Equipamento demonstrativo." },
];

const statusLabels = {
  andamento: "Em andamento",
  agendada: "Agendada",
  orcamento: "Orçamento pendente",
  concluida: "Concluída",
};

const statusClasses = {
  andamento: "status-andamento",
  agendada: "status-agendada",
  orcamento: "status-orcamento",
  concluida: "status-concluida",
};

const elements = {
  appShell: document.querySelector("#app-shell"),
  initializationScreen: document.querySelector("#initialization-screen"),
  initializationTitle: document.querySelector("#initialization-title"),
  initializationMessage: document.querySelector("#initialization-message"),
  initializationError: document.querySelector("#initialization-error"),
  initializationRetry: document.querySelector("#initialization-retry"),
  enterDemoStartup: document.querySelector("#enter-demo-startup"),
  demoRetry: document.querySelector("#demo-retry"),
  authScreen: document.querySelector("#auth-screen"),
  enterDemoAuth: document.querySelector("#enter-demo-auth"),
  passwordChangeScreen: document.querySelector("#password-change-screen"),
  passwordChangeForm: document.querySelector("#password-change-form"),
  passwordChangeError: document.querySelector("#password-change-error"),
  passwordChangeSignOut: document.querySelector("#password-change-sign-out"),
  cloudLoginForm: document.querySelector("#cloud-login-form"),
  authError: document.querySelector("#auth-error"),
  cloudSignOut: document.querySelector("#cloud-sign-out"),
  enterDemo: document.querySelector("#enter-demo"),
  exitDemo: document.querySelector("#exit-demo"),
  demoProfileSelect: document.querySelector("#demo-profile-select"),
  demoCompanySelect: document.querySelector("#demo-company-select"),
  accountAvatar: document.querySelector("#account-avatar"),
  accountName: document.querySelector("#account-name"),
  accountEmail: document.querySelector("#account-email"),
  mobileMenu: document.querySelector("#mobile-menu"),
  sidebar: document.querySelector("#sidebar"),
  dataModeLabel: document.querySelector("#data-mode-label"),
  exportLocalData: document.querySelector("#export-local-data"),
  importLocalData: document.querySelector("#import-local-data"),
  localDataFile: document.querySelector("#local-data-file"),
  table: document.querySelector("#orders-table"),
  empty: document.querySelector("#empty-state"),
  search: document.querySelector("#order-search"),
  summary: document.querySelector("#table-summary"),
  countAll: document.querySelector("#count-all"),
  navOpenCount: document.querySelector("#nav-open-count"),
  homeOrdersCount: document.querySelector("#home-orders-count"),
  homeQuotesCount: document.querySelector("#home-quotes-count"),
  homeClientsCount: document.querySelector("#home-clients-count"),
  homeCatalogCount: document.querySelector("#home-catalog-count"),
  homeStatsEmpty: document.querySelector("#home-stats-empty"),
  homeOverdueCount: document.querySelector("#home-overdue-count"),
  homeTodayCount: document.querySelector("#home-today-count"),
  homePendingCount: document.querySelector("#home-pending-count"),
  schedule: document.querySelector("#schedule-list"),
  dashboardWeatherStatus: document.querySelector("#dashboard-weather-status"),
  dashboardWeatherDays: document.querySelector("#dashboard-weather-days"),
  agendaGrid: document.querySelector("#agenda-grid"),
  agendaMonthLabel: document.querySelector("#agenda-month-label"),
  agendaMonthCount: document.querySelector("#agenda-month-count"),
  agendaSelectedDate: document.querySelector("#agenda-selected-date"),
  agendaDayCount: document.querySelector("#agenda-day-count"),
  agendaDayList: document.querySelector("#agenda-day-list"),
  agendaNewOrder: document.querySelector("#agenda-new-order"),
  agendaPrevMonth: document.querySelector("#agenda-prev-month"),
  agendaNextMonth: document.querySelector("#agenda-next-month"),
  agendaToday: document.querySelector("#agenda-today"),
  agendaWeatherStatus: document.querySelector("#agenda-weather-status"),
  agendaWeatherDays: document.querySelector("#agenda-weather-days"),
  agendaWeatherHourlyDate: document.querySelector("#agenda-weather-hourly-date"),
  agendaWeatherHourlyList: document.querySelector("#agenda-weather-hourly-list"),
  newQuoteButton: document.querySelector("#new-quote-button"),
  newQuoteFromList: document.querySelector("#new-quote-from-list"),
  newOrderFromList: document.querySelector("#new-order-from-list"),
  modal: document.querySelector("#order-modal"),
  form: document.querySelector("#order-form"),
  quoteModal: document.querySelector("#quote-modal"),
  quoteForm: document.querySelector("#quote-form"),
  quoteItems: document.querySelector("#quote-items"),
  quoteCatalogOptions: document.querySelector("#quote-catalog-options"),
  quotePrintView: document.querySelector("#quote-print-view"),
  quoteModalClientLink: document.querySelector("#quote-modal-client-link"),
  quoteSubtotal: document.querySelector("#quote-subtotal"),
  quoteDiscountSummary: document.querySelector("#quote-discount-summary"),
  quoteTotal: document.querySelector("#quote-total"),
  quoteValidationError: document.querySelector("#quote-validation-error"),
  orderDetailsModal: document.querySelector("#order-details-modal"),
  orderDetailsForm: document.querySelector("#order-details-form"),
  orderDetailsClientLink: document.querySelector("#order-details-client-link"),
  orderDetailsOriginQuote: document.querySelector("#order-details-origin-quote"),
  orderSourceQuoteButton: document.querySelector("#order-source-quote-button"),
  arrivalPhotoInput: document.querySelector("#arrival-photo-input"),
  exitPhotoInput: document.querySelector("#exit-photo-input"),
  arrivalPhotoGrid: document.querySelector("#arrival-photo-grid"),
  exitPhotoGrid: document.querySelector("#exit-photo-grid"),
  saveOrderDetailsButton: document.querySelector("#save-order-details-button"),
  completeOrderButton: document.querySelector("#complete-order-button"),
  completeOrderOverrideButton: document.querySelector("#complete-order-override-button"),
  orderItemsList: document.querySelector("#order-items-list"),
  orderItemsSummary: document.querySelector("#order-items-summary"),
  orderItemAddPanel: document.querySelector("#order-item-add-panel"),
  orderItemCatalogSelect: document.querySelector("#order-item-catalog-select"),
  orderItemPlannedQuantity: document.querySelector("#order-item-planned-quantity"),
  orderItemNotes: document.querySelector("#order-item-notes"),
  addOrderItemButton: document.querySelector("#add-order-item-button"),
  completionOverrideModal: document.querySelector("#completion-override-modal"),
  completionOverrideForm: document.querySelector("#completion-override-form"),
  completionOverrideHistory: document.querySelector("#completion-override-history"),
  completionOverrideList: document.querySelector("#completion-override-list"),
  reportOrderFinanceButton: document.querySelector("#report-order-finance-button"),
  financialClosureModal: document.querySelector("#financial-closure-modal"),
  financialClosureForm: document.querySelector("#financial-closure-form"),
  financialClosureNotice: document.querySelector("#financial-closure-notice"),
  financialDeclarationsSection: document.querySelector("#financial-declarations-section"),
  financialDeclarationsList: document.querySelector("#financial-declarations-list"),
  financialDeclarationsEmpty: document.querySelector("#financial-declarations-empty"),
  financialDeclarationsTable: document.querySelector("#financial-declarations-table"),
  financialDeclarationsSummary: document.querySelector("#financial-declarations-summary"),
  receivablesSection: document.querySelector("#receivables-section"),
  receivablesList: document.querySelector("#receivables-list"),
  receivablesEmpty: document.querySelector("#receivables-empty"),
  receivablesTable: document.querySelector("#receivables-table"),
  receivablesSummary: document.querySelector("#receivables-summary"),
  receivablePaymentsHistory: document.querySelector("#receivable-payments-history"),
  receivablePaymentsList: document.querySelector("#receivable-payments-list"),
  receivablePaymentsEmpty: document.querySelector("#receivable-payments-empty"),
  receivablePaymentsTable: document.querySelector("#receivable-payments-table"),
  financialReviewModal: document.querySelector("#financial-review-modal"),
  financialReviewForm: document.querySelector("#financial-review-form"),
  financialReviewSummary: document.querySelector("#financial-review-summary"),
  financialReviewApprovalFields: document.querySelector("#financial-review-approval-fields"),
  financialReviewRejectionField: document.querySelector("#financial-review-rejection-field"),
  financialReviewApprovalButton: document.querySelector("#confirm-financial-approval"),
  financialReviewRejectionButton: document.querySelector("#confirm-financial-rejection"),
  receivablePaymentModal: document.querySelector("#receivable-payment-modal"),
  receivablePaymentForm: document.querySelector("#receivable-payment-form"),
  clientModal: document.querySelector("#client-modal"),
  clientForm: document.querySelector("#client-form"),
  clientTable: document.querySelector("#clients-table"),
  clientSearch: document.querySelector("#client-search"),
  clientsEmpty: document.querySelector("#clients-empty"),
  clientsDirectoryView: document.querySelector("#clients-directory-view"),
  clientProfileView: document.querySelector("#client-profile-view"),
  clientProfileName: document.querySelector("#client-profile-name"),
  clientProfileId: document.querySelector("#client-profile-id"),
  clientProfileKind: document.querySelector("#client-profile-kind"),
  clientProfilePhone: document.querySelector("#client-profile-phone"),
  clientProfileEmail: document.querySelector("#client-profile-email"),
  clientProfileAddress: document.querySelector("#client-profile-address"),
  clientProfileEdit: document.querySelector("#client-profile-edit"),
  clientProfileNewQuote: document.querySelector("#client-profile-new-quote"),
  clientProfileNewOrder: document.querySelector("#client-profile-new-order"),
  clientProfileOrderSummary: document.querySelector("#client-profile-order-summary"),
  clientProfileQuoteCount: document.querySelector("#client-profile-quote-count"),
  clientProfileOrderCount: document.querySelector("#client-profile-order-count"),
  clientProfileQuotesSection: document.querySelector("#client-profile-quotes-section"),
  clientProfileQuotesList: document.querySelector("#client-profile-quotes-list"),
  clientProfileQuotesEmpty: document.querySelector("#client-profile-quotes-empty"),
  clientProfileOrdersSection: document.querySelector("#client-profile-orders-section"),
  clientProfileOrdersList: document.querySelector("#client-profile-orders-list"),
  clientProfileOrdersEmpty: document.querySelector("#client-profile-orders-empty"),
  clientProfileFinanceSummary: document.querySelector("#client-profile-finance-summary"),
  clientProfileFinanceSection: document.querySelector("#client-profile-finance-section"),
  clientProfileFinanceList: document.querySelector("#client-profile-finance-list"),
  clientProfileFinanceEmpty: document.querySelector("#client-profile-finance-empty"),
  clientProfileIncome: document.querySelector("#client-profile-income"),
  clientProfileExpenses: document.querySelector("#client-profile-expenses"),
  clientProfileBalance: document.querySelector("#client-profile-balance"),
  catalogModal: document.querySelector("#catalog-modal"),
  catalogForm: document.querySelector("#catalog-form"),
  catalogGrid: document.querySelector("#catalog-grid"),
  catalogSearch: document.querySelector("#catalog-search"),
  catalogCompanyFilter: document.querySelector("#catalog-company-filter"),
  catalogEmpty: document.querySelector("#catalog-empty"),
  catalogImageInput: document.querySelector("#catalog-image-input"),
  catalogImagePreview: document.querySelector("#catalog-image-preview"),
  catalogImagePreviewImage: document.querySelector("#catalog-image-preview-img"),
  teamNavLink: document.querySelector('.nav-link[data-page="equipe"]'),
  financeTable: document.querySelector("#finance-table"),
  financeTableElement: document.querySelector("#finance-table-element"),
  financeEmpty: document.querySelector("#finance-empty"),
  financeMonth: document.querySelector("#finance-month"),
  financeKindFilter: document.querySelector("#finance-kind-filter"),
  financeTransactionCount: document.querySelector("#finance-transaction-count"),
  financeCenouraIncome: document.querySelector("#finance-cenoura-income"),
  financeCenouraExpenses: document.querySelector("#finance-cenoura-expenses"),
  financeCenouraBalance: document.querySelector("#finance-cenoura-balance"),
  financeAceguaIncome: document.querySelector("#finance-acegua-income"),
  financeAceguaExpenses: document.querySelector("#finance-acegua-expenses"),
  financeAceguaBalance: document.querySelector("#finance-acegua-balance"),
  newFinanceButton: document.querySelector("#new-finance-transaction"),
  financeModal: document.querySelector("#finance-modal"),
  financeForm: document.querySelector("#finance-form"),
  financeModalClientLink: document.querySelector("#finance-modal-client-link"),
  financeOrderField: document.querySelector("#finance-order-field"),
  financeOrderSelect: document.querySelector("#finance-order-select"),
  financeClientSelect: document.querySelector("#finance-client-select"),
  financeCompanySelect: document.querySelector("#finance-company-select"),
  financeCompanyFilter: document.querySelector("#finance-company-filter"),
  teamUserModal: document.querySelector("#team-user-modal"),
  teamUserForm: document.querySelector("#team-user-form"),
  teamUserExceptionAccess: document.querySelector("#team-user-exception-access"),
  teamPasswordModal: document.querySelector("#team-password-modal"),
  teamPasswordForm: document.querySelector("#team-password-form"),
  teamUsersTable: document.querySelector("#team-users-table"),
  teamUsersEmpty: document.querySelector("#team-users-empty"),
  teamRolesGrid: document.querySelector("#team-roles-grid"),
  teamRolesEmpty: document.querySelector("#team-roles-empty"),
  roleModal: document.querySelector("#role-modal"),
  roleForm: document.querySelector("#role-form"),
  rolePermissions: document.querySelector("#role-permissions"),
  themeToggle: document.querySelector("#theme-toggle"),
  toast: document.querySelector("#toast"),
  pwaInstallButtons: document.querySelectorAll("[data-pwa-install]"),
  pwaInstallHelpModal: document.querySelector("#pwa-install-help-modal"),
};

let activeFilter = "todas";
let activeCatalogFilter = "todos";
let activeCatalogStatus = "ativos";
let activeCatalogCompany = COMPANY_ACEGUA_SECURITY;
let agendaMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let agendaSelectedDate = daysFromToday(0);
let weatherForecast = null;
let weatherForecastError = "";
let weatherRequest = null;
let weatherCacheChecked = false;
let weatherLastRequestAt = 0;
let weatherRequestJitter = 0;
let orders = [];
let completionOverrides = [];
let financialDeclarations = [];
let accountsReceivable = [];
let receivablePayments = [];
let clients = [];
let activeClientProfileId = null;
let clientProfileReturnState = null;
let catalogItems = [];
let catalogSaveInProgress = false;
let financialTransactions = [];
let orderPhotoDraft = { arrival: [], exit: [] };
let selectedCatalogImage = "";
let quoteModalReadOnly = false;
let financeModalReadOnly = false;
let pendingFinancialCompletion = null;
let financialReviewDecision = "approved";
let supabaseClient = null;
let supabaseClientInitialization = null;
const DATA_ENVIRONMENTS = Object.freeze({
  CLOUD: "cloud",
  LEGACY_LOCAL: "legacy-local",
  DEMO: "demo",
});
let dataEnvironment = null;
let currentAuthUser = null;
let currentProfile = null;
let currentPermissions = new Set();
let currentCompanies = new Set(ALL_COMPANIES);
let teamUsers = [];
let teamRoles = [];
let demoProfiles = [];
let demoViewCompany = null;
let demoTransitioning = false;
let demoGeneration = 0;
const demoProviderOperations = new Set();
let activeTeamTab = "users";
let toastTimeout;
let deferredInstallPrompt = null;

const dataProviders = Object.freeze({
  [DATA_ENVIRONMENTS.CLOUD]: Object.freeze({
    readCollection: unavailableCloudCollectionRead,
    readOrders: unavailableCloudOrderRead,
    saveCollection: saveCloudCollection,
    saveOrders: saveCloudOrders,
    deleteOrder: deleteCloudOrder,
    saveCollectionsAtomically: unavailableCloudAtomicWrite,
  }),
  [DATA_ENVIRONMENTS.LEGACY_LOCAL]: Object.freeze({
    readCollection: readLegacyCollection,
    readOrders: readLegacyOrders,
    saveCollection: saveLegacyCollection,
    saveOrders: saveLegacyOrders,
    deleteOrder: deleteLegacyOrder,
    saveCollectionsAtomically: saveLegacyCollectionsAtomically,
  }),
  [DATA_ENVIRONMENTS.DEMO]: window.AceguaDemoIndexedDB
    ? window.AceguaDemoIndexedDB.createProvider()
    : null,
});

function selectDataEnvironment(environment) {
  if (!Object.prototype.hasOwnProperty.call(dataProviders, environment) || !dataProviders[environment]) {
    throw new Error(`O provedor do ambiente "${environment}" ainda não está disponível.`);
  }
  dataEnvironment = environment;
}

function currentDataProvider() {
  const provider = dataProviders[dataEnvironment];
  if (!provider) {
    throw new Error(`Não há provedor de persistência disponível para o ambiente "${dataEnvironment}".`);
  }
  return provider;
}

function isCloudEnvironment() {
  return dataEnvironment === DATA_ENVIRONMENTS.CLOUD;
}

function isLegacyLocalEnvironment() {
  return dataEnvironment === DATA_ENVIRONMENTS.LEGACY_LOCAL;
}

function isDemoEnvironment() {
  return dataEnvironment === DATA_ENVIRONMENTS.DEMO;
}

function currentProfileUserId() {
  return currentProfile && (currentProfile.user_id || currentProfile.userId || currentProfile.id) || null;
}

function runDemoProviderOperation(operation) {
  if (!isDemoEnvironment() || demoTransitioning) {
    return Promise.reject(new Error("O ambiente DEMO está sendo encerrado ou atualizado."));
  }
  const pending = Promise.resolve().then(operation);
  demoProviderOperations.add(pending);
  pending.finally(() => demoProviderOperations.delete(pending)).catch(() => {});
  return pending;
}

async function waitForDemoProviderOperations() {
  while (demoProviderOperations.size) {
    await Promise.allSettled(Array.from(demoProviderOperations));
  }
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  while (demoProviderOperations.size) {
    await Promise.allSettled(Array.from(demoProviderOperations));
  }
}

function demoCompanyScope() {
  return isDemoEnvironment()
    ? demoViewCompany ? [demoViewCompany] : Array.from(currentCompanies)
    : undefined;
}

function createDemoRelatedId(entity, relatedId) {
  const suffix = String(relatedId).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  return `demo-${entity}-${suffix}`;
}

function hasPermission(permission) {
  if (isLegacyLocalEnvironment()) return true;
  if (!isCloudEnvironment() && !isDemoEnvironment()) return false;
  return (currentProfile && currentProfile.role_id === DEVELOPER_ROLE_ID)
    || (permission === "orders.complete_with_exception"
      && currentProfile
      && currentProfile.can_complete_orders_with_exception === true
      && currentPermissions.has("orders.complete"))
    || currentPermissions.has(permission);
}

function canCompleteWithException() {
  return (isCloudEnvironment() || isDemoEnvironment())
    && hasPermission("orders.complete")
    && hasPermission("orders.complete_with_exception");
}

function isDeveloper() {
  return Boolean(currentProfile && (
    currentProfile.role_id === DEVELOPER_ROLE_ID
    || isDemoEnvironment() && currentProfile.is_demo_coordinator === true
  ));
}

function hasCompanyAccess(company) {
  if (isLegacyLocalEnvironment()) return true;
  if (!isCloudEnvironment() && !isDemoEnvironment()) return false;
  return (currentProfile && currentProfile.role_id === DEVELOPER_ROLE_ID)
    || currentCompanies.has(company);
}

function accessibleCompanies() {
  return ALL_COMPANIES.filter(hasCompanyAccess);
}

function defaultCompany() {
  if (isDemoEnvironment() && demoViewCompany) return demoViewCompany;
  return hasCompanyAccess(COMPANY_ACEGUA_SECURITY)
    ? COMPANY_ACEGUA_SECURITY
    : accessibleCompanies()[0] || COMPANY_ACEGUA_SECURITY;
}

function syncCompanySelectors() {
  const allowedCompanies = isDemoEnvironment() && demoViewCompany
    ? [demoViewCompany]
    : accessibleCompanies();
  document.querySelectorAll('select[name="company"]').forEach((select) => {
    const selectedCompany = select.value;
    select.innerHTML = allowedCompanies.map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
    ).join("");
    select.value = allowedCompanies.includes(selectedCompany) ? selectedCompany : defaultCompany();
  });

  elements.catalogCompanyFilter.innerHTML = allowedCompanies.map((company) =>
    `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
  ).join("");
  activeCatalogCompany = allowedCompanies.includes(activeCatalogCompany) ? activeCatalogCompany : defaultCompany();
  elements.catalogCompanyFilter.value = activeCatalogCompany;

  const selectedFilter = elements.financeCompanyFilter.value;
  elements.financeCompanyFilter.innerHTML = '<option value="todas">Todas</option>' + allowedCompanies.map((company) =>
    `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
  ).join("");
  elements.financeCompanyFilter.value = allowedCompanies.includes(selectedFilter) ? selectedFilter : "todas";
  document.querySelectorAll("[data-company-summary]").forEach((summary) => {
    summary.hidden = !hasCompanyAccess(summary.dataset.companySummary);
  });
}

async function loadCollection(key, defaults) {
  try {
    const read = () => currentDataProvider().readCollection(
      key,
      defaults,
      isDemoEnvironment() ? { company: Array.from(currentCompanies) } : undefined,
    );
    return await (isDemoEnvironment() ? runDemoProviderOperation(read) : read());
  } catch (error) {
    console.error(`Não foi possível carregar os dados de ${key}.`, error);
    if (!isLegacyLocalEnvironment()) throw error;
    announce("Não foi possível carregar alguns cadastros salvos neste navegador.");
    return [...defaults];
  }
}

function readLegacyCollection(key, defaults) {
  const savedItems = window.localStorage.getItem(key);
  if (!savedItems) return [...defaults];
  const parsedItems = JSON.parse(savedItems);
  if (!Array.isArray(parsedItems)) throw new Error("Os dados salvos não estão no formato esperado.");
  return parsedItems;
}

function unavailableCloudCollectionRead() {
  throw new Error("A leitura cloud de coleções ainda permanece no carregamento direto do Supabase.");
}

function unavailableCloudOrderRead() {
  throw new Error("A leitura cloud de ordens ainda permanece no carregamento direto do Supabase.");
}

function cloudCollectionName(key) {
  if (key === CLIENT_STORAGE_KEY) return "clients";
  if (key === FINANCE_STORAGE_KEY) return "financial_transactions";
  return "catalog_items";
}

function collectionToCloud(key, record) {
  if (key === CLIENT_STORAGE_KEY) {
    return {
      id: record.id,
      name: record.name,
      kind: record.kind,
      phone: record.phone,
      email: record.email,
      address: record.address,
    };
  }
  if (key === FINANCE_STORAGE_KEY) {
    return {
      id: record.id,
      kind: record.kind,
      description: record.description,
      category: record.category,
      amount: record.amount,
      company: normalizeCompany(record.company),
      transaction_date: record.date,
      service_order_id: record.serviceOrderId || null,
      ...(hasPermission("clients.view") ? { client_id: record.clientId || null } : {}),
    };
  }
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    category: record.category,
    price: record.price,
    company: normalizeCompany(record.company),
    unit: record.unit || "un",
    ...(hasPermission("finance.view") ? { cost_price: Number(record.costPrice) || 0 } : {}),
    reference: record.reference || "",
    is_active: record.isActive !== false,
    tracks_stock: record.tracksStock === true,
    description: record.description,
    image: record.image || "",
  };
}

function orderToCloud(order) {
  return {
    id: order.id,
    client: order.client,
    client_id: order.clientId || null,
    source_quote_id: order.sourceQuoteId || null,
    service: order.service,
    date: order.date,
    value: order.value,
    status: order.status,
    company: normalizeCompany(order.company),
    quote_items: Array.isArray(order.quoteItems)
      ? order.quoteItems.map((item) => {
        const cloudItem = { ...item };
        delete cloudItem.catalogCostPrice;
        return cloudItem;
      })
      : [],
    quote_discount: Number(order.quoteDiscount) || 0,
    quote_validity_days: Number(order.quoteValidityDays) || 15,
    quote_notes: order.quoteNotes || "",
    service_address: order.serviceAddress || "",
    assigned_technician: order.assignedTechnician || "",
    arrival_notes: order.arrivalNotes || "",
    work_performed: order.workPerformed || "",
    arrival_photos: Array.isArray(order.arrivalPhotos) ? order.arrivalPhotos : [],
    exit_photos: Array.isArray(order.exitPhotos) ? order.exitPhotos : [],
    completion_override_reason: order.completionOverrideReason || "",
  };
}

function orderFromCloud(record) {
  return {
    id: record.id,
    client: record.client,
    clientId: record.client_id || null,
    sourceQuoteId: record.source_quote_id || null,
    service: record.service,
    date: record.date,
    value: Number(record.value),
    status: record.status,
    company: normalizeCompany(record.company),
    quoteItems: Array.isArray(record.quote_items) ? record.quote_items : [],
    quoteDiscount: Number(record.quote_discount) || 0,
    quoteValidityDays: Number(record.quote_validity_days) || 15,
    quoteNotes: record.quote_notes || "",
    serviceAddress: record.service_address || "",
    assignedTechnician: record.assigned_technician || "",
    arrivalNotes: record.arrival_notes || "",
    workPerformed: record.work_performed || "",
    arrivalPhotos: Array.isArray(record.arrival_photos) ? record.arrival_photos : [],
    exitPhotos: Array.isArray(record.exit_photos) ? record.exit_photos : [],
    completionOverrideReason: record.completion_override_reason || "",
    serviceOrderItems: [],
  };
}

function serviceOrderItemFromCloud(record) {
  return {
    id: record.id,
    serviceOrderId: record.service_order_id,
    catalogItemId: record.catalog_item_id || null,
    sourceQuoteLineId: record.source_quote_line_id || null,
    name: record.name,
    description: record.description || "",
    kind: record.kind,
    unit: record.unit,
    plannedQuantity: Number(record.planned_quantity),
    executedQuantity: Number(record.executed_quantity),
    status: record.status,
    notes: record.notes || "",
    costUnitPrice: record.cost_unit_price === null || record.cost_unit_price === undefined ? null : Number(record.cost_unit_price),
    saleUnitPrice: record.sale_unit_price === null ? null : Number(record.sale_unit_price),
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function quoteItemToServiceOrderItem(quote, quoteItem, index, serviceOrderId = null, includeCatalogCost = true) {
  const catalogItem = quoteItem.catalogItemId
    ? catalogItems.find((item) => item.id === quoteItem.catalogItemId && item.company === quote.company)
    : null;
  return {
    id: isDemoEnvironment()
      ? createDemoRelatedId("order-item", `${quote.id}-${index + 1}`)
      : `QUOTE-${quote.id}-${index + 1}`,
    serviceOrderId,
    catalogItemId: catalogItem ? catalogItem.id : null,
    sourceQuoteLineId: quoteItem.id || `${quote.id}:${index + 1}`,
    name: quoteItem.description,
    description: quoteItem.catalogDescription || (catalogItem && catalogItem.description) || "",
    kind: quoteItem.kind || (catalogItem && catalogItem.kind) || "servico",
    unit: quoteItem.unit || (catalogItem && catalogItem.unit) || "un",
    plannedQuantity: Number(quoteItem.quantity),
    executedQuantity: 0,
    status: "pending",
    notes: "",
    costUnitPrice: includeCatalogCost
      && quoteItem.catalogCostPrice !== null
      && quoteItem.catalogCostPrice !== ""
      && Number.isFinite(Number(quoteItem.catalogCostPrice))
      ? Number(quoteItem.catalogCostPrice)
      : includeCatalogCost && catalogItem ? Number(catalogItem.costPrice) || 0 : null,
    saleUnitPrice: Number(quoteItem.unitPrice),
  };
}

function completionOverrideFromCloud(record) {
  return {
    serviceOrderId: record.service_order_id,
    actorName: record.actor_name,
    reason: record.reason,
    skippedRequirements: Array.isArray(record.skipped_requirements) ? record.skipped_requirements : [],
    createdAt: record.created_at,
  };
}

function financialDeclarationFromCloud(record) {
  return {
    id: String(record.id),
    serviceOrderId: record.service_order_id || "",
    serviceOrderReference: record.service_order_reference,
    clientId: record.client_id || null,
    company: normalizeCompany(record.company),
    totalAmount: Number(record.total_amount),
    declaredStatus: record.declared_status,
    declaredReceivedAmount: Number(record.declared_received_amount),
    declaredBalanceAmount: Number(record.declared_balance_amount),
    declaredReceivedDate: record.declared_received_date || "",
    declaredPaymentMethod: record.declared_payment_method || "",
    declaredDueDate: record.declared_due_date || "",
    declaredTerms: record.declared_terms || "",
    declaredNotes: record.declared_notes || "",
    status: record.status,
    reportedByName: record.reported_by_name,
    reportedAt: record.reported_at,
    reviewedByName: record.reviewed_by_name || "",
    reviewedAt: record.reviewed_at || "",
    rejectionReason: record.rejection_reason || "",
    confirmedReceivedAmount: record.confirmed_received_amount === null ? null : Number(record.confirmed_received_amount),
    confirmedBalanceAmount: record.confirmed_balance_amount === null ? null : Number(record.confirmed_balance_amount),
    confirmedReceivedDate: record.confirmed_received_date || "",
    confirmedPaymentMethod: record.confirmed_payment_method || "",
    confirmedDueDate: record.confirmed_due_date || "",
  };
}

function receivableFromCloud(record) {
  return {
    id: String(record.id),
    declarationId: String(record.declaration_id),
    serviceOrderId: record.service_order_id || "",
    serviceOrderReference: record.service_order_reference,
    clientId: record.client_id || null,
    company: normalizeCompany(record.company),
    totalAmount: Number(record.total_amount),
    initialReceivedAmount: Number(record.initial_received_amount),
    amountPaid: Number(record.amount_paid),
    balanceDue: Number(record.balance_due),
    dueDate: record.due_date || "",
    terms: record.terms || "",
    status: record.status,
    createdAt: record.created_at,
  };
}

function receivablePaymentFromCloud(record) {
  return {
    id: String(record.id),
    receivableId: String(record.receivable_id),
    amount: Number(record.amount),
    paymentDate: record.payment_date,
    paymentMethod: record.payment_method,
    notes: record.notes || "",
    reportedByName: record.reported_by_name,
    createdAt: record.created_at,
  };
}

function collectionFromCloud(key, record) {
  if (key === CLIENT_STORAGE_KEY) {
    return {
      id: record.id,
      name: record.name,
      kind: record.kind,
      phone: record.phone || "",
      email: record.email || "",
      address: record.address || "",
    };
  }
  if (key === FINANCE_STORAGE_KEY) {
    return {
      id: record.id,
      kind: record.kind,
      description: record.description,
      category: record.category,
      amount: Number(record.amount),
      company: record.company || "",
      date: record.transaction_date,
      serviceOrderId: record.service_order_id || "",
      ...(Object.prototype.hasOwnProperty.call(record, "client_id")
        ? { clientId: record.client_id || null }
        : {}),
    };
  }
  return normalizeCatalogItem({
    id: record.id,
    name: record.name,
    kind: record.kind,
    category: record.category,
    price: Number(record.price),
    company: record.company,
    unit: record.unit || "un",
    costPrice: Number(record.cost_price) || 0,
    reference: record.reference || "",
    isActive: record.is_active !== false,
    tracksStock: record.tracks_stock === true,
    description: record.description || "",
    image: record.image || "",
  });
}

function saveLegacyCollection(key, records) {
  window.localStorage.setItem(key, JSON.stringify(records));
  return true;
}

async function saveCloudCollection(key, records, change) {
  if (!isCloudEnvironment()) throw new Error("Uma gravação Supabase foi bloqueada fora do ambiente cloud.");
  const request = change && change.deletedId
    ? change.verifyDeleted
      ? supabaseClient.from(cloudCollectionName(key)).delete().eq("id", change.deletedId).select("id")
      : supabaseClient.from(cloudCollectionName(key)).delete().eq("id", change.deletedId)
    : change.isUpdate
      ? supabaseClient.from(cloudCollectionName(key)).update(collectionToCloud(key, change.record)).eq("id", change.record.id)
      : supabaseClient.from(cloudCollectionName(key)).insert(collectionToCloud(key, change.record));
  const { data, error } = await request;
  if (error) throw error;
  if (change && change.verifyDeleted && (!data || data.length === 0)) {
    throw new Error("Nenhum item foi excluído no banco. Verifique se a migração de exclusão do Developer foi aplicada e se você está acessando a empresa correta.");
  }
  return true;
}

function unavailableCloudAtomicWrite() {
  throw new Error("As operações financeiras cloud especializadas ainda permanecem em chamadas diretas ao Supabase.");
}

async function saveCollection(key, records, name, change) {
  try {
    const providerChange = isDemoEnvironment() && change
      ? { ...change, companyScope: demoCompanyScope() }
      : change;
    const save = () => currentDataProvider().saveCollection(
      key,
      records,
      providerChange,
      isDemoEnvironment() ? { companyScope: demoCompanyScope() } : undefined,
    );
    return await (isDemoEnvironment() ? runDemoProviderOperation(save) : save());
  } catch (error) {
    if (isCloudEnvironment()) {
      console.error(`Não foi possível salvar ${name} no banco de dados.`, error);
      announce(`Não foi possível salvar ${name} no banco de dados: ${error.message || "erro desconhecido"}`);
    } else {
      console.error(`Não foi possível salvar ${name}.`, error);
      announce(`Não foi possível salvar ${name} neste navegador.`);
    }
    return false;
  }
}

async function loadOrders() {
  try {
    const read = () => currentDataProvider().readOrders(
      isDemoEnvironment() ? { company: Array.from(currentCompanies) } : undefined,
    );
    return await (isDemoEnvironment() ? runDemoProviderOperation(read) : read());
  } catch (error) {
    console.error("Não foi possível carregar as ordens salvas.", error);
    if (!isLegacyLocalEnvironment()) throw error;
    announce("Não foi possível carregar os dados salvos. Recarregue a página ou limpe os dados do site.");
    return demoOrders.map(normalizeServiceOrder);
  }
}

function readLegacyOrders() {
  const savedOrders = window.localStorage.getItem(STORAGE_KEY);
  if (!savedOrders) return demoOrders.map(normalizeServiceOrder);
  const parsedOrders = JSON.parse(savedOrders);
  if (!Array.isArray(parsedOrders)) throw new Error("Os dados salvos não estão no formato esperado.");
  return parsedOrders.map(normalizeServiceOrder);
}

function attachLocalQuoteItems() {
  const quotesById = new Map(orders.filter(isQuoteRecord).map((order) => [order.id, order]));
  orders = orders.map((order) => {
    const sourceQuote = order.sourceQuoteId && quotesById.get(order.sourceQuoteId);
    if (!sourceQuote || order.serviceOrderItems.length || order.quoteItemsMaterialized) return order;
    return {
      ...order,
      serviceOrderItems: getQuoteItems(sourceQuote).map((item, index) =>
        quoteItemToServiceOrderItem(sourceQuote, item, index, order.id, false)),
      quoteItemsMaterialized: true,
    };
  });
}

function saveLegacyOrders() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  return true;
}

async function saveCloudOrders(order, isNew = false) {
  if (!isCloudEnvironment()) throw new Error("Uma gravação Supabase foi bloqueada fora do ambiente cloud.");
  const request = isNew
    ? supabaseClient.from("service_orders").insert(orderToCloud(order))
    : supabaseClient.from("service_orders").update(orderToCloud(order)).eq("id", order.id);
  const { error } = await request;
  if (error) throw error;
  return true;
}

async function saveOrders(order, isNew = false) {
  try {
    const save = () => currentDataProvider().saveOrders(
      order,
      isNew,
      orders,
      demoCompanyScope(),
    );
    return await (isDemoEnvironment() ? runDemoProviderOperation(save) : save());
  } catch (error) {
    if (isCloudEnvironment()) {
      console.error("Não foi possível salvar a ordem de serviço no banco de dados.", error);
      announce(order && order.sourceQuoteId
        ? "Não foi possível gerar a ordem. Verifique se o orçamento já foi convertido e se a migração de conversão está aplicada."
        : "Não foi possível salvar a ordem no banco de dados.");
    } else {
      console.error("Não foi possível salvar as ordens de serviço.", error);
      announce("Não foi possível salvar a ordem neste navegador.");
    }
    return false;
  }
}

async function startServiceOrder(id) {
  if (!hasPermission("orders.edit")) {
    announce("Seu cargo não permite iniciar esta ordem.");
    return;
  }
  const order = orders.find((item) => item.id === id);
  if (!order || order.status !== "agendada" || isQuoteRecord(order)) return;

  const previousOrders = orders;
  const updatedOrder = { ...order, status: "andamento" };
  orders = orders.map((item) => item.id === id ? updatedOrder : item);
  if (!await saveOrders(updatedOrder)) {
    orders = previousOrders;
    renderOrders();
    return;
  }

  renderOrders();
  announce(`Ordem ${id} iniciada. Status alterado para Em andamento.`);
}

function deleteLegacyOrder() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  return true;
}

async function deleteCloudOrder(id) {
  if (!isCloudEnvironment()) throw new Error("Uma exclusão Supabase foi bloqueada fora do ambiente cloud.");
  const { error } = await supabaseClient.from("service_orders").delete().eq("id", id);
  if (error) throw error;
  return true;
}

async function deleteOrderRecord(id) {
  try {
    const remove = () => currentDataProvider().deleteOrder(id, orders, demoCompanyScope());
    return await (isDemoEnvironment() ? runDemoProviderOperation(remove) : remove());
  } catch (error) {
    if (isCloudEnvironment()) {
      console.error("Não foi possível excluir a ordem de serviço.", error);
      announce("Não foi possível excluir a ordem no banco de dados.");
    } else {
      console.error("Não foi possível excluir a ordem salva neste navegador.", error);
      announce("Não foi possível excluir a ordem neste navegador.");
    }
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function normalizeCompany(company) {
  return isCompany(company)
    ? company
    : COMPANY_ACEGUA_SECURITY;
}

function normalizeCatalogItem(item) {
  return {
    ...item,
    company: normalizeCompany(item.company),
    unit: String(item.unit || "un"),
    costPrice: Number(item.costPrice) || 0,
    price: Number(item.price) || 0,
    reference: String(item.reference || ""),
    isActive: typeof item.isActive === "boolean" ? item.isActive : true,
    tracksStock: item.tracksStock === true,
  };
}

function isCompany(company) {
  return Object.prototype.hasOwnProperty.call(companyLabels, company);
}

function companyLabel(company) {
  return companyLabels[normalizeCompany(company)];
}

function financeTransactionCompany(transaction) {
  const linkedOrder = orders.find((order) => order.id === transaction.serviceOrderId);
  return linkedOrder ? normalizeCompany(linkedOrder.company) : normalizeCompany(transaction.company);
}

function normalizeFinanceTransaction(transaction) {
  const linkedOrder = orders.find((order) => order.id === transaction.serviceOrderId);
  return {
    ...transaction,
    clientId: Object.prototype.hasOwnProperty.call(transaction, "clientId")
      ? transaction.clientId
      : (linkedOrder && linkedOrder.clientId) || null,
    company: financeTransactionCompany(transaction),
  };
}

function normalizeServiceOrder(order) {
  return {
    ...order,
    clientId: order.clientId || null,
    sourceQuoteId: order.sourceQuoteId || null,
    serviceAddress: order.serviceAddress || "",
    assignedTechnician: order.assignedTechnician || "",
    serviceOrderItems: Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : [],
    company: normalizeCompany(order.company),
  };
}

function isQuoteRecord(order) {
  return Boolean(order
    && !order.sourceQuoteId
    && (order.status === "orcamento" || (Array.isArray(order.quoteItems) && order.quoteItems.length > 0)));
}

function isApprovedQuote(order) {
  return isQuoteRecord(order) && order.status === "agendada";
}

function generatedOrderForQuote(quoteId) {
  return orders.find((order) => order.sourceQuoteId === quoteId) || null;
}

function isConvertedQuote(order) {
  return isQuoteRecord(order) && Boolean(generatedOrderForQuote(order.id));
}

function canConvertQuote(order) {
  return isApprovedQuote(order)
    && !generatedOrderForQuote(order.id)
    && hasPermission("orders.view")
    && hasPermission("orders.create")
    && hasCompanyAccess(order.company)
    && (!order.clientId || (
      hasPermission("clients.view")
      && clients.some((client) => client.id === order.clientId)
    ));
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(date).replace(".", "");
}

function todayDateValue() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function currentMonthValue() {
  return todayDateValue().slice(0, 7);
}

function getQuoteItems(order) {
  const savedItems = Array.isArray(order.quoteItems)
    ? order.quoteItems
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        id: String(item.id || ""),
        catalogItemId: item.catalogItemId || null,
        catalogDescription: String(item.catalogDescription || ""),
        kind: item.kind || null,
        unit: item.unit || null,
        ...(item.catalogCostPrice !== null
          && item.catalogCostPrice !== ""
          && Number.isFinite(Number(item.catalogCostPrice))
          ? { catalogCostPrice: Number(item.catalogCostPrice) }
          : {}),
        description: String(item.description || "").trim(),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        visible: item.visible !== false,
      }))
      .filter((item) => item.description && Number.isFinite(item.quantity) && item.quantity > 0 && Number.isFinite(item.unitPrice) && item.unitPrice >= 0)
    : [];
  if (savedItems.length) return savedItems;
  return [{
    description: String(order.service || "Serviço"),
    quantity: 1,
    unitPrice: Math.max(0, Number(order.value) + Number(order.quoteDiscount || 0)),
    visible: true,
  }];
}

function quoteLineAmountCents(item) {
  return Math.round(Number(item.quantity) * Number(item.unitPrice) * 100);
}

function calculateQuoteTotals(items, discount = 0) {
  const subtotalCents = items.reduce((sum, item) => sum + quoteLineAmountCents(item), 0);
  const discountCents = Math.round(Number(discount) * 100);
  return {
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    total: (subtotalCents - discountCents) / 100,
  };
}

function readQuoteItemsFromForm() {
  return Array.from(elements.quoteItems.querySelectorAll("[data-quote-item]")).map((row) => {
    const catalogSelect = row.querySelector("[data-quote-catalog-id]");
    const unchangedSelection = row.dataset.catalogSelectionChanged !== "true"
      && catalogSelect.value === row.dataset.originalCatalogItemId;
    const catalogItemId = unchangedSelection
      ? row.dataset.originalCatalogItemId
      : catalogSelect.value;
    const catalogItem = catalogItems.find((item) => item.id === catalogItemId
      && item.company === elements.quoteForm.elements.company.value);
    const savedCost = row.dataset.catalogCostPrice;
    const catalogCostPrice = unchangedSelection && savedCost !== ""
      ? Number(savedCost)
      : catalogItem && !isCloudEnvironment()
        ? Number(catalogItem.costPrice) || 0
        : null;
    return {
      id: row.dataset.quoteLineId,
      catalogItemId: unchangedSelection
        ? row.dataset.originalCatalogItemId || null
        : catalogItem ? catalogItem.id : null,
      catalogDescription: unchangedSelection
        ? row.dataset.catalogDescription || (catalogItem && catalogItem.description) || ""
        : catalogItem ? catalogItem.description : "",
      kind: unchangedSelection
        ? row.dataset.catalogKind || (catalogItem && catalogItem.kind) || null
        : catalogItem ? catalogItem.kind : null,
      unit: unchangedSelection
        ? row.dataset.catalogUnit || (catalogItem && catalogItem.unit) || null
        : catalogItem ? catalogItem.unit : null,
      ...(catalogCostPrice !== null ? { catalogCostPrice } : {}),
      description: row.querySelector("[data-quote-item-name]").value.trim(),
      quantity: Number(row.querySelector("[data-quote-item-quantity]").value),
      unitPrice: Number(row.querySelector("[data-quote-item-price]").value),
      visible: row.querySelector("[data-quote-item-visible]").checked,
    };
  });
}

function refreshQuoteFormSummary() {
  const items = readQuoteItemsFromForm().filter((item) => item.description && item.quantity > 0 && item.unitPrice >= 0);
  const discount = Number(elements.quoteForm.elements.discount.value) || 0;
  const totals = calculateQuoteTotals(items, discount);
  elements.quoteSubtotal.textContent = formatCurrency(totals.subtotal);
  elements.quoteDiscountSummary.textContent = formatCurrency(totals.discount);
  elements.quoteTotal.textContent = formatCurrency(totals.total);
  const hasInvalidDiscount = discount > totals.subtotal;
  elements.quoteValidationError.textContent = hasInvalidDiscount ? "O desconto não pode ser maior que o subtotal." : "";
  elements.quoteValidationError.hidden = !hasInvalidDiscount;
}

function addQuoteItemRow(item = {}) {
  const row = document.createElement("div");
  row.className = "quote-item-row";
  row.dataset.quoteItem = "";
  row.dataset.quoteLineId = item.id || `QL-${createRequestUuid()}`;
  row.dataset.originalCatalogItemId = item.catalogItemId || "";
  row.dataset.catalogDescription = item.catalogDescription || "";
  row.dataset.catalogKind = item.kind || "";
  row.dataset.catalogUnit = item.unit || "";
  row.dataset.catalogCostPrice = item.catalogCostPrice !== null
    && item.catalogCostPrice !== ""
    && Number.isFinite(Number(item.catalogCostPrice))
    ? String(Number(item.catalogCostPrice))
    : "";
  row.dataset.catalogSelectionChanged = "false";
  row.innerHTML = `
    <label class="form-field form-full">Vincular item do catálogo (opcional)
      <select data-quote-catalog-id>${catalogItemOptionsMarkup(elements.quoteForm.elements.company.value, item.catalogItemId)}</select>
    </label>
    <label class="form-field quote-item-description">Serviço ou produto
      <input type="text" data-quote-item-name list="quote-catalog-options" value="${escapeHtml(item.description || "")}" maxlength="120" required />
    </label>
    <label class="form-field">Quantidade
      <input type="number" data-quote-item-quantity min="0.01" step="0.01" value="${Number(item.quantity) > 0 ? Number(item.quantity) : 1}" required />
    </label>
    <label class="form-field">Valor unitário (R$)
      <input type="number" data-quote-item-price min="0" step="0.01" value="${Number.isFinite(Number(item.unitPrice)) ? Number(item.unitPrice) : 0}" required />
    </label>
    <div class="quote-item-options">
      <label><input type="checkbox" data-quote-item-visible ${item.visible === false ? "" : "checked"} /> Mostrar no PDF</label>
      <button class="row-action-text" type="button" data-remove-quote-item>Remover</button>
    </div>
  `;
  elements.quoteItems.append(row);
  const catalogSelect = row.querySelector("[data-quote-catalog-id]");
  if (item.catalogItemId && !Array.from(catalogSelect.options).some((option) => option.value === item.catalogItemId)) {
    const unavailableOption = new Option("Vínculo de catálogo indisponível", item.catalogItemId, true, true);
    catalogSelect.add(unavailableOption);
  }
  catalogSelect.value = item.catalogItemId || "";
}

function getVisibleOrders() {
  const query = elements.search.value.trim().toLocaleLowerCase("pt-BR");
  return orders.filter((order) => {
    const matchesFilter = activeFilter === "orcamento"
      ? order.status === "orcamento" || isApprovedQuote(order)
      : activeFilter === "todas"
        ? !isQuoteRecord(order)
        : order.status === activeFilter && !isQuoteRecord(order);
    const searchable = `${order.id} ${order.client} ${order.service} ${companyLabel(order.company)}`.toLocaleLowerCase("pt-BR");
    return matchesFilter && searchable.includes(query);
  });
}

function renderOrders() {
  const visibleOrders = getVisibleOrders();
  elements.table.innerHTML = visibleOrders.map((order, index) => {
    const hasQuote = isQuoteRecord(order) || (Array.isArray(order.quoteItems) && order.quoteItems.length > 0);
    const isQuote = isQuoteRecord(order);
    const generatedOrder = isQuote ? generatedOrderForQuote(order.id) : null;
    const actions = [
      `<button class="row-action-text order-open-button" type="button" data-open-order="${escapeHtml(order.id)}" aria-label="Abrir ordem ${escapeHtml(order.id)}">Abrir</button>`,
      order.status === "agendada" && !isQuote && hasPermission("orders.edit")
        ? `<button class="row-action-text" type="button" data-start-order="${escapeHtml(order.id)}" aria-label="Iniciar serviço da ordem ${escapeHtml(order.id)}">Iniciar serviço</button>`
        : "",
      hasQuote ? `<button class="row-action-text" type="button" data-print-quote="${escapeHtml(order.id)}">PDF</button>` : "",
      order.status === "orcamento" && !generatedOrder && hasPermission("orders.edit") ? `<button class="row-action-text" type="button" data-edit-quote="${escapeHtml(order.id)}">Editar orçamento</button>` : "",
      isApprovedQuote(order) && generatedOrder
        ? `<button class="row-action-text" type="button" data-open-order="${escapeHtml(generatedOrder.id)}">OS ${escapeHtml(generatedOrder.id)}</button>`
        : isApprovedQuote(order) && canConvertQuote(order)
          ? `<button class="row-action-text" type="button" data-convert-quote="${escapeHtml(order.id)}">Gerar ordem de serviço</button>`
          : "",
      !order.sourceQuoteId && !generatedOrder && hasPermission("orders.delete") ? `<button class="row-action-text" type="button" data-delete-order="${escapeHtml(order.id)}" aria-label="Excluir ordem ${escapeHtml(order.id)}">Excluir</button>` : "",
    ].filter(Boolean).join("");
    const statusLabel = isApprovedQuote(order) ? "Orçamento aprovado" : statusLabels[order.status] || "Indefinido";
    return `<tr>
      <td data-label="Cliente e serviço"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(order.client))}</span><span class="client-info"><strong>${clientProfileLinkMarkup(order.clientId, order.client)}</strong><small>${escapeHtml(order.service)}</small><small class="order-company-label">${escapeHtml(companyLabel(order.company))}</small></span></div></td>
      <td class="order-date" data-label="Data">${escapeHtml(formatDate(order.date))}</td>
      <td class="order-value" data-label="Valor">${escapeHtml(formatCurrency(order.value))}</td>
      <td data-label="Status"><span class="status-pill ${statusClasses[order.status] || ""}">${escapeHtml(statusLabel)}</span></td>
      <td data-label="Ação"><div class="order-row-actions">${actions}</div></td>
    </tr>`;
  }).join("");

  elements.empty.hidden = visibleOrders.length > 0;
  elements.table.closest(".table-wrap").querySelector("table").hidden = visibleOrders.length === 0;
  const recordType = activeFilter === "orcamento"
    ? visibleOrders.length === 1 ? "orçamento" : "orçamentos"
    : visibleOrders.length === 1 ? "ordem" : "ordens";
  elements.summary.textContent = `Mostrando ${visibleOrders.length} ${recordType}`;
  elements.countAll.textContent = orders.filter((order) => !isQuoteRecord(order)).length;
  elements.navOpenCount.textContent = orders.filter((order) => order.status === "andamento" || order.status === "agendada").length;
  renderStats();
  renderSchedule();
  renderAgenda();
}

function renderStats() {
  const count = (status) => orders.filter((order) => order.status === status && !isConvertedQuote(order)).length;
  const today = daysFromToday(0);
  const activeOrders = orders.filter((order) => order.status !== "concluida" && order.status !== "orcamento" && !isConvertedQuote(order));
  const activeCatalogItems = catalogItems.filter((item) => item.isActive);
  document.querySelector("#stat-progress").textContent = count("andamento");
  document.querySelector("#stat-scheduled").textContent = count("agendada");
  document.querySelector("#stat-quotes").textContent = count("orcamento");
  elements.homeOverdueCount.textContent = activeOrders.filter((order) => order.date < today).length;
  elements.homeTodayCount.textContent = activeOrders.filter((order) => order.date === today).length;
  elements.homePendingCount.textContent = count("orcamento");
  document.querySelector("#stat-quotes").closest(".stat-card").classList.toggle("has-pending", count("orcamento") > 0);
  document.querySelector("#stat-completed").textContent = count("concluida");
  document.querySelector("#stat-clients").textContent = clients.length;
  document.querySelector("#stat-catalog").textContent = activeCatalogItems.length;
  elements.homeOrdersCount.textContent = orders.filter((order) => !isQuoteRecord(order)).length;
  elements.homeQuotesCount.textContent = count("orcamento");

  const canViewAnyStats = ["orders.view", "clients.view", "catalog.view"].some(hasPermission);
  const hasVisibleData = (
    hasPermission("orders.view") && orders.length > 0
    || hasPermission("clients.view") && clients.length > 0
    || hasPermission("catalog.view") && activeCatalogItems.length > 0
  );
  elements.homeStatsEmpty.textContent = canViewAnyStats
    ? "Ainda não há ordens, clientes ou itens no catálogo para resumir. Cadastre o primeiro registro para começar."
    : "Seu cargo não tem acesso às ordens, clientes ou catálogo para exibir estatísticas.";
  elements.homeStatsEmpty.hidden = !hasPermission("dashboard.view") || hasVisibleData;
}

function renderSchedule() {
  const today = daysFromToday(0);
  const activeOrders = orders
    .filter((order) => order.status !== "concluida" && order.status !== "orcamento" && !isConvertedQuote(order))
    .sort((first, second) => first.date.localeCompare(second.date));
  const overdue = activeOrders.filter((order) => order.date < today);
  const todayOrders = activeOrders.filter((order) => order.date === today);
  const upcoming = activeOrders.filter((order) => order.date > today);
  const priorities = [
    overdue[0],
    ...todayOrders.slice(0, 2),
    overdue[1],
    ...upcoming,
  ].filter(Boolean).slice(0, 4);

  if (priorities.length === 0) {
    elements.schedule.innerHTML = '<div class="schedule-empty">Nenhum atendimento pendente ou previsto.<br>As próximas ordens aparecerão aqui.</div>';
    return;
  }

  elements.schedule.innerHTML = priorities.map((order) => {
    const date = new Date(`${order.date}T12:00:00`);
    const offset = Math.round((date - new Date(`${today}T12:00:00`)) / 86400000);
    const isOverdue = order.date < today;
    const isToday = order.date === today;
    const dayLabel = isOverdue ? "Atrasada" : isToday ? "Hoje" : offset === 1 ? "Amanhã" : new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", "");
    const priorityLabel = isOverdue ? "Atrasada" : isToday ? "Hoje" : "";
    return `<article class="schedule-item${isOverdue ? " is-overdue" : isToday ? " is-today" : ""}">
      <span class="schedule-date${isOverdue ? " is-overdue" : isToday ? " is-today" : ""}"><strong>${date.getDate().toString().padStart(2, "0")}</strong><small>${escapeHtml(dayLabel)}</small></span>
      <span class="schedule-copy">${priorityLabel ? `<span class="schedule-priority${isOverdue ? " is-overdue" : " is-today"}">${escapeHtml(priorityLabel)}</span>` : ""}<strong>${escapeHtml(order.service)}</strong><span>${clientProfileLinkMarkup(order.clientId, order.client)} · ${escapeHtml(order.id)}</span></span>
    </article>`;
  }).join("");
}

function dateToIsoString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatAgendaDate(dateString, options) {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", options).format(date);
}

function weatherDateInTimeZone(value) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WEATHER_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type) => parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function weatherHourInTimeZone(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: WEATHER_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value);
}

function weatherSymbolDetails(symbolCode) {
  const code = String(symbolCode || "").toLowerCase();
  if (code.includes("thunder")) return { label: "Trovoadas", icon: "⛈️", rain: true, thunder: true };
  if (code.includes("snow")) return { label: "Neve", icon: "❄️", rain: false, thunder: false };
  if (code.includes("sleet")) return { label: "Chuva congelada", icon: "🌨️", rain: true, thunder: false };
  if (code.includes("rain")) {
    const label = code.includes("heavy") ? "Chuva forte"
      : code.includes("shower") ? "Pancadas de chuva"
        : code.includes("light") ? "Chuva fraca" : "Chuva";
    return { label, icon: "🌧️", rain: true, thunder: false };
  }
  if (code.includes("fog")) return { label: "Neblina", icon: "🌫️", rain: false, thunder: false };
  if (code.includes("partlycloudy")) return { label: "Parcialmente nublado", icon: "⛅", rain: false, thunder: false };
  if (code.includes("cloudy")) return { label: "Nublado", icon: "☁️", rain: false, thunder: false };
  if (code.includes("fair")) return { label: "Poucas nuvens", icon: "🌤️", rain: false, thunder: false };
  if (code.includes("clearsky")) return { label: "Céu limpo", icon: "☀️", rain: false, thunder: false };
  return { label: "Condição indisponível", icon: "—", rain: false, thunder: false };
}

function weatherPeriod(entry) {
  const data = entry.data || {};
  return data.next_1_hours || data.next_6_hours || data.next_12_hours || null;
}

function optionalWeatherNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function weatherChanceOfPrecipitation(entry) {
  const periods = [entry.data?.next_1_hours, entry.data?.next_6_hours, entry.data?.next_12_hours];
  const values = periods
    .map((period) => optionalWeatherNumber(period?.details?.probability_of_precipitation))
    .filter((value) => value !== null && value >= 0 && value <= 100);
  return values.length ? Math.max(...values) : null;
}

function weatherForecastFromResponse(payload, fetchedAt) {
  const entries = payload?.properties?.timeseries;
  const sourceUpdatedAt = payload?.properties?.meta?.updated_at;
  if (!Array.isArray(entries) || !entries.length
    || !Number.isFinite(new Date(sourceUpdatedAt).getTime())) {
    throw new Error("A fonte retornou dados de previsão incompletos.");
  }

  const grouped = new Map();
  entries.forEach((entry) => {
    const dateTime = new Date(entry.time);
    const temperature = optionalWeatherNumber(entry.data?.instant?.details?.air_temperature);
    const windSpeed = optionalWeatherNumber(entry.data?.instant?.details?.wind_speed);
    if (!Number.isFinite(dateTime.getTime())) return;
    const date = weatherDateInTimeZone(dateTime);
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date).push({
      time: entry.time,
      hour: weatherHourInTimeZone(dateTime),
      temperature,
      windSpeed: Number.isFinite(windSpeed) && windSpeed >= 0 ? windSpeed * 3.6 : null,
      precipitationProbability: weatherChanceOfPrecipitation(entry),
      precipitationAmount: optionalWeatherNumber(weatherPeriod(entry)?.details?.precipitation_amount),
      weatherCode: weatherPeriod(entry)?.summary?.symbol_code || "",
    });
  });

  const today = weatherDateInTimeZone(new Date());
  const todayDate = new Date(`${today}T12:00:00Z`);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(todayDate);
    date.setUTCDate(date.getUTCDate() + index);
    const dateString = date.toISOString().slice(0, 10);
    const hourly = grouped.get(dateString) || [];
    const temperatures = hourly.map((entry) => entry.temperature).filter(Number.isFinite);
    const windSpeeds = hourly.map((entry) => entry.windSpeed).filter(Number.isFinite);
    const probabilities = hourly.map((entry) => entry.precipitationProbability).filter(Number.isFinite);
    const rainExpected = hourly.some((entry) => entry.precipitationAmount > 0);
    const representative = [...hourly]
      .filter((entry) => entry.weatherCode)
      .sort((first, second) => Math.abs(Number(first.hour.slice(0, 2)) - 12) - Math.abs(Number(second.hour.slice(0, 2)) - 12))[0];
    const condition = weatherSymbolDetails(representative?.weatherCode);
    const minTemperature = temperatures.length ? Math.min(...temperatures) : null;
    const maxTemperature = temperatures.length ? Math.max(...temperatures) : null;
    const maxWindSpeed = windSpeeds.length ? Math.max(...windSpeeds) : null;
    const maxPrecipitationProbability = probabilities.length ? Math.max(...probabilities) : null;
    const warnings = [];
    if (condition.thunder) warnings.push("Trovoadas");
    else if (rainExpected || condition.rain || maxPrecipitationProbability >= 50) warnings.push("Possibilidade de chuva");
    if (maxWindSpeed >= 40) warnings.push("Vento forte");
    if (maxTemperature >= 35) warnings.push("Calor intenso");
    if (minTemperature <= 5) warnings.push("Frio intenso");

    return {
      date: dateString,
      condition: hourly.length ? condition : null,
      minTemperature,
      maxTemperature,
      maxWindSpeed,
      precipitationProbability: maxPrecipitationProbability,
      warnings,
      hourly,
    };
  });

  return { sourceUpdatedAt, fetchedAt, days };
}

function readWeatherForecastCache() {
  try {
    const stored = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    const fetchedAt = Number(parsed.fetchedAt);
    if (!Number.isFinite(fetchedAt) || fetchedAt > Date.now() + 60000
      || !Number.isFinite(new Date(parsed.sourceUpdatedAt).getTime())
      || !Array.isArray(parsed.days) || parsed.days.length !== 7
      || parsed.days.some((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day.date) || !Array.isArray(day.hourly))
      || Date.now() - fetchedAt > WEATHER_STALE_LIMIT_MS) {
      window.localStorage.removeItem(WEATHER_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch (error) {
    console.warn("Não foi possível ler o cache local da previsão do tempo.", error);
    return null;
  }
}

function readWeatherRequestState() {
  try {
    const stored = window.localStorage.getItem(WEATHER_REQUEST_STATE_KEY);
    if (!stored) return;
    const state = JSON.parse(stored);
    weatherLastRequestAt = Number(state.lastRequestAt) || 0;
    weatherRequestJitter = Number(state.jitter) || 0;
  } catch (error) {
    console.warn("Não foi possível ler o controle local de consultas meteorológicas.", error);
  }
}

function saveWeatherRequestState() {
  try {
    window.localStorage.setItem(WEATHER_REQUEST_STATE_KEY, JSON.stringify({
      lastRequestAt: weatherLastRequestAt,
      jitter: weatherRequestJitter,
    }));
  } catch (error) {
    console.warn("Não foi possível guardar o controle local de consultas meteorológicas.", error);
  }
}

async function loadWeatherForecast() {
  if (isDemoEnvironment()) {
    weatherForecast = null;
    weatherForecastError = "A previsão do tempo não está disponível no ambiente DEMO.";
    renderWeatherForecast();
    return;
  }
  if (weatherRequest) return weatherRequest;
  if (!weatherCacheChecked) {
    weatherForecast = readWeatherForecastCache();
    weatherCacheChecked = true;
  } else {
    const sharedForecast = readWeatherForecastCache();
    if (sharedForecast && (!weatherForecast || sharedForecast.fetchedAt > weatherForecast.fetchedAt)) {
      weatherForecast = sharedForecast;
    }
  }
  readWeatherRequestState();

  const now = Date.now();
  const cachedRefreshAt = weatherForecast
    ? weatherForecast.fetchedAt + WEATHER_CACHE_TTL_MS + (weatherForecast.refreshJitter || 0)
    : 0;
  const previousRequestRefreshAt = weatherLastRequestAt
    ? weatherLastRequestAt + WEATHER_CACHE_TTL_MS + weatherRequestJitter
    : 0;
  const nextRefreshAt = Math.max(cachedRefreshAt, previousRequestRefreshAt);
  if (now < nextRefreshAt) {
    if (!weatherForecast && !weatherForecastError) {
      weatherForecastError = `Nova consulta permitida após ${formatWeatherDateTime(nextRefreshAt)}.`;
    }
    renderWeatherForecast();
    return;
  }

  weatherLastRequestAt = now;
  weatherRequestJitter = Math.floor(Math.random() * WEATHER_CACHE_JITTER_MS);
  saveWeatherRequestState();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);
  weatherRequest = (async () => {
    try {
      const response = await fetch(WEATHER_API_URL, { signal: controller.signal, mode: "cors" });
      if (!response.ok) throw new Error(`Serviço meteorológico indisponível (HTTP ${response.status}).`);
      const data = weatherForecastFromResponse(await response.json(), Date.now());
      weatherForecast = {
        ...data,
        refreshJitter: weatherRequestJitter,
      };
      weatherForecastError = "";
      try {
        window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(weatherForecast));
      } catch (error) {
        console.warn("Não foi possível guardar a previsão no cache local.", error);
      }
    } catch (error) {
      weatherForecastError = error.name === "AbortError"
        ? "O serviço meteorológico demorou demais para responder."
        : error.message || "Não foi possível carregar a previsão do tempo.";
      console.error("Não foi possível carregar a previsão meteorológica.", error);
    } finally {
      window.clearTimeout(timeoutId);
      weatherRequest = null;
      renderWeatherForecast();
    }
  })();
  renderWeatherForecast();
  return weatherRequest;
}

function formatWeatherDateTime(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: WEATHER_TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function weatherDayCardMarkup(day, interactive = false) {
  const dayLabel = formatAgendaDate(day.date, { weekday: "short", day: "numeric", month: "short" });
  const condition = day.condition
    ? `<span class="agenda-weather-condition"><span aria-hidden="true">${day.condition.icon}</span>${escapeHtml(day.condition.label)}</span>`
    : '<span class="agenda-weather-condition">Sem dados disponíveis</span>';
  const warnings = day.warnings.length
    ? `<span class="agenda-weather-warning">${escapeHtml(day.warnings.join(" · "))}</span>`
    : "";
  const tagName = interactive ? "button" : "article";
  const attributes = interactive
    ? `type="button" data-weather-date="${day.date}" aria-pressed="${day.date === agendaSelectedDate}"`
    : "";
  const extraClass = interactive ? "" : " dashboard-weather-day";
  return `<${tagName} class="agenda-weather-day${day.warnings.length ? " has-warning" : ""}${extraClass}" ${attributes} aria-label="${escapeHtml(dayLabel)}: ${day.condition ? escapeHtml(day.condition.label) : "sem dados"}">
    <span class="agenda-weather-day-date">${escapeHtml(dayLabel)}</span>
    ${condition}
    <span class="agenda-weather-temperature">${day.minTemperature === null ? "—" : `${Math.round(day.minTemperature)}°`} <strong>${day.maxTemperature === null ? "—" : `${Math.round(day.maxTemperature)}°`}</strong></span>
    <span class="agenda-weather-metric">Chuva <strong>${day.precipitationProbability === null ? "—" : `${Math.round(day.precipitationProbability)}%`}</strong></span>
    <span class="agenda-weather-metric">Vento <strong>${day.maxWindSpeed === null ? "—" : `${Math.round(day.maxWindSpeed)} km/h`}</strong></span>
    ${warnings}
  </${tagName}>`;
}

function weatherStatusMessage(forecast) {
  if (!forecast) {
    return weatherRequest
      ? "Carregando previsão de Aceguá..."
      : weatherForecastError || "Aguardando consulta meteorológica.";
  }
  const retrievedAt = formatWeatherDateTime(forecast.fetchedAt);
  return weatherForecastError
    ? `API indisponível; exibindo cache de ${retrievedAt}. ${weatherForecastError}`
    : `${Date.now() - forecast.fetchedAt >= WEATHER_CACHE_TTL_MS ? "Previsão em cache" : "Atualizada"} · fonte ${formatWeatherDateTime(forecast.sourceUpdatedAt)} · consulta ${retrievedAt}`;
}

function renderDashboardWeatherForecast() {
  elements.dashboardWeatherStatus.textContent = weatherStatusMessage(weatherForecast);
  elements.dashboardWeatherStatus.classList.toggle("is-error", Boolean(weatherForecastError));
  elements.dashboardWeatherDays.innerHTML = weatherForecast
    ? weatherForecast.days.map((day) => weatherDayCardMarkup(day)).join("")
    : "";
}

function renderWeatherForecast() {
  const forecast = weatherForecast;
  renderDashboardWeatherForecast();
  if (!forecast) {
    elements.agendaWeatherStatus.textContent = weatherStatusMessage(forecast);
    elements.agendaWeatherStatus.classList.toggle("is-error", Boolean(weatherForecastError));
    elements.agendaWeatherDays.replaceChildren();
    elements.agendaWeatherHourlyDate.textContent = formatAgendaDate(agendaSelectedDate, { weekday: "long", day: "numeric", month: "long" });
    elements.agendaWeatherHourlyList.innerHTML = weatherForecastError
      ? `<p class="agenda-weather-message">${escapeHtml(weatherForecastError)} A agenda continua disponível normalmente.</p>`
      : '<p class="agenda-weather-message">Aguardando os dados meteorológicos.</p>';
    return;
  }

  elements.agendaWeatherStatus.textContent = weatherStatusMessage(forecast);
  elements.agendaWeatherStatus.classList.toggle("is-error", Boolean(weatherForecastError));

  elements.agendaWeatherDays.innerHTML = forecast.days
    .map((day) => weatherDayCardMarkup(day, true))
    .join("");

  const selectedDay = forecast.days.find((day) => day.date === agendaSelectedDate);
  elements.agendaWeatherHourlyDate.textContent = formatAgendaDate(agendaSelectedDate, { weekday: "long", day: "numeric", month: "long" });
  if (!selectedDay?.hourly.length) {
    elements.agendaWeatherHourlyList.innerHTML = '<p class="agenda-weather-message">Não há previsão horária disponível para esta data.</p>';
    return;
  }
  elements.agendaWeatherHourlyList.innerHTML = selectedDay.hourly.map((hour) => {
    const condition = weatherSymbolDetails(hour.weatherCode);
    const rainProbability = hour.precipitationProbability === null ? "—" : `${Math.round(hour.precipitationProbability)}%`;
    return `<div class="agenda-weather-hour">
      <strong>${escapeHtml(hour.hour)}</strong><span aria-hidden="true">${condition.icon}</span>
      <span>${hour.temperature === null ? "—" : `${Math.round(hour.temperature)}°C`} · ${escapeHtml(condition.label)}</span>
      <small>Chuva ${rainProbability} · Vento ${hour.windSpeed === null ? "—" : `${Math.round(hour.windSpeed)} km/h`}</small>
    </div>`;
  }).join("");
}

function renderAgenda() {
  const year = agendaMonth.getFullYear();
  const month = agendaMonth.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const firstDate = dateToIsoString(firstOfMonth);
  const lastDate = dateToIsoString(lastOfMonth);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const appointments = orders.filter((order) => (
    order.status !== "orcamento"
    && !isConvertedQuote(order)
    && typeof order.date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(order.date)
  ));
  const eventsByDate = new Map();
  appointments.forEach((order) => {
    const dateOrders = eventsByDate.get(order.date) || [];
    dateOrders.push(order);
    eventsByDate.set(order.date, dateOrders);
  });
  eventsByDate.forEach((dateOrders) => dateOrders.sort((first, second) => first.id.localeCompare(second.id)));

  elements.agendaMonthLabel.textContent = formatAgendaDate(firstDate, { month: "long", year: "numeric" });
  elements.agendaMonthCount.textContent = `${appointments.filter((order) => order.date >= firstDate && order.date <= lastDate).length} atendimentos`;
  elements.agendaGrid.innerHTML = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const dateString = dateToIsoString(date);
    const dayOrders = eventsByDate.get(dateString) || [];
    const isOutsideMonth = date.getMonth() !== month;
    const isToday = dateString === daysFromToday(0);
    const isSelected = dateString === agendaSelectedDate;
    const cellClasses = [
      "agenda-day",
      isOutsideMonth ? "is-outside-month" : "",
      isToday ? "is-today" : "",
      isSelected ? "is-selected" : "",
    ].filter(Boolean).join(" ");
    const visibleOrders = dayOrders.slice(0, 3).map((order) => {
      const status = statusClasses[order.status] ? order.status : "agendada";
      const label = `${order.service} · ${order.client} · ${statusLabels[order.status] || "Agendada"}`;
      return `<div class="agenda-event-row">
        <button class="agenda-event agenda-event-${status}" type="button" data-agenda-order="${escapeHtml(order.id)}" aria-label="${escapeHtml(label)}">
          <i class="agenda-event-dot" aria-hidden="true"></i><span class="agenda-event-label">${escapeHtml(order.service)}</span>
        </button>
        ${clientProfileLinkMarkup(order.clientId, order.client, { label: "↗", className: "agenda-event-profile-link", accessibleName: `Abrir ficha central de ${order.client}`, compact: true })}
      </div>`;
    }).join("");
    const moreCount = dayOrders.length - 3;
    const dateLabel = formatAgendaDate(dateString, { weekday: "long", day: "numeric", month: "long" });
    return `<article class="${cellClasses}">
      <button class="agenda-date-button" type="button" data-agenda-date="${dateString}" aria-label="Selecionar ${escapeHtml(dateLabel)}" aria-pressed="${isSelected}">
        <span>${date.getDate()}</span>${dayOrders.length ? `<small>${dayOrders.length}</small>` : ""}
      </button>
      <div class="agenda-day-events">${visibleOrders}</div>
      ${moreCount > 0 ? `<span class="agenda-event-more">+${moreCount} mais</span>` : ""}
    </article>`;
  }).join("");

  elements.agendaSelectedDate.textContent = formatAgendaDate(agendaSelectedDate, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const selectedOrders = eventsByDate.get(agendaSelectedDate) || [];
  elements.agendaDayCount.textContent = selectedOrders.length;
  renderWeatherForecast();
  elements.agendaDayList.innerHTML = selectedOrders.length
    ? selectedOrders.map((order) => {
      const status = statusClasses[order.status] ? order.status : "agendada";
      return `<div class="agenda-appointment-row">
        <button class="agenda-appointment status-${status}" type="button" data-agenda-order="${escapeHtml(order.id)}">
          <span class="agenda-appointment-status status-${status}">${escapeHtml(statusLabels[order.status] || "Agendada")}</span>
          <strong>${escapeHtml(order.service)}</strong>
          <span>${escapeHtml(order.client)}</span>
          <small>Ordem ${escapeHtml(order.id)}</small>
        </button>
        ${clientProfileLinkMarkup(order.clientId, order.client, { label: "↗", className: "agenda-appointment-profile-link", accessibleName: `Abrir ficha central de ${order.client}`, compact: true })}
      </div>`;
    }).join("")
    : '<div class="agenda-empty">Nenhum atendimento nesta data.</div>';
}

function changeAgendaMonth(offset) {
  agendaMonth = new Date(agendaMonth.getFullYear(), agendaMonth.getMonth() + offset, 1);
  agendaSelectedDate = dateToIsoString(agendaMonth);
  renderAgenda();
}

function selectAgendaDate(dateString) {
  agendaSelectedDate = dateString;
  const [year, month] = dateString.split("-").map(Number);
  agendaMonth = new Date(year, month - 1, 1);
  renderAgenda();
}

function openOrderDetails(order) {
  const form = elements.orderDetailsForm;
  form.reset();
  form.elements.id.value = order.id;
  prepareClientFields(form, order);
  form.elements.service.value = order.service;
  form.elements.serviceAddress.value = order.serviceAddress || "";
  form.elements.assignedTechnician.value = order.assignedTechnician || "";
  form.elements.date.value = order.date;
  form.elements.value.value = order.value;
  form.elements.company.value = normalizeCompany(order.company);
  renderCatalogOptions(form.elements.company.value);
  form.elements.status.value = order.status;
  form.elements.arrivalNotes.value = order.arrivalNotes || "";
  form.elements.workPerformed.value = order.workPerformed || "";
  elements.orderDetailsClientLink.innerHTML = clientProfileLinkMarkup(order.clientId, order.client, { compact: true });
  const sourceQuote = order.sourceQuoteId
    ? orders.find((record) => record.id === order.sourceQuoteId && isQuoteRecord(record))
    : null;
  elements.orderDetailsOriginQuote.hidden = !sourceQuote || !hasPermission("orders.view");
  elements.orderSourceQuoteButton.dataset.sourceQuoteId = sourceQuote ? sourceQuote.id : "";
  elements.orderSourceQuoteButton.textContent = sourceQuote ? `Ver orçamento de origem ${sourceQuote.id}` : "";
  orderPhotoDraft = {
    arrival: Array.isArray(order.arrivalPhotos) ? [...order.arrivalPhotos] : [],
    exit: Array.isArray(order.exitPhotos) ? [...order.exitPhotos] : [],
  };
  const isHistoricalQuote = Boolean(generatedOrderForQuote(order.id));
  const canEdit = hasPermission("orders.edit") && !isHistoricalQuote;
  const canComplete = hasPermission("orders.complete") && !isQuoteRecord(order);
  ["client", "clientSelector", "service", "serviceAddress", "assignedTechnician", "date", "value", "company", "status", "arrivalNotes"].forEach((field) => {
    form.elements[field].disabled = !canEdit;
  });
  form.elements.status.querySelector('option[value="concluida"]').hidden = !canComplete;
  form.elements.workPerformed.disabled = !canEdit && !canComplete;
  elements.arrivalPhotoInput.disabled = !canEdit;
  elements.exitPhotoInput.disabled = !canEdit && !canComplete;
  elements.saveOrderDetailsButton.hidden = !canEdit;
  document.querySelector("#order-details-title").textContent = `Ordem ${order.id}`;
  document.querySelector("#order-details-kicker").textContent = statusLabels[order.status] || "ATENDIMENTO";
  elements.completeOrderButton.hidden = order.status === "concluida" || !canComplete;
  elements.completeOrderOverrideButton.hidden = order.status === "concluida" || !canComplete || !canCompleteWithException();
  elements.reportOrderFinanceButton.hidden = order.status !== "concluida" || !canComplete;
  renderServiceOrderItems(order);
  renderCompletionOverrideHistory(order.id);
  renderOrderPhotoGallery("arrival");
  renderOrderPhotoGallery("exit");
  elements.orderDetailsModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.client.focus();
}

function closeOrderDetails() {
  elements.orderDetailsModal.hidden = true;
  document.body.style.overflow = "";
  elements.orderDetailsForm.reset();
  elements.arrivalPhotoInput.value = "";
  elements.exitPhotoInput.value = "";
  orderPhotoDraft = { arrival: [], exit: [] };
  renderOrderPhotoGallery("arrival");
  renderOrderPhotoGallery("exit");
}

function itemProgressLabel(status) {
  return {
    pending: "Pendente",
    in_progress: "Em andamento",
    completed: "Concluído",
    not_executed: "Não executado",
  }[status] || "Pendente";
}

function serviceOrderItemTotals(items) {
  return items.reduce((totals, item) => {
    const plannedQuantity = Number(item.plannedQuantity) || 0;
    const executedQuantity = Number(item.executedQuantity) || 0;
    const hasCost = item.costUnitPrice !== null && item.costUnitPrice !== undefined && Number.isFinite(Number(item.costUnitPrice));
    const costUnitPrice = hasCost ? Number(item.costUnitPrice) : 0;
    const saleUnitPrice = Number(item.saleUnitPrice) || 0;
    totals.plannedCost += plannedQuantity * costUnitPrice;
    totals.executedCost += executedQuantity * costUnitPrice;
    totals.plannedSale += plannedQuantity * saleUnitPrice;
    totals.executedSale += executedQuantity * saleUnitPrice;
    totals.itemsWithoutCost += hasCost ? 0 : 1;
    return totals;
  }, { plannedCost: 0, executedCost: 0, plannedSale: 0, executedSale: 0, itemsWithoutCost: 0 });
}

async function loadServiceOrderItems() {
  if (!isCloudEnvironment()) return;
  if (!hasPermission("orders.view")) return;
  const { data, error } = await supabaseClient.rpc("list_service_order_items");
  if (error) throw error;
  attachServiceOrderItems(data);
}

function attachServiceOrderItems(data) {
  const itemsByOrder = new Map();
  data.map(serviceOrderItemFromCloud).forEach((item) => {
    if (!itemsByOrder.has(item.serviceOrderId)) itemsByOrder.set(item.serviceOrderId, []);
    itemsByOrder.get(item.serviceOrderId).push(item);
  });
  orders = orders.map((order) => ({
    ...order,
    serviceOrderItems: itemsByOrder.get(order.id) || [],
  }));
}

function renderServiceOrderItems(order) {
  const items = Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : [];
  const canEditItems = hasPermission("orders.edit")
    && order.status !== "concluida"
    && !isQuoteRecord(order)
    && !generatedOrderForQuote(order.id);
  const canSeeFinancials = hasPermission("finance.view");
  elements.orderItemAddPanel.hidden = !canEditItems || !hasPermission("catalog.view");
  const availableCatalogItems = [...new Map(catalogItems
    .filter((item) => item.company === order.company && item.isActive && hasCompanyAccess(item.company))
    .map((item) => [item.id, item])).values()];
  const renderCatalogOption = (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.unit)} · ${escapeHtml(item.id)}${item.reference ? ` · Ref.: ${escapeHtml(item.reference)}` : ""}</option>`;
  const serviceOptions = availableCatalogItems.filter((item) => item.kind === "servico").map(renderCatalogOption).join("");
  const productOptions = availableCatalogItems.filter((item) => item.kind !== "servico").map(renderCatalogOption).join("");
  elements.orderItemCatalogSelect.innerHTML = `<option value="">Selecione um item ativo da empresa</option>
    ${serviceOptions ? `<optgroup label="Serviços">${serviceOptions}</optgroup>` : ""}
    ${productOptions ? `<optgroup label="Produtos e materiais">${productOptions}</optgroup>` : ""}`;
  elements.addOrderItemButton.disabled = elements.orderItemCatalogSelect.options.length <= 1;

  const renderItemCard = (item) => {
    const plannedQuantity = Number(item.plannedQuantity) || 0;
    const executedQuantity = Number(item.executedQuantity) || 0;
    const saleUnitPrice = Number(item.saleUnitPrice) || 0;
    const hasCost = item.costUnitPrice !== null
      && item.costUnitPrice !== undefined
      && Number.isFinite(Number(item.costUnitPrice));
    const costUnitPrice = hasCost ? Number(item.costUnitPrice) || 0 : 0;
    return `
      <article class="order-item-card" data-order-item="${escapeHtml(item.id)}">
        <div class="order-item-heading">
          <div><h4>${escapeHtml(item.name)}</h4><p>${escapeHtml(item.kind)} · ${escapeHtml(item.unit)} · ${escapeHtml(item.catalogItemId || "Sem vínculo de catálogo")}</p></div>
          <span class="order-item-status order-item-status-${escapeHtml(item.status)}">${escapeHtml(itemProgressLabel(item.status))}</span>
        </div>
        ${item.description ? `<p class="order-item-description">${escapeHtml(item.description)}</p>` : ""}
        <div class="order-item-fields">
          <label class="form-field">Previsto (${escapeHtml(item.unit)})<input type="number" value="${plannedQuantity}" disabled /></label>
          <label class="form-field">Executado / utilizado (${escapeHtml(item.unit)})<input data-item-executed-quantity type="number" min="0" step="0.001" value="${executedQuantity}" ${canEditItems ? "" : "disabled"} /></label>
          <label class="form-field">Andamento<select data-item-status ${canEditItems ? "" : "disabled"}>
            ${[
      ["pending", "Pendente"],
      ["in_progress", "Em andamento"],
      ["completed", "Concluído"],
      ["not_executed", "Não executado"],
    ].map(([value, label]) => `<option value="${value}"${item.status === value ? " selected" : ""}>${label}</option>`).join("")}
          </select></label>
          <label class="form-field order-item-notes-field">Observações<textarea data-item-notes rows="2" maxlength="1000" ${canEditItems ? "" : "disabled"}>${escapeHtml(item.notes || "")}</textarea></label>
        </div>
        ${canSeeFinancials ? `<div class="order-item-prices">
          <span>Venda/un. <strong>${escapeHtml(formatCurrency(saleUnitPrice))}</strong></span>
          <span>Venda prevista <strong>${escapeHtml(formatCurrency(plannedQuantity * saleUnitPrice))}</strong></span>
          <span>Venda realizada <strong>${escapeHtml(formatCurrency(executedQuantity * saleUnitPrice))}</strong></span>
          <span>Custo/un. <strong>${hasCost ? escapeHtml(formatCurrency(costUnitPrice)) : "Não informado"}</strong></span>
          ${hasCost ? `<span>Custo previsto <strong>${escapeHtml(formatCurrency(plannedQuantity * costUnitPrice))}</strong></span><span>Custo realizado <strong>${escapeHtml(formatCurrency(executedQuantity * costUnitPrice))}</strong></span>` : ""}
        </div>` : ""}
        ${canEditItems ? `<div class="order-item-actions">
          <button class="button button-secondary" type="button" data-save-order-item="${escapeHtml(item.id)}">Salvar andamento</button>
          <button class="button button-secondary" type="button" data-delete-order-item="${escapeHtml(item.id)}">Remover item</button>
        </div>` : ""}
      </article>`;
  };
  const itemGroups = [
    { title: "Serviços", items: items.filter((item) => item.kind === "servico"), emptyText: "Nenhum serviço registrado nesta OS." },
    { title: "Produtos e materiais", items: items.filter((item) => item.kind !== "servico"), emptyText: "Nenhum produto ou material registrado nesta OS." },
  ];
  elements.orderItemsList.innerHTML = itemGroups.map((group) => {
    const totals = serviceOrderItemTotals(group.items);
    return `<section class="order-item-group">
      <div class="order-item-group-heading">
        <h4>${group.title}</h4>
        <span>${group.items.length} ${group.items.length === 1 ? "item" : "itens"}</span>
      </div>
      <div class="order-item-group-list">${group.items.length ? group.items.map(renderItemCard).join("") : `<p class="order-items-empty">${group.emptyText}</p>`}</div>
      ${canSeeFinancials ? `<div class="order-item-group-totals"><span>Venda prevista <strong>${escapeHtml(formatCurrency(totals.plannedSale))}</strong></span><span>Venda realizada <strong>${escapeHtml(formatCurrency(totals.executedSale))}</strong></span></div>` : ""}
    </section>`;
  }).join("");

  if (!canSeeFinancials) {
    elements.orderItemsSummary.textContent = "Custos e valores dos itens exigem a permissão finance.view.";
    return;
  }
  const totals = serviceOrderItemTotals(items);
  const costNote = totals.itemsWithoutCost
    ? `<span>Custo não informado em ${totals.itemsWithoutCost} item(ns)</span>`
    : "";
  elements.orderItemsSummary.innerHTML = `
    <span>Venda prevista <strong>${escapeHtml(formatCurrency(totals.plannedSale))}</strong></span>
    <span>Venda executada <strong>${escapeHtml(formatCurrency(totals.executedSale))}</strong></span>
    <span>Custo previsto <strong>${escapeHtml(formatCurrency(totals.plannedCost))}</strong></span>
    <span>Custo executado <strong>${escapeHtml(formatCurrency(totals.executedCost))}</strong></span>
    <span>Diferença previsto/realizado <strong>${escapeHtml(formatCurrency(totals.executedSale - totals.plannedSale))}</strong></span>
    ${costNote}`;
}

function incompleteOrderItems(order) {
  return order.status === "concluida"
    ? []
    : (order.serviceOrderItems || []).filter((item) => ["pending", "in_progress"].includes(item.status));
}

function isValidItemQuantity(quantity, allowZero = false) {
  return Number.isFinite(quantity)
    && quantity <= 999999999.999
    && (allowZero ? quantity >= 0 : quantity > 0)
    && Math.abs(quantity * 1000 - Math.round(quantity * 1000)) < 0.000001;
}

function confirmIncompleteOrderItems(order) {
  const incompleteItems = incompleteOrderItems(order);
  if (!incompleteItems.length) return true;
  const names = incompleteItems.slice(0, 3).map((item) => item.name).join(", ");
  const remaining = incompleteItems.length > 3 ? ` e mais ${incompleteItems.length - 3}` : "";
  return window.confirm(`Esta OS tem ${incompleteItems.length} item(ns) pendente(s) ou em andamento: ${names}${remaining}. Deseja continuar o encerramento da OS mesmo assim?`);
}

async function addServiceOrderItem() {
  const orderId = elements.orderDetailsForm.elements.id.value;
  const order = orders.find((item) => item.id === orderId);
  const catalogItem = catalogItems.find((item) => item.id === elements.orderItemCatalogSelect.value);
  const plannedQuantity = Number(elements.orderItemPlannedQuantity.value);
  const notes = elements.orderItemNotes.value.trim();
  if (order && order.status === "concluida") {
    announce("Não é possível adicionar itens a uma OS concluída.");
    return;
  }
  if (!order || !catalogItem || !hasPermission("orders.edit") || !hasPermission("catalog.view")
    || catalogItem.company !== order.company || !catalogItem.isActive || !hasCompanyAccess(catalogItem.company)
    || !isValidItemQuantity(plannedQuantity)
    || notes.length > 1000) {
    announce("Selecione um item ativo desta empresa e informe uma quantidade válida.");
    return;
  }

  const itemId = isDemoEnvironment()
    ? currentDataProvider().generateId("order-item")
    : `OSI-${createRequestUuid()}`;
  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("add_service_order_item", {
        p_id: itemId,
        p_service_order_id: order.id,
        p_catalog_item_id: catalogItem.id,
        p_planned_quantity: plannedQuantity,
        p_notes: notes,
      });
      if (error) throw error;
      await loadServiceOrderItems();
    } else {
      const newItem = {
        id: itemId,
        serviceOrderId: order.id,
        catalogItemId: catalogItem.id,
        sourceQuoteLineId: null,
        name: catalogItem.name,
        description: catalogItem.description || "",
        kind: catalogItem.kind,
        unit: catalogItem.unit,
        plannedQuantity,
        executedQuantity: 0,
        status: "pending",
        notes,
        costUnitPrice: catalogItem.costPrice,
        saleUnitPrice: catalogItem.price,
      };
      const updatedOrder = { ...order, serviceOrderItems: [...(order.serviceOrderItems || []), newItem] };
      orders = orders.map((item) => item.id === order.id ? updatedOrder : item);
      if (!await saveOrders(updatedOrder)) {
        orders = orders.map((item) => item.id === order.id ? order : item);
        return;
      }
    }
    elements.orderItemCatalogSelect.value = "";
    elements.orderItemPlannedQuantity.value = "1";
    elements.orderItemNotes.value = "";
    renderServiceOrderItems(orders.find((item) => item.id === order.id));
    announce(`Item "${catalogItem.name}" adicionado à OS.`);
  } catch (error) {
    console.error("Não foi possível adicionar o item à ordem de serviço.", error);
    announce(error.message || "Não foi possível adicionar o item à OS.");
  }
}

async function updateServiceOrderItem(button) {
  const card = button.closest("[data-order-item]");
  if (!card) return;
  const itemId = card.dataset.orderItem;
  const orderId = elements.orderDetailsForm.elements.id.value;
  const displayedOrder = orders.find((entry) => entry.id === orderId);
  if (!displayedOrder || !hasPermission("orders.edit")) return;
  if (displayedOrder.status === "concluida") {
    announce("Não é possível alterar itens de uma OS concluída.");
    return;
  }

  try {
    let order = displayedOrder;
    if (isDemoEnvironment()) {
      const persistedOrders = await runDemoProviderOperation(() =>
        currentDataProvider().readOrders({ company: displayedOrder.company }));
      order = persistedOrders.find((entry) => entry.id === displayedOrder.id);
      if (!order || order.status === "concluida") {
        announce("Não é possível alterar itens de uma OS concluída ou indisponível.");
        return;
      }
    }
    const item = (order.serviceOrderItems || []).find((entry) => entry.id === itemId);
    if (!item) {
      announce("Este item não está mais disponível nesta ordem.");
      return;
    }
    const latestOrder = orders.find((entry) => entry.id === order.id);
    if (!latestOrder || latestOrder.status === "concluida") {
      announce("Não é possível alterar itens de uma OS concluída ou indisponível.");
      return;
    }
    order = latestOrder;
    const currentItem = (order.serviceOrderItems || []).find((entry) => entry.id === itemId);
    if (!currentItem) {
      announce("Este item não está mais disponível nesta ordem.");
      return;
    }
    const status = card.querySelector("[data-item-status]").value;
    const quantity = status === "not_executed" || status === "pending"
      ? 0
      : Number(card.querySelector("[data-item-executed-quantity]").value);
    const notes = card.querySelector("[data-item-notes]").value.trim();
    if (!isValidItemQuantity(quantity, true) || (status === "completed" && quantity <= 0)) {
      announce("Informe uma quantidade executada maior que zero para concluir o item.");
      return;
    }
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("update_service_order_item", {
        p_id: currentItem.id,
        p_executed_quantity: quantity,
        p_status: status,
        p_notes: notes,
      });
      if (error) throw error;
      await loadServiceOrderItems();
    } else {
      const updatedItem = { ...currentItem, executedQuantity: quantity, status, notes };
      const updatedOrder = {
        ...order,
        serviceOrderItems: order.serviceOrderItems.map((entry) => entry.id === currentItem.id ? updatedItem : entry),
      };
      orders = orders.map((entry) => entry.id === order.id ? updatedOrder : entry);
      if (!await saveOrders(updatedOrder)) {
        orders = orders.map((entry) => entry.id === order.id ? order : entry);
        return;
      }
    }
    renderServiceOrderItems(orders.find((entry) => entry.id === order.id));
    announce(`Andamento do item "${currentItem.name}" salvo.`);
  } catch (error) {
    console.error("Não foi possível salvar o andamento do item da OS.", error);
    announce(error.message || "Não foi possível salvar o andamento do item.");
  }
}

async function deleteServiceOrderItem(button) {
  const card = button.closest("[data-order-item]");
  const order = orders.find((entry) => entry.id === elements.orderDetailsForm.elements.id.value);
  const item = order?.serviceOrderItems.find((entry) => entry.id === card?.dataset.orderItem);
  const canEditItems = order
    && hasPermission("orders.edit")
    && order.status !== "concluida"
    && !isQuoteRecord(order)
    && !generatedOrderForQuote(order.id)
    && hasCompanyAccess(order.company);
  if (!card || !item || !canEditItems) return;

  const plannedQuantity = Number(item.plannedQuantity) || 0;
  if (!window.confirm(`Remover "${item.name}" (${plannedQuantity} ${item.unit}) desta OS? A quantidade, o andamento e as observações deste item serão excluídos. O catálogo e o orçamento original não serão alterados.`)) return;

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("delete_service_order_item", { p_id: item.id });
      if (error) throw error;
      await loadServiceOrderItems();
    } else {
      const updatedOrder = {
        ...order,
        serviceOrderItems: order.serviceOrderItems.filter((entry) => entry.id !== item.id),
        ...(order.sourceQuoteId ? { quoteItemsMaterialized: true } : {}),
      };
      orders = orders.map((entry) => entry.id === order.id ? updatedOrder : entry);
      if (!await saveOrders(updatedOrder)) {
        orders = orders.map((entry) => entry.id === order.id ? order : entry);
        return;
      }
    }

    renderServiceOrderItems(orders.find((entry) => entry.id === order.id));
    announce(`Item "${item.name}" removido da OS.`);
  } catch (error) {
    console.error("Não foi possível remover o item da ordem de serviço.", error);
    announce(error.message || "Não foi possível remover o item da OS.");
  }
}

function renderOrderPhotoGallery(type) {
  const photos = orderPhotoDraft[type];
  const gallery = type === "arrival" ? elements.arrivalPhotoGrid : elements.exitPhotoGrid;
  const label = type === "arrival" ? "chegada" : "saída";
  const canRemove = hasPermission("orders.edit") || (type === "exit" && hasPermission("orders.complete"));
  gallery.innerHTML = photos.map((photo, index) => `<figure class="order-photo">
    <img src="${escapeHtml(photo)}" alt="Foto de ${label} ${index + 1}" />
    ${canRemove ? `<button type="button" data-remove-order-photo="${type}" data-photo-index="${index}" aria-label="Remover foto de ${label} ${index + 1}">×</button>` : ""}
  </figure>`).join("");
  gallery.hidden = photos.length === 0;
}

function renderCompletionOverrideHistory(orderId) {
  const entries = completionOverrides.filter((entry) => entry.serviceOrderId === orderId);
  const requirementLabels = {
    arrival_notes: "relato da chegada",
    work_performed: "relato do serviço executado",
    arrival_photos: "fotos de chegada",
    exit_photos: "fotos de saída",
  };
  elements.completionOverrideHistory.hidden = entries.length === 0;
  elements.completionOverrideList.innerHTML = entries.map((entry) => {
    const skipped = entry.skippedRequirements
      .map((requirement) => requirementLabels[requirement])
      .filter(Boolean);
    const skippedCopy = skipped.length
      ? `Itens ausentes: ${skipped.map(escapeHtml).join(", ")}.`
      : "Nenhum relato ou foto foi omitido.";
    const timestamp = new Date(entry.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    return `<article class="completion-override-entry">
      <div><strong>${escapeHtml(entry.actorName)}</strong><time datetime="${escapeHtml(entry.createdAt)}">${escapeHtml(timestamp)}</time></div>
      <p><strong>Justificativa:</strong> ${escapeHtml(entry.reason)}</p>
      <small>${skippedCopy}</small>
    </article>`;
  }).join("");
}

function openCompletionOverrideModal() {
  if (!canCompleteWithException()) {
    announce("Seu cargo ou usuário não tem permissão para concluir com exceção.");
    return;
  }
  const orderId = elements.orderDetailsForm.elements.id.value;
  const order = orders.find((item) => item.id === orderId);
  if (!order || order.status === "concluida") return;
  elements.completionOverrideForm.reset();
  elements.completionOverrideForm.elements.orderId.value = orderId;
  elements.completionOverrideModal.hidden = false;
  document.body.style.overflow = "hidden";
  elements.completionOverrideForm.elements.reason.focus();
}

function closeCompletionOverrideModal() {
  elements.completionOverrideModal.hidden = true;
  elements.completionOverrideForm.reset();
  document.body.style.overflow = elements.orderDetailsModal.hidden ? "" : "hidden";
  if (!elements.orderDetailsModal.hidden && !elements.completeOrderOverrideButton.hidden) {
    elements.completeOrderOverrideButton.focus();
  }
}

async function refreshCompletionOverrideHistory() {
  if (!isCloudEnvironment() || !hasPermission("orders.view")) return;
  const { data, error } = await supabaseClient
    .from("service_order_completion_overrides")
    .select("service_order_id,actor_name,reason,skipped_requirements,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  completionOverrides = data.map(completionOverrideFromCloud);
}

async function saveOrderDetails(markComplete = false, overrideReason = "", financialData = null) {
  const isOverride = Boolean(overrideReason);
  if (isOverride && (!markComplete || !canCompleteWithException())) {
    announce("Seu cargo ou usuário não tem permissão para concluir com exceção.");
    return false;
  }
  if (markComplete ? !hasPermission("orders.complete") : !hasPermission("orders.edit")) {
    announce("Seu cargo não permite esta alteração.");
    return false;
  }
  const form = elements.orderDetailsForm;
  if (!form.reportValidity()) return false;

  const formData = new FormData(form);
  const id = String(formData.get("id"));
  const currentOrder = orders.find((order) => order.id === id);
  if (!currentOrder) {
    announce("Esta ordem não está mais disponível. Atualize a página e tente novamente.");
    closeOrderDetails();
    return false;
  }
  if (generatedOrderForQuote(currentOrder.id)) {
    announce("Este orçamento já foi convertido e permanece somente para consulta.");
    return false;
  }

  const reason = overrideReason.trim();
  if (isOverride && reason.length < 10) {
    announce("Informe uma justificativa com pelo menos 10 caracteres.");
    return false;
  }

  const workPerformed = String(formData.get("workPerformed")).trim();
  const status = markComplete ? "concluida" : String(formData.get("status"));
  if (status === "concluida" && currentOrder.status !== "concluida" && !workPerformed && !isOverride) {
    announce("Descreva o serviço executado antes de concluir a ordem.");
    form.elements.workPerformed.focus();
    return false;
  }

  const updatedOrder = {
    ...currentOrder,
    client: hasPermission("orders.edit") ? String(formData.get("client")).trim() : currentOrder.client,
    clientId: hasPermission("orders.edit") ? clientIdFromForm(form, currentOrder.clientId) : currentOrder.clientId || null,
    service: hasPermission("orders.edit") ? String(formData.get("service")).trim() : currentOrder.service,
    serviceAddress: hasPermission("orders.edit") ? String(formData.get("serviceAddress") || "").trim() : currentOrder.serviceAddress || "",
    assignedTechnician: hasPermission("orders.edit") ? String(formData.get("assignedTechnician") || "").trim() : currentOrder.assignedTechnician || "",
    date: hasPermission("orders.edit") ? String(formData.get("date")) : currentOrder.date,
    value: hasPermission("orders.edit") ? Number(formData.get("value")) : currentOrder.value,
    company: hasPermission("orders.edit") ? normalizeCompany(formData.get("company")) : normalizeCompany(currentOrder.company),
    status,
    arrivalNotes: hasPermission("orders.edit") ? String(formData.get("arrivalNotes")).trim() : currentOrder.arrivalNotes,
    workPerformed,
    arrivalPhotos: hasPermission("orders.edit") ? [...orderPhotoDraft.arrival] : currentOrder.arrivalPhotos,
    exitPhotos: [...orderPhotoDraft.exit],
    completionOverrideReason: isOverride
      ? reason
      : status === "concluida" && currentOrder.status === "concluida"
        ? currentOrder.completionOverrideReason || ""
        : "",
  };
  if (!markComplete && currentOrder.status !== "concluida" && updatedOrder.status === "concluida") {
    openFinancialClosureModal(id, "", updatedOrder.value);
    return false;
  }
  const previousOrders = orders;
  orders = orders.map((order) => order.id === id ? updatedOrder : order);
  const alreadyCompleted = currentOrder.status === "concluida";
  if (!alreadyCompleted && !await saveOrders(updatedOrder)) {
    orders = previousOrders;
    return false;
  }

  let auditHistoryRefreshed = true;
  if (isOverride && !alreadyCompleted) {
    if (isDemoEnvironment()) {
      const skippedRequirements = [
        !updatedOrder.arrivalNotes.trim() ? "arrival_notes" : "",
        !updatedOrder.workPerformed.trim() ? "work_performed" : "",
        !updatedOrder.arrivalPhotos.length ? "arrival_photos" : "",
        !updatedOrder.exitPhotos.length ? "exit_photos" : "",
      ].filter(Boolean);
      const entry = {
        id: currentDataProvider().generateId("completion-override"),
        serviceOrderId: updatedOrder.id,
        company: updatedOrder.company,
        actorUserId: currentProfileUserId(),
        actorName: currentActorName(),
        reason,
        skippedRequirements,
        createdAt: new Date().toISOString(),
      };
      const nextOverrides = [entry, ...completionOverrides];
      auditHistoryRefreshed = await saveCollection(
        "completionOverrides",
        nextOverrides,
        "o histórico da exceção de conclusão",
        { record: entry, isUpdate: false },
      );
      if (auditHistoryRefreshed) completionOverrides = nextOverrides;
    } else {
      try {
        await refreshCompletionOverrideHistory();
      } catch (error) {
        auditHistoryRefreshed = false;
        console.error("A ordem foi concluída, mas o histórico de auditoria não pôde ser atualizado.", error);
      }
    }
  }

  let declarationResult = null;
  let workflowRefreshSucceeded = true;
  if (markComplete) {
    try {
      declarationResult = await saveFinancialClosure(updatedOrder, financialData);
    } catch (error) {
      console.error(`A ordem ${id} foi concluída operacionalmente, mas a declaração financeira não foi salva.`, error);
      renderOrders();
      announce(`A ordem ${id} foi concluída, mas a informação financeira não foi salva: ${error.message || "tente novamente."}`);
      return false;
    }

    if (isCloudEnvironment()) {
      workflowRefreshSucceeded = await refreshFinancialWorkflowData();
    } else {
      renderFinance();
    }
  }

  renderOrders();
  elements.financialClosureModal.hidden = true;
  pendingFinancialCompletion = null;
  if (isOverride && !elements.completionOverrideModal.hidden) closeCompletionOverrideModal();
  closeOrderDetails();
  if (!markComplete) {
    announce(`Alterações da ordem ${id} salvas.`);
    return true;
  }
  const financeStatusMessage = declarationResult.status === "pending"
    ? " A declaração financeira aguarda conferência; nenhum recebimento foi contabilizado."
    : declarationResult.existing
      ? " A situação financeira desta ordem já havia sido registrada."
      : " Os valores confirmados foram registrados no financeiro.";
  const refreshMessage = workflowRefreshSucceeded
    ? ""
    : " A informação foi salva, mas a atualização da tela falhou; atualize para carregar a conferência.";
  const overrideMessage = isOverride
    ? auditHistoryRefreshed
      ? " A justificativa da exceção foi registrada no histórico."
      : " A exceção foi registrada; atualize para carregar o histórico de auditoria."
    : "";
  announce(`Ordem ${id} concluída operacionalmente.${financeStatusMessage}${overrideMessage}${refreshMessage}`);
  return true;
}

function renderClientSelectors() {
  const canViewClients = hasPermission("clients.view");
  const nameCounts = new Map();
  clients.forEach((client) => {
    const key = client.name.toLocaleLowerCase("pt-BR");
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  document.querySelectorAll("[data-client-link-field]").forEach((field) => {
    field.hidden = !canViewClients;
  });
  document.querySelectorAll("[data-client-selector]").forEach((select) => {
    const selectedId = select.value;
    select.replaceChildren(new Option("Não vincular um cadastro", ""));
    if (canViewClients) {
      clients.forEach((client) => {
        const option = new Option(
          nameCounts.get(client.name.toLocaleLowerCase("pt-BR")) > 1
            ? `${client.name} — ${client.id}`
            : client.name,
          client.id,
        );
        select.add(option);
      });
    }
    select.value = canViewClients && clients.some((client) => client.id === selectedId) ? selectedId : "";
  });
}

function getDefaultPage() {
  return hasPermission("dashboard.view") ? "inicio"
    : hasPermission("orders.view") ? "ordens"
      : hasPermission("clients.view") ? "clientes"
        : hasPermission("catalog.view") ? "catalogo"
          : hasPermission("finance.view") ? "financeiro" : "equipe";
}

function canAccessPage(page) {
  const permissions = {
    inicio: "dashboard.view",
    ordens: "orders.view",
    agenda: "orders.view",
    orcamentos: "orders.view",
    clientes: "clients.view",
    catalogo: "catalog.view",
    financeiro: "finance.view",
  };
  if (page === "equipe") {
    return ["team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission);
  }
  return Boolean(permissions[page] && hasPermission(permissions[page]));
}

function navigateToInitialRoute() {
  if (routeClientProfileHash()) return;

  const knownPages = ["inicio", "ordens", "agenda", "orcamentos", "clientes", "catalogo", "equipe", "financeiro"];
  const requestedPage = window.location.hash.slice(1);
  const page = knownPages.includes(requestedPage) && canAccessPage(requestedPage)
    ? requestedPage
    : getDefaultPage();
  const link = document.querySelector(`.nav-link[data-page="${page}"]`);

  if (requestedPage !== page) replaceLocationHash(page);
  if (!navigateToPage(page, link)) {
    const defaultPage = getDefaultPage();
    replaceLocationHash(defaultPage);
    navigateToPage(defaultPage, document.querySelector(`.nav-link[data-page="${defaultPage}"]`));
  }
}

function replaceLocationHash(hash) {
  const url = new URL(window.location.href);
  url.hash = hash ? `#${hash}` : "";
  window.history.replaceState(null, "", url);
}

function clientProfileLinkMarkup(clientId, clientName, options = {}) {
  const label = options.label === undefined ? clientName : options.label;
  const plainText = String(label || "");
  const clientExists = Boolean(clientId && clients.some((client) => client.id === clientId));
  if (!hasPermission("clients.view") || !clientExists) {
    return options.compact ? "" : escapeHtml(plainText);
  }

  const accessibleName = options.accessibleName || `Abrir ficha central de ${clientName}`;
  const extraClass = options.className ? ` ${escapeHtml(options.className)}` : "";
  return `<a class="client-profile-link${extraClass}" href="#cliente/${encodeURIComponent(clientId)}" data-client-profile="${escapeHtml(clientId)}" aria-label="${escapeHtml(accessibleName)}" title="${escapeHtml(accessibleName)}">${escapeHtml(plainText)}</a>`;
}

function captureClientProfileReturnState() {
  const activeLink = document.querySelector('.nav-link[data-page][aria-current="page"]');
  const state = {
    page: activeLink ? activeLink.dataset.page : "clientes",
    hash: `#${activeLink ? activeLink.dataset.page : "clientes"}`,
    scrollY: window.scrollY,
    activeFilter,
    search: elements.search.value,
    clientSearch: elements.clientSearch.value,
    catalogSearch: elements.catalogSearch.value,
    financeMonth: elements.financeMonth.value,
    financeKind: elements.financeKindFilter.value,
    financeCompany: elements.financeCompanyFilter.value,
    agendaMonth: new Date(agendaMonth),
    agendaSelectedDate,
    activeTeamTab,
    openModalIds: Array.from(document.querySelectorAll(".modal-backdrop:not([hidden])"))
      .map((modal) => modal.id)
      .filter(Boolean),
    bodyOverflow: document.body.style.overflow,
    historyEntryCreated: false,
  };
  return state;
}

function restoreClientProfileReturnState() {
  const state = clientProfileReturnState;
  if (!state) return false;

  clientProfileReturnState = null;
  replaceLocationHash(state.hash.replace(/^#/, ""));

  const page = state.page || "clientes";
  const link = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (!navigateToPage(page, link)) {
    const defaultPage = getDefaultPage();
    navigateToPage(defaultPage, document.querySelector(`.nav-link[data-page="${defaultPage}"]`));
    return false;
  }

  activeFilter = state.activeFilter;
  elements.search.value = state.search;
  elements.clientSearch.value = state.clientSearch;
  elements.catalogSearch.value = state.catalogSearch;
  elements.financeMonth.value = state.financeMonth;
  elements.financeKindFilter.value = state.financeKind;
  elements.financeCompanyFilter.value = state.financeCompany;
  agendaMonth = new Date(state.agendaMonth);
  agendaSelectedDate = state.agendaSelectedDate;
  activeTeamTab = state.activeTeamTab;

  if (["inicio", "ordens", "orcamentos"].includes(page)) renderOrders();
  if (page === "agenda") renderAgenda();
  if (["inicio", "agenda"].includes(page)) loadWeatherForecast();
  if (page === "clientes") renderClients();
  if (page === "catalogo") renderCatalog();
  if (page === "financeiro") renderFinance();
  if (page === "equipe") {
    updateTeamTabs();
    renderTeam();
  }

  state.openModalIds.forEach((modalId) => {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = false;
  });
  document.body.style.overflow = state.bodyOverflow;
  window.setTimeout(() => window.scrollTo(0, state.scrollY), 0);
  return true;
}

function openClientProfile(clientId) {
  if (!hasPermission("clients.view")) {
    announce("Seu cargo não permite acessar a ficha de clientes.");
    return;
  }
  const client = clients.find((record) => record.id === clientId);
  if (!client) {
    announce("O cliente solicitado não está disponível.");
    return;
  }
  const hash = `#cliente/${encodeURIComponent(client.id)}`;
  if (activeClientProfileId === client.id) return;
  clientProfileReturnState = captureClientProfileReturnState();
  clientProfileReturnState.historyEntryCreated = window.location.hash !== hash;
  clientProfileReturnState.openModalIds.forEach((modalId) => {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
  });
  document.body.style.overflow = "";
  if (window.location.hash === hash) {
    navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'), client.id);
  } else {
    window.location.hash = hash;
  }
}

function routeClientProfileHash() {
  const match = /^#cliente\/(.+)$/.exec(window.location.hash);
  if (!match) return false;
  if (!hasPermission("clients.view")) {
    announce("Seu cargo não permite acessar a ficha de clientes.");
    const defaultPage = getDefaultPage();
    replaceLocationHash(defaultPage);
    navigateToPage(defaultPage, document.querySelector(`.nav-link[data-page="${defaultPage}"]`));
    return true;
  }

  let clientId;
  try {
    clientId = decodeURIComponent(match[1]);
  } catch {
    announce("O endereço da ficha do cliente é inválido.");
    replaceLocationHash("clientes");
    navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'));
    return true;
  }

  if (!clients.some((client) => client.id === clientId)) {
    announce("O cliente solicitado não está disponível.");
    replaceLocationHash("clientes");
    navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'));
    return true;
  }

  navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'), clientId);
  return true;
}

function handleClientProfileHashChange() {
  if (elements.appShell.hidden || routeClientProfileHash()) return;
  if (activeClientProfileId && clientProfileReturnState) {
    restoreClientProfileReturnState();
    return;
  }
  if (!activeClientProfileId) return;
  const requestedPage = window.location.hash.slice(1);
  const knownPages = ["inicio", "ordens", "agenda", "orcamentos", "clientes", "catalogo", "equipe", "financeiro"];
  const page = knownPages.includes(requestedPage) ? requestedPage : "clientes";
  const link = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (!navigateToPage(page, link)) {
    replaceLocationHash("clientes");
    navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'));
  }
}

function prepareClientFields(form, order = null) {
  const savedClientId = order && order.clientId ? order.clientId : "";
  const canViewClients = hasPermission("clients.view");
  const linkedClient = canViewClients ? clients.find((client) => client.id === savedClientId) : null;
  const clientId = canViewClients ? (linkedClient ? linkedClient.id : "") : savedClientId;
  const clientName = linkedClient ? linkedClient.name : order ? order.client : "";
  form.elements.client.value = clientName;
  form.elements.clientId.value = clientId;
  form.elements.client.dataset.linkedClientName = clientId ? clientName : "";
  form.elements.clientSelector.value = clientId;
}

function clientIdFromForm(form, existingClientId = null) {
  if (!hasPermission("clients.view")) {
    const submittedClientId = form.elements.clientId.value || null;
    return submittedClientId === (existingClientId || null) ? submittedClientId : null;
  }
  const selectedId = form.elements.clientSelector.value;
  return clients.some((client) => client.id === selectedId) ? selectedId : null;
}

function renderClients() {
  const query = elements.clientSearch.value.trim().toLocaleLowerCase("pt-BR");
  const visibleClients = clients.filter((client) => `${client.name} ${client.phone} ${client.email} ${client.address}`.toLocaleLowerCase("pt-BR").includes(query));

  elements.clientTable.innerHTML = visibleClients.map((client, index) => {
    const actions = [
      hasPermission("clients.edit") ? `<button class="row-action-text" type="button" data-edit-client="${escapeHtml(client.id)}">Editar</button>` : "",
      hasPermission("clients.delete") ? `<button class="row-action-text" type="button" data-delete-client="${escapeHtml(client.id)}">Excluir</button>` : "",
    ].filter(Boolean).join("");
    return `<tr>
    <td data-label="Cliente"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(client.name))}</span><span class="client-info"><strong>${clientProfileLinkMarkup(client.id, client.name)}</strong><small>${escapeHtml(client.id)}</small></span></div></td>
    <td data-label="Tipo"><span class="client-type ${client.kind === "pj" ? "type-pj" : "type-pf"}">${client.kind === "pj" ? "Pessoa jurídica" : "Pessoa física"}</span></td>
    <td data-label="Telefone">${client.phone ? escapeHtml(client.phone) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="E-mail">${client.email ? escapeHtml(client.email) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="Ações">${actions ? `<div class="module-row-actions">${actions}</div>` : '<span class="module-muted">Sem ações</span>'}</td>
  </tr>`;
  }).join("");

  elements.clientsEmpty.hidden = visibleClients.length > 0;
  elements.clientTable.closest("table").hidden = visibleClients.length === 0;
  document.querySelector("#clients-summary").textContent = `Mostrando ${visibleClients.length} ${visibleClients.length === 1 ? "cliente" : "clientes"}`;
  document.querySelector("#client-total").textContent = clients.length;
  document.querySelector("#client-individual-total").textContent = clients.filter((client) => client.kind === "pf").length;
  document.querySelector("#client-business-total").textContent = clients.filter((client) => client.kind === "pj").length;
  elements.homeClientsCount.textContent = clients.length;
  document.querySelector("#client-options").innerHTML = clients.map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("");
  renderClientSelectors();
  renderStats();
  if (activeClientProfileId) renderClientProfile(activeClientProfileId);
}

function renderClientProfile(clientId) {
  if (!hasPermission("clients.view")) {
    clearClientProfileData();
    return false;
  }
  const client = clients.find((record) => record.id === clientId);
  if (!client) {
    activeClientProfileId = null;
    elements.clientsDirectoryView.hidden = false;
    elements.clientProfileView.hidden = true;
    clearClientProfileData();
    return false;
  }

  elements.clientProfileName.textContent = client.name;
  elements.clientProfileId.textContent = client.id;
  elements.clientProfileKind.textContent = client.kind === "pj" ? "Pessoa jurídica" : "Pessoa física";
  elements.clientProfilePhone.textContent = client.phone || "Não informado";
  elements.clientProfileEmail.textContent = client.email || "Não informado";
  elements.clientProfileAddress.textContent = client.address || "Não informado";
  elements.clientProfileEdit.hidden = !hasPermission("clients.edit");
  elements.clientProfileNewQuote.hidden = !hasPermission("orders.create");
  elements.clientProfileNewOrder.hidden = !hasPermission("orders.create");

  const canViewOrders = hasPermission("orders.view");
  const linkedOrders = canViewOrders
    ? orders.filter((order) => order.clientId === client.id)
    : [];
  const quotes = linkedOrders
    .filter(isQuoteRecord)
    .sort((left, right) => String(right.date || "").localeCompare(String(left.date || "")));
  const serviceOrders = linkedOrders
    .filter((order) => !isQuoteRecord(order))
    .sort((left, right) => String(right.date || "").localeCompare(String(left.date || "")));

  elements.clientProfileOrderSummary.hidden = !canViewOrders;
  elements.clientProfileQuotesSection.hidden = !canViewOrders;
  elements.clientProfileOrdersSection.hidden = !canViewOrders;
  elements.clientProfileQuoteCount.textContent = String(quotes.length);
  elements.clientProfileOrderCount.textContent = String(serviceOrders.length);
  elements.clientProfileQuotesList.innerHTML = quotes.map((order) => {
    const editAction = order.status === "orcamento" && hasPermission("orders.edit")
      ? `<button class="row-action-text" type="button" data-client-edit-quote="${escapeHtml(order.id)}">Editar</button>`
      : "";
    return `<li class="client-profile-record">
      <button class="client-profile-record-main" type="button" data-client-open-quote="${escapeHtml(order.id)}" aria-label="Abrir orçamento ${escapeHtml(order.id)}">
        <span><strong>${escapeHtml(order.service || "Orçamento")}</strong><small>${escapeHtml(order.id)} · ${escapeHtml(formatDate(order.date))}${isApprovedQuote(order) ? " · Aprovado" : ""}</small></span>
        <strong>${formatCurrency(Number(order.value) || 0)}</strong>
      </button>
      ${editAction ? `<div class="module-row-actions">${editAction}</div>` : ""}
    </li>`;
  }).join("");
  elements.clientProfileOrdersList.innerHTML = serviceOrders.map((order) => `<li class="client-profile-record">
    <button class="client-profile-record-main" type="button" data-client-open-order="${escapeHtml(order.id)}" aria-label="Abrir ordem de serviço ${escapeHtml(order.id)}">
      <span><strong>${escapeHtml(order.service || "Ordem de serviço")}</strong><small>${escapeHtml(order.id)} · ${escapeHtml(formatDate(order.date))} · ${escapeHtml(statusLabels[order.status] || "Atendimento")}</small></span>
      <strong>${formatCurrency(Number(order.value) || 0)}</strong>
    </button>
  </li>`).join("");
  elements.clientProfileQuotesEmpty.hidden = quotes.length > 0;
  elements.clientProfileOrdersEmpty.hidden = serviceOrders.length > 0;

  const canViewFinance = hasPermission("finance.view");
  const linkedTransactions = canViewFinance
    ? financialTransactions
      .filter((transaction) => transaction.clientId === client.id)
      .sort((left, right) => String(right.date || "").localeCompare(String(left.date || "")))
    : [];
  const income = linkedTransactions
    .filter((transaction) => transaction.kind === "receita")
    .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
  const expenses = linkedTransactions
    .filter((transaction) => transaction.kind === "despesa")
    .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);

  elements.clientProfileFinanceSummary.hidden = !canViewFinance;
  elements.clientProfileFinanceSection.hidden = !canViewFinance;
  elements.clientProfileIncome.textContent = formatCurrency(income);
  elements.clientProfileExpenses.textContent = formatCurrency(expenses);
  elements.clientProfileBalance.textContent = formatCurrency(income - expenses);
  elements.clientProfileFinanceList.innerHTML = linkedTransactions.map((transaction) => {
    const editAction = hasPermission("finance.edit")
      ? `<button class="row-action-text" type="button" data-client-edit-finance="${escapeHtml(transaction.id)}">Editar</button>`
      : "";
    return `<li class="client-profile-record">
      <button class="client-profile-record-main" type="button" data-client-open-finance="${escapeHtml(transaction.id)}" aria-label="Abrir movimentação ${escapeHtml(transaction.id)}">
        <span><strong>${escapeHtml(transaction.description || "Movimentação")}</strong><small>${escapeHtml(transaction.id)} · ${escapeHtml(formatDate(transaction.date))} · ${transaction.kind === "despesa" ? "Despesa" : "Receita"}</small></span>
        <strong>${formatCurrency(Number(transaction.amount) || 0)}</strong>
      </button>
      ${editAction ? `<div class="module-row-actions">${editAction}</div>` : ""}
    </li>`;
  }).join("");
  elements.clientProfileFinanceEmpty.hidden = linkedTransactions.length > 0;
  return true;
}

function clearClientProfileData() {
  elements.clientProfileName.textContent = "";
  elements.clientProfileId.textContent = "";
  elements.clientProfileKind.textContent = "";
  elements.clientProfilePhone.textContent = "";
  elements.clientProfileEmail.textContent = "";
  elements.clientProfileAddress.textContent = "";
  elements.clientProfileQuoteCount.textContent = "0";
  elements.clientProfileOrderCount.textContent = "0";
  elements.clientProfileIncome.textContent = "";
  elements.clientProfileExpenses.textContent = "";
  elements.clientProfileBalance.textContent = "";
  elements.clientProfileQuotesList.replaceChildren();
  elements.clientProfileOrdersList.replaceChildren();
  elements.clientProfileFinanceList.replaceChildren();
  elements.clientProfileQuotesEmpty.hidden = true;
  elements.clientProfileOrdersEmpty.hidden = true;
  elements.clientProfileFinanceEmpty.hidden = true;
}

function renderCatalog() {
  const query = elements.catalogSearch.value.trim().toLocaleLowerCase("pt-BR");
  const canSeeFinancials = hasPermission("finance.view");
  const companyItems = catalogItems.filter((item) => item.company === activeCatalogCompany && hasCompanyAccess(item.company));
  const statisticItems = activeCatalogStatus === "todos"
    ? companyItems
    : companyItems.filter((item) => activeCatalogStatus === "ativos" ? item.isActive : !item.isActive);
  const visibleItems = companyItems.filter((item) => {
    const matchesType = activeCatalogFilter === "todos" || item.kind === activeCatalogFilter;
    const matchesStatus = activeCatalogStatus === "todos"
      || (activeCatalogStatus === "ativos" ? item.isActive : !item.isActive);
    const searchable = `${item.name} ${item.category} ${item.description} ${item.reference} ${item.unit}`.toLocaleLowerCase("pt-BR");
    return matchesType && matchesStatus && searchable.includes(query);
  });

  elements.catalogGrid.innerHTML = visibleItems.map((item) => {
    const itemType = {
      produto: "Produto / equipamento",
      material: "Material de instalação",
      servico: "Serviço",
    }[item.kind] || "Item";
    const thumbnail = item.image
      ? `<img class="catalog-thumbnail-image" src="${escapeHtml(item.image)}" alt="" loading="lazy" />`
      : `<span class="catalog-placeholder-icon">${catalogIcon(item)}</span>`;
    const actions = [
      hasPermission("catalog.edit") ? `<button class="row-action-text" type="button" data-edit-item="${escapeHtml(item.id)}">Editar</button>` : "",
      item.isActive && hasPermission("catalog.delete")
        ? `<button class="row-action-text" type="button" data-toggle-catalog-status="${escapeHtml(item.id)}" data-next-active="false">Inativar</button>`
        : !item.isActive && hasPermission("catalog.edit")
          ? `<button class="row-action-text" type="button" data-toggle-catalog-status="${escapeHtml(item.id)}" data-next-active="true">Reativar</button>`
          : "",
      isDeveloper()
        ? `<button class="row-action-text" type="button" data-delete-catalog-item="${escapeHtml(item.id)}">Excluir</button>`
        : "",
    ].filter(Boolean).join("");
    return `<article class="catalog-card${item.isActive ? "" : " catalog-card-inactive"}">
      <div class="catalog-thumbnail ${item.kind === "servico" ? "thumbnail-service" : "thumbnail-product"}">
        ${thumbnail}
        <span class="catalog-card-type">${escapeHtml(itemType)}</span>
        <span class="catalog-card-category">${escapeHtml(item.category)}</span>
      </div>
      <div class="catalog-card-content">
        <span class="catalog-card-id">${escapeHtml(item.id)}</span>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description || item.category)}</p>
        <div class="catalog-card-details">
          <span>${escapeHtml(companyLabel(item.company))}</span>
          <span>${item.isActive ? "Ativo" : "Inativo"} · ${escapeHtml(item.unit)}</span>
          ${item.reference ? `<span>Ref.: ${escapeHtml(item.reference)}</span>` : ""}
          ${item.tracksStock ? "<span>Controla estoque</span>" : ""}
        </div>
        <div class="catalog-card-footer">
          <div class="catalog-card-prices">
            ${canSeeFinancials ? `<span>Custo/un <strong>${escapeHtml(formatCurrency(item.costPrice))}</strong></span>` : ""}
            <span>Venda/un <strong>${escapeHtml(formatCurrency(item.price))}</strong></span>
          </div>
          ${actions ? `<div class="catalog-card-actions">${actions}</div>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");

  elements.catalogEmpty.hidden = visibleItems.length > 0;
  elements.catalogGrid.hidden = visibleItems.length === 0;
  document.querySelector("#catalog-summary").textContent = `Mostrando ${visibleItems.length} ${visibleItems.length === 1 ? "item" : "itens"}`;
  document.querySelector("#catalog-total").textContent = statisticItems.length;
  document.querySelector("#catalog-service-total").textContent = statisticItems.filter((item) => item.kind === "servico").length;
  document.querySelector("#catalog-product-total").textContent = statisticItems.filter((item) => item.kind === "produto").length;
  document.querySelector("#catalog-material-total").textContent = statisticItems.filter((item) => item.kind === "material").length;
  elements.homeCatalogCount.textContent = companyItems.filter((item) => item.isActive).length;
  renderCatalogOptions(activeCatalogCompany);
  renderStats();
}

function revealCatalogItem(item) {
  const query = elements.catalogSearch.value.trim().toLocaleLowerCase("pt-BR");
  const searchable = `${item.name} ${item.category} ${item.description} ${item.reference} ${item.unit}`.toLocaleLowerCase("pt-BR");
  const matchesType = activeCatalogFilter === "todos" || item.kind === activeCatalogFilter;
  const matchesStatus = activeCatalogStatus === "todos"
    || (activeCatalogStatus === "ativos" ? item.isActive : !item.isActive);
  if (activeCatalogCompany === item.company && matchesType && matchesStatus && searchable.includes(query)) return;

  activeCatalogCompany = item.company;
  activeCatalogFilter = "todos";
  activeCatalogStatus = "todos";
  elements.catalogCompanyFilter.value = item.company;
  elements.catalogSearch.value = "";
  document.querySelectorAll("[data-catalog-filter]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.catalogFilter === activeCatalogFilter);
  });
  document.querySelectorAll("[data-catalog-status]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.catalogStatus === activeCatalogStatus);
  });
}

function renderCatalogOptions(company) {
  const companyItems = catalogItems.filter((item) => item.company === company && item.isActive && hasCompanyAccess(item.company));
  document.querySelector("#service-options").innerHTML = companyItems
    .filter((item) => item.kind === "servico")
    .map((item) => `<option value="${escapeHtml(item.name)}"></option>`)
    .join("");
  elements.quoteCatalogOptions.innerHTML = companyItems
    .map((item) => `<option value="${escapeHtml(item.name)}"></option>`)
    .join("");
  renderQuoteCatalogSelectors(company);
}

function catalogItemOptionsMarkup(company, selectedId = "") {
  const items = catalogItems.filter((item) => item.company === company
    && hasCompanyAccess(item.company)
    && (item.isActive || item.id === selectedId));
  return `<option value="">Item manual (sem vínculo)</option>${items.map((item) =>
    `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.reference || item.id)}${item.isActive ? "" : " · Inativo"}</option>`
  ).join("")}`;
}

function renderQuoteCatalogSelectors(company) {
  elements.quoteItems.querySelectorAll("[data-quote-catalog-id]").forEach((select) => {
    const selectedItem = catalogItems.find((item) => item.id === select.value);
    const selectedId = selectedItem && selectedItem.company === company ? selectedItem.id : "";
    select.innerHTML = catalogItemOptionsMarkup(company, selectedId);
    select.value = selectedId;
    if (selectedId !== select.closest("[data-quote-item]").dataset.originalCatalogItemId) {
      select.closest("[data-quote-item]").dataset.catalogSelectionChanged = "true";
    }
  });
}

function canConfirmFinancialEntries() {
  return hasPermission("finance.view")
    && hasPermission("finance.create")
    && hasPermission("finance.edit");
}

function financialDeclarationStatusLabel(status) {
  return {
    pending: "Pendente de conferência",
    approved: "Aprovada",
    rejected: "Rejeitada",
  }[status] || "Indefinido";
}

function financialDeclaredStatusLabel(status) {
  return {
    paid_in_full: "Pagamento integral",
    partially_paid: "Pagamento parcial",
    unpaid: "Não realizado",
  }[status] || "Indefinido";
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function renderFinancialWorkflow() {
  const visibleDeclarations = financialDeclarations.filter((entry) => hasCompanyAccess(entry.company));
  const canReview = canConfirmFinancialEntries();
  elements.financialDeclarationsList.innerHTML = visibleDeclarations.map((entry) => {
    const actions = entry.status === "pending" && canReview
      ? `<button class="row-action-text" type="button" data-review-financial="${escapeHtml(entry.id)}" data-financial-decision="approved">Conferir</button><button class="row-action-text" type="button" data-review-financial="${escapeHtml(entry.id)}" data-financial-decision="rejected">Rejeitar</button>`
      : entry.status === "rejected"
        ? `<small>${escapeHtml(entry.rejectionReason)}</small>`
        : "";
    const reviewer = entry.reviewedByName
      ? `<small>Conferido por ${escapeHtml(entry.reviewedByName)} · ${escapeHtml(formatDateTime(entry.reviewedAt))}</small>`
      : "";
    const confirmedValues = entry.status === "approved"
      ? `<small>Confirmado: ${escapeHtml(formatCurrency(entry.confirmedReceivedAmount))} recebido · ${escapeHtml(formatCurrency(entry.confirmedBalanceAmount))} pendente</small><small>${escapeHtml(entry.confirmedPaymentMethod || "Sem recebimento")} · ${escapeHtml(entry.confirmedReceivedDate ? formatDate(entry.confirmedReceivedDate) : "—")}</small>`
      : "";
    return `<tr>
      <td data-label="Ordem"><strong>${escapeHtml(entry.serviceOrderReference)}</strong><small>${escapeHtml(financialDeclaredStatusLabel(entry.declaredStatus))}</small></td>
      <td data-label="Empresa">${escapeHtml(companyLabel(entry.company))}</td>
      <td data-label="Informado">${escapeHtml(formatCurrency(entry.declaredReceivedAmount))}<small>${escapeHtml(entry.declaredPaymentMethod || "Sem recebimento")}</small></td>
      <td data-label="Saldo declarado">${escapeHtml(formatCurrency(entry.declaredBalanceAmount))}<small>Vencimento: ${escapeHtml(entry.declaredDueDate ? formatDate(entry.declaredDueDate) : "—")}</small></td>
      <td data-label="Responsável / data">${escapeHtml(entry.reportedByName)}<small>${escapeHtml(formatDateTime(entry.reportedAt))}</small>${reviewer}${confirmedValues}</td>
      <td data-label="Status / ações"><span class="finance-review-status is-${escapeHtml(entry.status)}">${escapeHtml(financialDeclarationStatusLabel(entry.status))}</span><div class="module-row-actions">${actions || '<span class="module-muted">—</span>'}</div></td>
    </tr>`;
  }).join("");
  elements.financialDeclarationsTable.hidden = visibleDeclarations.length === 0;
  elements.financialDeclarationsEmpty.hidden = visibleDeclarations.length > 0;
  const pendingCount = visibleDeclarations.filter((entry) => entry.status === "pending").length;
  elements.financialDeclarationsSummary.textContent = pendingCount
    ? `${pendingCount} ${pendingCount === 1 ? "declaração aguarda" : "declarações aguardam"} conferência.`
    : `${visibleDeclarations.length} ${visibleDeclarations.length === 1 ? "declaração registrada" : "declarações registradas"}.`;

  const visibleReceivables = accountsReceivable.filter((entry) => hasCompanyAccess(entry.company));
  elements.receivablesList.innerHTML = visibleReceivables.map((entry) => {
    const paymentAction = Number(entry.balanceDue) > 0 && canReview
      ? `<button class="row-action-text" type="button" data-pay-receivable="${escapeHtml(entry.id)}">Registrar pagamento</button>`
      : '<span class="module-muted">—</span>';
    const status = Number(entry.balanceDue) === 0 ? "Quitada" : Number(entry.amountPaid) > 0 ? "Parcial" : "Em aberto";
    return `<tr>
      <td data-label="Vencimento">${escapeHtml(entry.dueDate ? formatDate(entry.dueDate) : "—")}</td>
      <td data-label="Ordem"><strong>${escapeHtml(entry.serviceOrderReference)}</strong></td>
      <td data-label="Empresa">${escapeHtml(companyLabel(entry.company))}</td>
      <td data-label="Valor total">${escapeHtml(formatCurrency(entry.totalAmount))}</td>
      <td data-label="Saldo">${escapeHtml(formatCurrency(entry.balanceDue))}</td>
      <td data-label="Status / ações"><span class="finance-review-status${entry.balanceDue > 0 ? " is-pending" : " is-approved"}">${status}</span><div class="module-row-actions">${paymentAction}</div></td>
    </tr>`;
  }).join("");
  elements.receivablesTable.hidden = visibleReceivables.length === 0;
  elements.receivablesEmpty.hidden = visibleReceivables.length > 0;
  const outstanding = visibleReceivables.filter((entry) => Number(entry.balanceDue) > 0);
  const outstandingCents = outstanding.reduce((total, entry) => total + Math.round(Number(entry.balanceDue) * 100), 0);
  elements.receivablesSummary.textContent = `${outstanding.length} ${outstanding.length === 1 ? "saldo pendente" : "saldos pendentes"} · ${formatCurrency(outstandingCents / 100)}`;

  const receivablesById = new Map(visibleReceivables.map((entry) => [entry.id, entry]));
  const visiblePayments = receivablePayments.filter((payment) => receivablesById.has(payment.receivableId));
  elements.receivablePaymentsList.innerHTML = visiblePayments.map((payment) => {
    const receivable = receivablesById.get(payment.receivableId);
    return `<tr>
      <td data-label="Data">${escapeHtml(formatDate(payment.paymentDate))}</td>
      <td data-label="Ordem">${escapeHtml(receivable.serviceOrderReference)}</td>
      <td data-label="Empresa">${escapeHtml(companyLabel(receivable.company))}</td>
      <td data-label="Forma">${escapeHtml(payment.paymentMethod)}</td>
      <td data-label="Responsável">${escapeHtml(payment.reportedByName)}</td>
      <td data-label="Valor" class="finance-amount is-income">${escapeHtml(formatCurrency(payment.amount))}</td>
    </tr>`;
  }).join("");
  elements.receivablePaymentsTable.hidden = visiblePayments.length === 0;
  elements.receivablePaymentsEmpty.hidden = visiblePayments.length > 0;
}

function updateFinancialClosureAmounts() {
  const form = elements.financialClosureForm;
  const totalCents = Math.max(0, Math.round(Number(form.elements.totalAmount.value || 0) * 100));
  const receivedField = form.elements.receivedAmount;
  const status = form.elements.status.value;
  const partialOption = form.elements.status.querySelector('option[value="partially_paid"]');
  partialOption.disabled = totalCents === 0;
  if (totalCents === 0 && status === "partially_paid") form.elements.status.value = "";
  if (form.elements.status.value === "paid_in_full") receivedField.value = (totalCents / 100).toFixed(2);
  if (form.elements.status.value === "unpaid") receivedField.value = "0.00";
  const receivedCents = Math.max(0, Math.round(Number(receivedField.value || 0) * 100));
  const balanceCents = Math.max(0, totalCents - receivedCents);
  form.elements.balanceAmount.value = (balanceCents / 100).toFixed(2);
  receivedField.disabled = form.elements.status.value === "paid_in_full" || form.elements.status.value === "unpaid";
  const hasReceipt = receivedCents > 0;
  form.elements.receivedDate.required = hasReceipt;
  form.elements.paymentMethod.required = hasReceipt;
  form.elements.receivedDate.disabled = !hasReceipt;
  form.elements.paymentMethod.disabled = !hasReceipt;
  form.elements.dueDate.required = balanceCents > 0;
  form.elements.dueDate.disabled = balanceCents === 0;
}

function openFinancialClosureModal(orderId, overrideReason = "", totalAmount = null) {
  const order = orders.find((entry) => entry.id === orderId);
  if (!order || !hasPermission("orders.complete")) {
    announce("Seu cargo não permite informar o encerramento financeiro desta ordem.");
    return;
  }
  if (!confirmIncompleteOrderItems(order)) return;
  const form = elements.financialClosureForm;
  form.reset();
  form.elements.orderId.value = order.id;
  form.elements.overrideReason.value = overrideReason;
  const amount = totalAmount !== null && totalAmount !== undefined && Number.isFinite(Number(totalAmount))
    ? Number(totalAmount)
    : Number(order.value);
  form.elements.totalAmount.value = amount.toFixed(2);
  form.elements.status.value = "";
  form.elements.receivedAmount.value = "";
  form.elements.balanceAmount.value = amount.toFixed(2);
  form.elements.dueDate.value = "";
  form.elements.receivedDate.value = "";
  form.elements.paymentMethod.value = "";
  form.elements.terms.value = "";
  form.elements.notes.value = "";
  pendingFinancialCompletion = { orderId: order.id, overrideReason };
  elements.financialClosureNotice.textContent = canConfirmFinancialEntries()
    ? "Com suas permissões financeiras, o recebimento informado será contabilizado e o saldo gerará uma conta a receber."
    : "Esta informação ficará pendente de conferência. Nenhum valor será contabilizado como recebido até a aprovação financeira.";
  document.querySelector("#financial-closure-title").textContent = order.status === "concluida"
    ? "Informar situação financeira"
    : "Situação do pagamento";
  elements.financialClosureModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.status.focus();
}

function closeFinancialClosureModal() {
  elements.financialClosureModal.hidden = true;
  elements.financialClosureForm.reset();
  pendingFinancialCompletion = null;
  document.body.style.overflow = elements.orderDetailsModal.hidden ? "" : "hidden";
}

function createRequestUuid() {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function currentActorName() {
  return currentProfile && (currentProfile.full_name || currentProfile.email)
    || currentAuthUser && currentAuthUser.email
    || "Usuário local";
}

async function persistLocalWorkflowCollections(collections) {
  const save = () => currentDataProvider().saveCollectionsAtomically(
    collections,
    isDemoEnvironment() ? { companyScope: demoCompanyScope() } : undefined,
  );
  return await (isDemoEnvironment() ? runDemoProviderOperation(save) : save());
}

function saveLegacyCollectionsAtomically(collections) {
  const previousValues = new Map();
  try {
    Object.keys(collections).forEach((key) => previousValues.set(key, window.localStorage.getItem(key)));
    Object.entries(collections).forEach(([key, records]) => {
      window.localStorage.setItem(key, JSON.stringify(records));
    });
  } catch (error) {
    previousValues.forEach((value, key) => {
      try {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      } catch (rollbackError) {
        console.error(`Não foi possível restaurar ${key} após falha ao salvar um encerramento financeiro.`, rollbackError);
      }
    });
    throw error;
  }
}

function postFinancialDeclarationLocally(declaration, nextTransactions, nextReceivables) {
  const receivedAmount = Number(declaration.confirmedReceivedAmount) || 0;
  const balanceAmount = Number(declaration.confirmedBalanceAmount) || 0;
  if (receivedAmount > 0) {
    const transactionId = isDemoEnvironment()
      ? createDemoRelatedId("financial-transaction", declaration.id)
      : `OS-DECL-${declaration.id}`;
    if (!nextTransactions.some((entry) => entry.id === transactionId)) {
      nextTransactions.push(normalizeFinanceTransaction({
        id: transactionId,
        kind: "receita",
        description: `Recebimento inicial OS ${declaration.serviceOrderReference}`,
        category: "Serviço",
        amount: receivedAmount,
        company: declaration.company,
        date: declaration.confirmedReceivedDate,
        serviceOrderId: declaration.serviceOrderId,
        clientId: declaration.clientId || null,
      }));
    }
  }
  if (balanceAmount > 0 && !nextReceivables.some((entry) => entry.declarationId === declaration.id)) {
    nextReceivables.push({
      id: isDemoEnvironment()
        ? createDemoRelatedId("receivable", declaration.id)
        : `AR-${declaration.id}`,
      declarationId: declaration.id,
      serviceOrderId: declaration.serviceOrderId,
      serviceOrderReference: declaration.serviceOrderReference,
      clientId: declaration.clientId || null,
      company: declaration.company,
      totalAmount: declaration.totalAmount,
      initialReceivedAmount: receivedAmount,
      amountPaid: 0,
      balanceDue: balanceAmount,
      dueDate: declaration.confirmedDueDate,
      terms: declaration.declaredTerms || "",
      status: receivedAmount > 0 ? "partial" : "open",
      createdAt: new Date().toISOString(),
    });
  }
}

async function saveFinancialClosure(order, financialData) {
  if (!financialData) throw new Error("Informe a situação financeira da ordem.");
  if (isCloudEnvironment()) {
    const { data, error } = await supabaseClient.rpc("submit_service_order_financial_declaration", {
      p_service_order_id: order.id,
      p_declared_status: financialData.status,
      p_received_amount: financialData.receivedAmount,
      p_received_date: financialData.receivedDate || null,
      p_payment_method: financialData.paymentMethod || "",
      p_due_date: financialData.dueDate || null,
      p_terms: financialData.terms || "",
      p_notes: financialData.notes || "",
    });
    if (error) throw error;
    if (!data || !data.status) throw new Error("O banco não confirmou o estado da declaração financeira.");
    return { id: String(data.id), status: data.status, existing: data.existing === true };
  }

  const existing = financialDeclarations.find((entry) => (
    entry.serviceOrderId === order.id && (entry.status === "pending" || entry.status === "approved")
  ));
  if (existing) return { id: existing.id, status: existing.status, existing: true };

  const totalCents = Math.round(Number(order.value) * 100);
  const receivedCents = Math.round(Number(financialData.receivedAmount) * 100);
  if (!["paid_in_full", "partially_paid", "unpaid"].includes(financialData.status)
    || receivedCents < 0
    || receivedCents > totalCents
    || (financialData.status === "paid_in_full" && receivedCents !== totalCents)
    || (financialData.status === "partially_paid" && (receivedCents === 0 || receivedCents === totalCents))
    || (financialData.status === "unpaid" && receivedCents !== 0)) {
    throw new Error("A situação informada não corresponde aos valores recebidos e pendentes.");
  }
  const balanceCents = totalCents - receivedCents;
  if (receivedCents > 0 && (!financialData.receivedDate || !financialData.paymentMethod.trim())) {
    throw new Error("Informe a data e a forma de pagamento do valor recebido.");
  }
  if (balanceCents > 0 && !financialData.dueDate) {
    throw new Error("Informe a previsão de pagamento do saldo.");
  }

  const now = new Date().toISOString();
  const id = isDemoEnvironment()
    ? currentDataProvider().generateId("declaration")
    : `DECL-${Date.now()}-${createRequestUuid()}`;
  const actor = currentActorName();
  const canConfirm = canConfirmFinancialEntries() && hasCompanyAccess(order.company);
  const declaration = {
    id,
    serviceOrderId: order.id,
    serviceOrderReference: order.id,
    clientId: order.clientId || null,
    company: normalizeCompany(order.company),
    totalAmount: totalCents / 100,
    declaredStatus: financialData.status,
    declaredReceivedAmount: receivedCents / 100,
    declaredBalanceAmount: balanceCents / 100,
    declaredReceivedDate: receivedCents > 0 ? financialData.receivedDate : "",
    declaredPaymentMethod: receivedCents > 0 ? financialData.paymentMethod.trim() : "",
    declaredDueDate: balanceCents > 0 ? financialData.dueDate : "",
    declaredTerms: financialData.terms || "",
    declaredNotes: financialData.notes || "",
    status: canConfirm ? "approved" : "pending",
    reportedByName: actor,
    reportedAt: now,
    reviewedByName: canConfirm ? actor : "",
    reviewedAt: canConfirm ? now : "",
    rejectionReason: "",
    confirmedReceivedAmount: canConfirm ? receivedCents / 100 : null,
    confirmedBalanceAmount: canConfirm ? balanceCents / 100 : null,
    confirmedReceivedDate: canConfirm && receivedCents > 0 ? financialData.receivedDate : "",
    confirmedPaymentMethod: canConfirm && receivedCents > 0 ? financialData.paymentMethod.trim() : "",
    confirmedDueDate: canConfirm && balanceCents > 0 ? financialData.dueDate : "",
  };
  if (isDemoEnvironment() && !canConfirm) {
    const result = await runDemoProviderOperation(() =>
      currentDataProvider().submitPendingFinancialDeclaration(declaration, demoCompanyScope()));
    if (!result.existing && hasPermission("finance.view")) {
      financialDeclarations = [...financialDeclarations, declaration];
    }
    return result;
  }
  const nextDeclarations = [...financialDeclarations, declaration];
  const nextTransactions = [...financialTransactions];
  const nextReceivables = [...accountsReceivable];
  if (canConfirm) postFinancialDeclarationLocally(declaration, nextTransactions, nextReceivables);
  await persistLocalWorkflowCollections({
    [FINANCIAL_DECLARATIONS_STORAGE_KEY]: nextDeclarations,
    [RECEIVABLES_STORAGE_KEY]: nextReceivables,
    [FINANCE_STORAGE_KEY]: nextTransactions,
  });
  financialDeclarations = nextDeclarations;
  financialTransactions = nextTransactions;
  accountsReceivable = nextReceivables;
  return { id, status: declaration.status, existing: false };
}

async function refreshFinancialWorkflowData() {
  if (!isCloudEnvironment()) {
    renderFinance();
    return true;
  }
  try {
    await loadCloudData(currentAuthUser);
    return true;
  } catch (error) {
    console.error("A operação financeira foi salva, mas não foi possível atualizar a conferência.", error);
    return false;
  }
}

function updateFinancialReviewBalance() {
  const form = elements.financialReviewForm;
  const totalCents = Math.round(Number(form.dataset.totalAmount || 0) * 100);
  const receivedCents = Math.max(0, Math.round(Number(form.elements.confirmedReceivedAmount.value || 0) * 100));
  form.elements.confirmedBalanceAmount.value = (Math.max(0, totalCents - receivedCents) / 100).toFixed(2);
  const hasReceipt = receivedCents > 0;
  form.elements.confirmedReceivedDate.required = hasReceipt;
  form.elements.confirmedPaymentMethod.required = hasReceipt;
  form.elements.confirmedReceivedDate.disabled = !hasReceipt;
  form.elements.confirmedPaymentMethod.disabled = !hasReceipt;
  const hasBalance = receivedCents < totalCents;
  form.elements.confirmedDueDate.required = hasBalance;
  form.elements.confirmedDueDate.disabled = !hasBalance;
}

function openFinancialReviewModal(declarationId, decision) {
  if (!canConfirmFinancialEntries()) {
    announce("Seu cargo não tem as permissões financeiras necessárias para conferir declarações.");
    return;
  }
  const declaration = financialDeclarations.find((entry) => entry.id === declarationId);
  if (!declaration || declaration.status !== "pending" || !hasCompanyAccess(declaration.company)) {
    announce("Esta declaração não está mais disponível para conferência.");
    return;
  }
  const form = elements.financialReviewForm;
  form.reset();
  form.elements.declarationId.value = declaration.id;
  form.dataset.totalAmount = String(declaration.totalAmount);
  form.elements.confirmedReceivedAmount.value = Number(declaration.declaredReceivedAmount).toFixed(2);
  form.elements.confirmedReceivedDate.value = declaration.declaredReceivedDate || "";
  form.elements.confirmedPaymentMethod.value = declaration.declaredPaymentMethod || "";
  form.elements.confirmedDueDate.value = declaration.declaredDueDate || "";
  const details = [
    `Ordem: ${declaration.serviceOrderReference} · ${companyLabel(declaration.company)}`,
    `Situação declarada: ${financialDeclaredStatusLabel(declaration.declaredStatus)}`,
    `Valor total: ${formatCurrency(declaration.totalAmount)}`,
    `Recebido declarado: ${formatCurrency(declaration.declaredReceivedAmount)} · ${declaration.declaredPaymentMethod || "sem pagamento informado"}`,
    `Saldo declarado: ${formatCurrency(declaration.declaredBalanceAmount)} · vencimento ${declaration.declaredDueDate ? formatDate(declaration.declaredDueDate) : "—"}`,
    `Informado por ${declaration.reportedByName} em ${formatDateTime(declaration.reportedAt)}`,
    declaration.declaredTerms ? `Condições: ${declaration.declaredTerms}` : "",
    declaration.declaredNotes ? `Observações: ${declaration.declaredNotes}` : "",
  ].filter(Boolean);
  elements.financialReviewSummary.textContent = details.join("\n");
  financialReviewDecision = decision;
  const isRejecting = decision === "rejected";
  elements.financialReviewApprovalFields.hidden = isRejecting;
  elements.financialReviewRejectionField.hidden = !isRejecting;
  elements.financialReviewApprovalButton.hidden = isRejecting;
  elements.financialReviewRejectionButton.hidden = !isRejecting;
  elements.financialReviewForm.elements.rejectionReason.required = isRejecting;
  document.querySelector("#financial-review-title").textContent = isRejecting ? "Rejeitar declaração" : "Conferir declaração";
  document.querySelector("#financial-review-copy").textContent = isRejecting
    ? "Informe o motivo. A declaração original permanecerá no histórico."
    : "Confirme ou ajuste os valores antes de contabilizar o recebimento.";
  updateFinancialReviewBalance();
  elements.financialReviewModal.hidden = false;
  document.body.style.overflow = "hidden";
  if (isRejecting) elements.financialReviewForm.elements.rejectionReason.focus();
  else elements.financialReviewForm.elements.confirmedReceivedAmount.focus();
}

function closeFinancialReviewModal() {
  elements.financialReviewModal.hidden = true;
  elements.financialReviewForm.reset();
  document.body.style.overflow = "";
}

async function saveFinancialReview(decision) {
  if (!canConfirmFinancialEntries()) {
    announce("Seu cargo não tem as permissões financeiras necessárias para conferir declarações.");
    return false;
  }
  const form = elements.financialReviewForm;
  if (decision !== financialReviewDecision) return false;
  const declaration = financialDeclarations.find((entry) => entry.id === form.elements.declarationId.value);
  if (!declaration || declaration.status !== "pending") {
    announce("Esta declaração já foi conferida ou não está mais disponível.");
    closeFinancialReviewModal();
    return false;
  }
  if (!hasCompanyAccess(declaration.company)) {
    announce("Seu usuário não tem acesso à empresa desta declaração.");
    return false;
  }
  if (decision === "rejected" && !form.elements.rejectionReason.reportValidity()) return false;
  if (decision === "approved" && !form.reportValidity()) return false;

  const rejectionReason = String(form.elements.rejectionReason.value || "").trim();
  const receivedCents = Math.round(Number(form.elements.confirmedReceivedAmount.value || 0) * 100);
  const totalCents = Math.round(Number(declaration.totalAmount) * 100);
  if (decision === "approved" && (
    receivedCents < 0
    || receivedCents > totalCents
    || (receivedCents > 0 && (!form.elements.confirmedReceivedDate.value || !form.elements.confirmedPaymentMethod.value.trim()))
    || (receivedCents < totalCents && !form.elements.confirmedDueDate.value)
  )) {
    announce("Confira os valores, a data e a forma de pagamento antes de aprovar.");
    return false;
  }

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("review_service_order_financial_declaration", {
        p_declaration_id: declaration.id,
        p_decision: decision,
        p_confirmed_received_amount: decision === "approved" ? receivedCents / 100 : null,
        p_confirmed_received_date: decision === "approved" && receivedCents > 0 ? form.elements.confirmedReceivedDate.value : null,
        p_confirmed_payment_method: decision === "approved" && receivedCents > 0 ? form.elements.confirmedPaymentMethod.value.trim() : "",
        p_confirmed_due_date: decision === "approved" && receivedCents < totalCents ? form.elements.confirmedDueDate.value : null,
        p_rejection_reason: decision === "rejected" ? rejectionReason : "",
      });
      if (error) throw error;
    } else {
      const now = new Date().toISOString();
      const actor = currentActorName();
      const reviewed = {
        ...declaration,
        status: decision,
        reviewedByName: actor,
        reviewedAt: now,
        rejectionReason: decision === "rejected" ? rejectionReason : "",
        confirmedReceivedAmount: decision === "approved" ? receivedCents / 100 : null,
        confirmedBalanceAmount: decision === "approved" ? (totalCents - receivedCents) / 100 : null,
        confirmedReceivedDate: decision === "approved" && receivedCents > 0 ? form.elements.confirmedReceivedDate.value : "",
        confirmedPaymentMethod: decision === "approved" && receivedCents > 0 ? form.elements.confirmedPaymentMethod.value.trim() : "",
        confirmedDueDate: decision === "approved" && receivedCents < totalCents ? form.elements.confirmedDueDate.value : "",
      };
      const nextDeclarations = financialDeclarations.map((entry) => entry.id === declaration.id ? reviewed : entry);
      const nextTransactions = [...financialTransactions];
      const nextReceivables = [...accountsReceivable];
      if (decision === "approved") postFinancialDeclarationLocally(reviewed, nextTransactions, nextReceivables);
      await persistLocalWorkflowCollections({
        [FINANCIAL_DECLARATIONS_STORAGE_KEY]: nextDeclarations,
        [RECEIVABLES_STORAGE_KEY]: nextReceivables,
        [FINANCE_STORAGE_KEY]: nextTransactions,
      });
      financialDeclarations = nextDeclarations;
      financialTransactions = nextTransactions;
      accountsReceivable = nextReceivables;
    }
  } catch (error) {
    console.error("Não foi possível concluir a conferência financeira.", error);
    announce(error.message || "Não foi possível salvar a conferência financeira.");
    return false;
  }

  closeFinancialReviewModal();
  const refreshed = await refreshFinancialWorkflowData();
  announce(`${decision === "approved" ? "Declaração aprovada e valores contabilizados." : "Declaração rejeitada; os dados originais foram preservados."}${refreshed ? "" : " Atualize a página para carregar os dados atualizados."}`);
  return true;
}

function openReceivablePaymentModal(receivableId) {
  if (!canConfirmFinancialEntries()) {
    announce("Seu cargo não tem as permissões financeiras necessárias para registrar pagamentos.");
    return;
  }
  const receivable = accountsReceivable.find((entry) => entry.id === receivableId);
  if (!receivable || Number(receivable.balanceDue) <= 0 || !hasCompanyAccess(receivable.company)) {
    announce("Esta conta não tem saldo disponível para receber pagamentos.");
    return;
  }
  const form = elements.receivablePaymentForm;
  form.reset();
  form.elements.receivableId.value = receivable.id;
  form.elements.requestId.value = isDemoEnvironment()
    ? currentDataProvider().generateId("request")
    : createRequestUuid();
  form.elements.amount.max = Number(receivable.balanceDue).toFixed(2);
  form.elements.amount.value = Number(receivable.balanceDue).toFixed(2);
  form.elements.paymentDate.value = todayDateValue();
  document.querySelector("#receivable-payment-copy").textContent = `Ordem ${receivable.serviceOrderReference} · saldo atual ${formatCurrency(receivable.balanceDue)}.`;
  elements.receivablePaymentModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.amount.focus();
}

function closeReceivablePaymentModal() {
  elements.receivablePaymentModal.hidden = true;
  elements.receivablePaymentForm.reset();
  document.body.style.overflow = "";
}

async function saveReceivablePayment() {
  if (!canConfirmFinancialEntries()) {
    announce("Seu cargo não tem as permissões financeiras necessárias para registrar pagamentos.");
    return false;
  }
  const form = elements.receivablePaymentForm;
  if (!form.reportValidity()) return false;
  const receivable = accountsReceivable.find((entry) => entry.id === form.elements.receivableId.value);
  if (!receivable || !hasCompanyAccess(receivable.company)) {
    announce("Esta conta não está mais disponível para pagamento.");
    return false;
  }
  const amountCents = Math.round(Number(form.elements.amount.value) * 100);
  const balanceCents = Math.round(Number(receivable.balanceDue) * 100);
  if (amountCents <= 0 || amountCents > balanceCents) {
    announce("O pagamento deve ser maior que zero e não pode exceder o saldo.");
    return false;
  }
  const paymentDate = form.elements.paymentDate.value;
  const paymentMethod = String(form.elements.paymentMethod.value).trim();
  const notes = String(form.elements.notes.value || "").trim();
  const requestId = form.elements.requestId.value;

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("record_accounts_receivable_payment", {
        p_receivable_id: receivable.id,
        p_request_id: requestId,
        p_amount: amountCents / 100,
        p_payment_date: paymentDate,
        p_payment_method: paymentMethod,
        p_notes: notes,
      });
      if (error) throw error;
    } else {
      const existing = receivablePayments.find((payment) => payment.requestId === requestId);
      if (!existing) {
        const paymentId = isDemoEnvironment()
          ? createDemoRelatedId("payment", requestId)
          : `PAY-${requestId}`;
        const remainingCents = balanceCents - amountCents;
        const nextReceivables = accountsReceivable.map((entry) => entry.id === receivable.id
          ? {
            ...entry,
            amountPaid: Number(entry.amountPaid) + amountCents / 100,
            balanceDue: remainingCents / 100,
            status: remainingCents === 0 ? "paid" : "partial",
          }
          : entry);
        const payment = {
          id: paymentId,
          requestId,
          receivableId: receivable.id,
          ...(isDemoEnvironment() ? { company: receivable.company } : {}),
          amount: amountCents / 100,
          paymentDate,
          paymentMethod,
          notes,
          reportedByName: currentActorName(),
          createdAt: new Date().toISOString(),
        };
        const nextPayments = [...receivablePayments, payment];
        const nextTransactions = [...financialTransactions, normalizeFinanceTransaction({
          id: isDemoEnvironment()
            ? createDemoRelatedId("financial-transaction", paymentId)
            : `OS-PAY-${paymentId}`,
          kind: "receita",
          description: `Pagamento de saldo OS ${receivable.serviceOrderReference}`,
          category: "Serviço",
          amount: amountCents / 100,
          company: receivable.company,
          date: paymentDate,
          serviceOrderId: receivable.serviceOrderId,
          clientId: receivable.clientId || null,
        })];
        await persistLocalWorkflowCollections({
          [RECEIVABLES_STORAGE_KEY]: nextReceivables,
          [RECEIVABLE_PAYMENTS_STORAGE_KEY]: nextPayments,
          [FINANCE_STORAGE_KEY]: nextTransactions,
        });
        accountsReceivable = nextReceivables;
        receivablePayments = nextPayments;
        financialTransactions = nextTransactions;
      }
    }
  } catch (error) {
    console.error("Não foi possível registrar o pagamento da conta a receber.", error);
    announce(error.message || "Não foi possível registrar o pagamento.");
    return false;
  }

  closeReceivablePaymentModal();
  const refreshed = await refreshFinancialWorkflowData();
  announce(`Pagamento registrado como receita recebida.${refreshed ? "" : " Atualize a página para carregar os dados atualizados."}`);
  return true;
}

function renderFinance() {
  const selectedMonth = elements.financeMonth.value;
  const monthTransactions = financialTransactions.filter((transaction) => !selectedMonth || transaction.date.startsWith(selectedMonth));
  const visibleTransactions = monthTransactions.filter((transaction) =>
    (elements.financeKindFilter.value === "todos" || transaction.kind === elements.financeKindFilter.value)
    && (elements.financeCompanyFilter.value === "todas" || financeTransactionCompany(transaction) === elements.financeCompanyFilter.value));
  [COMPANY_CENOURA_TECH, COMPANY_ACEGUA_SECURITY].forEach((company) => {
    const summary = document.querySelector(`[data-company-summary="${company}"]`);
    summary.hidden = !hasCompanyAccess(company);
    if (!hasCompanyAccess(company)) return;
    const companyTransactions = monthTransactions.filter((transaction) => financeTransactionCompany(transaction) === company);
    const incomeCents = companyTransactions
      .filter((transaction) => transaction.kind === "receita")
      .reduce((total, transaction) => total + Math.round(Number(transaction.amount || 0) * 100), 0);
    const expenseCents = companyTransactions
      .filter((transaction) => transaction.kind === "despesa")
      .reduce((total, transaction) => total + Math.round(Number(transaction.amount || 0) * 100), 0);
    const prefix = company === COMPANY_CENOURA_TECH ? "Cenoura" : "Acegua";
    const incomeElement = elements[`finance${prefix}Income`];
    const expenseElement = elements[`finance${prefix}Expenses`];
    const balanceElement = elements[`finance${prefix}Balance`];
    const balanceCents = incomeCents - expenseCents;
    incomeElement.textContent = formatCurrency(incomeCents / 100);
    expenseElement.textContent = formatCurrency(expenseCents / 100);
    balanceElement.textContent = formatCurrency(balanceCents / 100);
    balanceElement.classList.toggle("finance-balance-negative", balanceCents < 0);
  });
  elements.financeTransactionCount.textContent = `${visibleTransactions.length} ${visibleTransactions.length === 1 ? "lançamento" : "lançamentos"} no período`;
  elements.financeTable.innerHTML = visibleTransactions.map((transaction) => {
    const linkedOrder = hasPermission("orders.view")
      ? orders.find((order) => order.id === transaction.serviceOrderId)
      : null;
    const orderClientId = linkedOrder
      && linkedOrder.clientId
      && (!transaction.clientId || transaction.clientId === linkedOrder.clientId)
      ? linkedOrder.clientId
      : null;
    const orderLabel = linkedOrder
      ? `<span>${clientProfileLinkMarkup(orderClientId, linkedOrder.client)}</span><small>${escapeHtml(linkedOrder.id)}</small>`
      : '<span class="module-muted">—</span>';
    const managedPosting = transaction.id.startsWith("OS-DECL-") || transaction.id.startsWith("OS-PAY-");
    const actions = managedPosting
      ? '<span class="module-muted">Automático</span>'
      : [
        hasPermission("finance.edit") ? `<button class="row-action-text" type="button" data-edit-transaction="${escapeHtml(transaction.id)}">Editar</button>` : "",
        hasPermission("finance.delete") ? `<button class="row-action-text" type="button" data-delete-transaction="${escapeHtml(transaction.id)}">Excluir</button>` : "",
      ].filter(Boolean).join("");
    const kindLabel = transaction.kind === "receita" ? "Receita recebida" : "Despesa";
    const company = financeTransactionCompany(transaction);
    return `<tr>
      <td data-label="Data">${escapeHtml(formatDate(transaction.date))}</td>
      <td data-label="Tipo"><span class="finance-kind ${transaction.kind === "receita" ? "finance-kind-income" : "finance-kind-expense"}">${kindLabel}</span></td>
      <td data-label="Empresa"><span class="finance-company-badge">${escapeHtml(companyLabel(company))}</span></td>
      <td data-label="Descrição / categoria"><strong class="finance-description">${escapeHtml(transaction.description)}</strong><small class="finance-category">${escapeHtml(transaction.category)}</small></td>
      <td data-label="Ordem"><span class="finance-order-cell">${orderLabel}</span></td>
      <td data-label="Valor" class="finance-amount ${transaction.kind === "receita" ? "is-income" : "is-expense"}">${transaction.kind === "receita" ? "+" : "−"}${escapeHtml(formatCurrency(Number(transaction.amount)))}</td>
      <td data-label="Ações"><div class="module-row-actions">${actions || '<span class="module-muted">—</span>'}</div></td>
    </tr>`;
  }).join("");

  elements.financeEmpty.hidden = visibleTransactions.length > 0;
  elements.financeTableElement.hidden = visibleTransactions.length === 0;
  renderFinancialWorkflow();
}

function renderFinanceOrderOptions(selectedId = "") {
  elements.financeOrderField.hidden = !hasPermission("orders.view");
  const availableOrders = orders.filter((order) => order.status !== "orcamento" || order.id === selectedId);
  elements.financeOrderSelect.innerHTML = '<option value="">Não vincular</option>' + availableOrders.map((order) =>
    `<option value="${escapeHtml(order.id)}">${escapeHtml(order.client)} — ${escapeHtml(order.service)} (${escapeHtml(order.id)})</option>`,
  ).join("");
  elements.financeOrderSelect.value = selectedId;
}

function updateFinanceCompanyFromOrder() {
  const selectedOrder = orders.find((order) => order.id === elements.financeOrderSelect.value);
  const transaction = financialTransactions.find((record) => record.id === elements.financeForm.elements.id.value);
  if (selectedOrder) {
    elements.financeCompanySelect.value = normalizeCompany(selectedOrder.company);
    elements.financeCompanySelect.disabled = true;
    const shouldUseOrderClient = selectedOrder.clientId
      && (!transaction || transaction.serviceOrderId !== selectedOrder.id);
    if (shouldUseOrderClient) {
      if (hasPermission("clients.view") && clients.some((client) => client.id === selectedOrder.clientId)) {
        elements.financeClientSelect.value = selectedOrder.clientId;
      }
      elements.financeClientSelect.disabled = true;
    } else {
      elements.financeClientSelect.disabled = false;
    }
    return;
  }
  elements.financeClientSelect.disabled = false;
  elements.financeCompanySelect.disabled = Boolean(
    transaction && transaction.serviceOrderId && !hasPermission("orders.view"),
  );
}

function openFinanceModal(transaction = null, readOnly = false) {
  if (transaction
    ? !hasPermission(readOnly ? "finance.view" : "finance.edit")
    : !hasPermission("finance.create")) return;
  const form = elements.financeForm;
  financeModalReadOnly = readOnly;
  form.querySelectorAll("input, select, textarea, button:not([data-close-modal])")
    .forEach((control) => { control.disabled = false; });
  form.reset();
  form.elements.id.value = transaction ? transaction.id : "";
  form.elements.kind.value = transaction ? transaction.kind : "receita";
  form.elements.date.value = transaction ? transaction.date : todayDateValue();
  form.elements.description.value = transaction ? transaction.description : "";
  form.elements.category.value = transaction ? transaction.category : "";
  form.elements.amount.value = transaction ? Number(transaction.amount).toFixed(2) : "";
  elements.financeCompanySelect.value = transaction ? financeTransactionCompany(transaction) : defaultCompany();
  const linkedOrder = transaction
    ? orders.find((order) => order.id === transaction.serviceOrderId)
    : null;
  const selectedClientId = transaction ? transaction.clientId || "" : "";
  const linkedClientId = linkedOrder && linkedOrder.clientId || "";
  const profileClientId = selectedClientId && linkedClientId && selectedClientId !== linkedClientId
    ? ""
    : selectedClientId || linkedClientId;
  const profileClient = clients.find((client) => client.id === profileClientId);
  elements.financeModalClientLink.innerHTML = profileClient
    ? clientProfileLinkMarkup(profileClient.id, profileClient.name, { compact: true })
    : "";
  elements.financeClientSelect.value = hasPermission("clients.view")
    && clients.some((client) => client.id === selectedClientId)
    ? selectedClientId
    : "";
  renderFinanceOrderOptions(transaction ? transaction.serviceOrderId : "");
  updateFinanceCompanyFromOrder();
  document.querySelector("#finance-modal-title").textContent = transaction
    ? readOnly ? `Movimentação ${transaction.id}` : "Editar movimentação"
    : "Nova movimentação";
  document.querySelector("#finance-modal .modal-heading p").textContent = readOnly
    ? "Consulte os detalhes desta movimentação financeira."
    : "Registre um valor efetivamente recebido ou uma despesa.";
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.textContent = transaction ? "Salvar alterações" : "Salvar movimentação";
  submitButton.hidden = readOnly;
  if (readOnly) {
    form.querySelectorAll("input, select, textarea, button:not([data-close-modal])")
      .forEach((control) => { control.disabled = true; });
  }
  elements.financeModal.hidden = false;
  document.body.style.overflow = "hidden";
  if (readOnly) {
    const closeButton = elements.financeModal.querySelector("[data-close-modal]");
    if (closeButton) closeButton.focus();
  } else {
    form.elements.kind.focus();
  }
}

function catalogIcon(item) {
  const category = String(item.category).toLocaleLowerCase("pt-BR");
  if (category.includes("cftv") || category.includes("câmera") || category.includes("camera")) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="15" width="25" height="19" rx="3"/><path d="m32 21 9-5v17l-9-5M13 21h7"/></svg>';
  }
  if (category.includes("alarme") || category.includes("sensor")) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 30h24l-3-4v-8a9 9 0 0 0-18 0v8l-3 4ZM20 36h8M24 7V4"/></svg>';
  }
  if (category.includes("acesso")) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="11" y="6" width="26" height="36" rx="4"/><circle cx="24" cy="17" r="4"/><path d="M17 31c1-5 13-5 14 0M31 24h1"/></svg>';
  }
  return item.kind !== "servico"
    ? '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="m24 6 17 9v18l-17 9-17-9V15l17-9Z"/><path d="m7 15 17 9 17-9M24 24v18M16 11l17 9"/></svg>'
    : '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M28 8a12 12 0 0 0-14 15L7 30a5 5 0 0 0 7 7l7-7A12 12 0 0 0 36 16l-7 7-7-7 6-8Z"/><path d="m10 34 4 4"/></svg>';
}

function showCatalogImagePreview(image) {
  elements.catalogImagePreview.hidden = !image;
  if (image) elements.catalogImagePreviewImage.src = image;
  else elements.catalogImagePreviewImage.removeAttribute("src");
}

function createCatalogThumbnail(file) {
  return createCompressedImage(file, 480, 0.78);
}

function createOrderPhoto(file) {
  return createCompressedImage(file, 800, 0.76);
}

function createCompressedImage(file, maxDimension, quality) {
  const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!acceptedTypes.includes(file.type)) {
    return Promise.reject(new Error("Escolha uma imagem PNG, JPG ou WebP."));
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error("A imagem deve ter no máximo 8 MB."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem selecionada."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("O arquivo selecionado não pôde ser aberto como imagem."));
      image.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Não foi possível preparar a miniatura."));
          return;
        }
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function openEntityModal(modal, form, title, record, kind) {
  form.reset();
  form.elements.id.value = record ? record.id : "";
  if (record) {
    Object.keys(record).forEach((key) => {
      if (key !== "image" && form.elements[key] && form.elements[key].type !== "file") {
        form.elements[key].value = record[key];
      }
    });
  }
  if (modal === elements.catalogModal) {
    selectedCatalogImage = record && record.image ? record.image : "";
    showCatalogImagePreview(selectedCatalogImage);
    form.elements.company.value = record ? record.company : defaultCompany();
    form.elements.isActive.value = String(record ? record.isActive : true);
    form.elements.tracksStock.value = String(Boolean(record && record.tracksStock));
    syncCatalogStockField(form);
    const canViewCatalogCost = hasPermission("finance.view");
    form.elements.costPrice.value = canViewCatalogCost ? Number(record && record.costPrice || 0).toFixed(2) : "0";
    form.elements.costPrice.disabled = !canViewCatalogCost;
    form.elements.costPrice.closest(".form-field").hidden = !canViewCatalogCost;
    renderCatalogOptions(form.elements.company.value);
  }
  modal.querySelector(".modal-heading h2").textContent = record ? `Editar ${kind}` : `Novo ${kind}`;
  form.querySelector('button[type="submit"]').textContent = record ? `Salvar alterações` : `Salvar ${kind}`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.name.focus();
}

function syncCatalogStockField(form) {
  const isService = form.elements.kind.value === "servico";
  form.elements.tracksStock.closest(".catalog-stock-field").hidden = isService;
  if (isService) form.elements.tracksStock.value = "false";
}

function closeEntityModal(modal, form) {
  const returnToOrderDetails = modal === elements.quoteModal
    && modal.classList.contains("is-modal-stack")
    && !elements.orderDetailsModal.hidden;
  modal.hidden = true;
  modal.classList.remove("is-modal-stack");
  document.body.style.overflow = returnToOrderDetails ? "hidden" : "";
  form.reset();
  if (returnToOrderDetails) elements.orderSourceQuoteButton.focus();
  if (modal === elements.catalogModal) {
    selectedCatalogImage = "";
    showCatalogImagePreview("");
  }
}

function nextRecordId(records, prefix) {
  if (isDemoEnvironment()) {
    return currentDataProvider().generateId(prefix);
  }
  if (isCloudEnvironment()) {
    const uuid = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}${uuid.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  }

  const highestId = records.reduce((highest, record) => {
    if (!record.id.startsWith(prefix)) return highest;
    return Math.max(highest, Number(record.id.slice(prefix.length)) || 0);
  }, 0);
  return `${prefix}${String(highestId + 1).padStart(4, "0")}`;
}

function announce(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 3200);
}

function showAuthError(message) {
  elements.authError.textContent = message;
  elements.authError.hidden = !message;
}

async function getFunctionErrorMessage(error, data) {
  if (data && typeof data.error === "string") return data.error;
  const response = error && error.context;
  if (response && typeof response.clone === "function") {
    try {
      const body = await response.clone().json();
      if (body && typeof body.error === "string") return body.error;
    } catch (parseError) {
      console.error("Não foi possível interpretar a resposta de erro da função.", parseError);
    }
    if (Number.isInteger(response.status)) return `${error.message} (HTTP ${response.status})`;
  }
  return error && typeof error.message === "string" ? error.message : "A função do Supabase retornou um erro.";
}

function renderAccountProfile(user = null, profile = null) {
  const isDemoProfile = isDemoEnvironment() && Boolean(profile);
  const email = user && typeof user.email === "string"
    ? user.email.trim()
    : isDemoProfile && typeof profile.email === "string"
      ? profile.email.trim()
      : "";
  const loginLabel = email.toLowerCase().endsWith(`@${TEAM_AUTH_DOMAIN}`)
    ? email.slice(0, -(TEAM_AUTH_DOMAIN.length + 1))
    : email;
  const metadata = user && user.user_metadata && typeof user.user_metadata === "object"
    ? user.user_metadata
    : {};
  const metadataName = [profile && profile.full_name, metadata.full_name, metadata.name, metadata.display_name]
    .find((value) => typeof value === "string" && value.trim());
  const displayName = metadataName ? metadataName.trim() : email || "Usuário conectado";
  const secondaryText = isDemoProfile
    ? `Perfil fictício · ${profile.roles && profile.roles.name || "DEMO"}`
    : user ? (loginLabel && loginLabel !== displayName ? loginLabel : "Conta conectada") : "Modo local";
  const avatarSource = metadataName || (email ? email.split("@")[0] : "AS");
  const initials = avatarSource
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase() || "AS";

  elements.accountName.textContent = user || isDemoProfile ? displayName : "Acegua Security";
  elements.accountName.title = user || isDemoProfile ? displayName : "";
  elements.accountEmail.textContent = secondaryText;
  elements.accountEmail.title = secondaryText;
  elements.accountAvatar.textContent = initials;
}

function showStartupScreen(message = "Verificando sua sessão...") {
  document.querySelectorAll(".modal-backdrop").forEach((modal) => {
    modal.hidden = true;
  });
  document.body.style.overflow = "";
  elements.initializationScreen.hidden = false;
  elements.initializationScreen.setAttribute("aria-busy", "true");
  elements.initializationTitle.textContent = "Iniciando o sistema";
  elements.initializationMessage.textContent = message;
  elements.initializationError.hidden = true;
  elements.initializationRetry.hidden = true;
  elements.demoRetry.hidden = true;
  elements.enterDemoStartup.hidden = true;
  elements.authScreen.hidden = true;
  elements.passwordChangeScreen.hidden = true;
  elements.appShell.hidden = true;
  elements.cloudSignOut.hidden = true;
  elements.enterDemo.hidden = true;
  elements.exitDemo.hidden = true;
  elements.demoProfileSelect.hidden = true;
  elements.demoCompanySelect.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
}

function showStartupError(errorMessage) {
  showStartupScreen("A inicialização foi interrompida.");
  elements.initializationScreen.setAttribute("aria-busy", "false");
  elements.initializationTitle.textContent = "Não foi possível iniciar o sistema";
  elements.initializationError.textContent = errorMessage;
  elements.initializationError.hidden = false;
  elements.initializationRetry.hidden = false;
  elements.enterDemoStartup.hidden = false;
}

function showApplication() {
  elements.initializationScreen.hidden = true;
  elements.authScreen.hidden = true;
  elements.passwordChangeScreen.hidden = true;
  elements.appShell.hidden = false;
  elements.appShell.inert = false;
}

function clearSessionUserState() {
  currentAuthUser = null;
  currentProfile = null;
  currentPermissions = new Set();
  currentCompanies = new Set(ALL_COMPANIES);
  orders = [];
  completionOverrides = [];
  clients = [];
  catalogItems = [];
  financialTransactions = [];
  financialDeclarations = [];
  accountsReceivable = [];
  receivablePayments = [];
  teamUsers = [];
  teamRoles = [];
  demoProfiles = [];
  demoViewCompany = null;
  activeClientProfileId = null;
  clientProfileReturnState = null;
  activeFilter = "todas";
  activeCatalogFilter = "todos";
  activeCatalogStatus = "ativos";
  activeCatalogCompany = defaultCompany();
  activeTeamTab = "users";
  agendaMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  agendaSelectedDate = daysFromToday(0);
  catalogSaveInProgress = false;
  orderPhotoDraft = { arrival: [], exit: [] };
  selectedCatalogImage = "";
  quoteModalReadOnly = false;
  financeModalReadOnly = false;
  pendingFinancialCompletion = null;
  financialReviewDecision = "approved";

  document.querySelectorAll("#app-shell form, .modal-backdrop form").forEach((form) => form.reset());
  elements.cloudLoginForm.reset();
  elements.passwordChangeForm.reset();
  elements.localDataFile.value = "";
  elements.search.value = "";
  elements.clientSearch.value = "";
  elements.catalogSearch.value = "";
  elements.financeMonth.value = currentMonthValue();
  elements.financeKindFilter.value = "todas";
  elements.financeCompanyFilter.value = "todas";
  elements.passwordChangeError.hidden = true;
  document.querySelectorAll(".modal-backdrop").forEach((modal) => {
    modal.hidden = true;
    modal.classList.remove("is-modal-stack");
  });
  document.body.style.overflow = "";
  window.clearTimeout(toastTimeout);
  elements.toast.classList.remove("is-visible");
  elements.toast.textContent = "";
  elements.dataModeLabel.textContent = "DADOS NESTE DISPOSITIVO";
  elements.cloudSignOut.hidden = true;
  elements.enterDemo.hidden = true;
  elements.exitDemo.hidden = true;
  elements.demoProfileSelect.hidden = true;
  elements.demoCompanySelect.hidden = true;
  elements.enterDemoAuth.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
  syncCompanySelectors();
  renderAccountProfile();
  renderOrders();
  renderClients();
  renderCatalog();
  renderFinance();
  renderTeam();
}

function showAuthScreen(message) {
  elements.initializationScreen.hidden = true;
  elements.appShell.hidden = true;
  elements.authScreen.hidden = false;
  elements.passwordChangeScreen.hidden = true;
  elements.cloudSignOut.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
  elements.enterDemo.hidden = true;
  elements.exitDemo.hidden = true;
  elements.demoProfileSelect.hidden = true;
  elements.demoCompanySelect.hidden = true;
  elements.enterDemoAuth.hidden = false;
  showAuthError(message || "");
}

function showPasswordChangeScreen() {
  elements.initializationScreen.hidden = true;
  elements.appShell.hidden = true;
  elements.authScreen.hidden = true;
  elements.passwordChangeScreen.hidden = false;
  elements.cloudSignOut.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
  elements.enterDemo.hidden = true;
  elements.exitDemo.hidden = true;
  elements.demoProfileSelect.hidden = true;
  elements.demoCompanySelect.hidden = true;
  elements.enterDemoAuth.hidden = true;
  elements.passwordChangeForm.reset();
  elements.passwordChangeError.hidden = true;
}

function loadSupabaseSdk() {
  if (window.supabase && typeof window.supabase.createClient === "function") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
    script.onload = () => {
      if (window.supabase && typeof window.supabase.createClient === "function") resolve();
      else reject(new Error("A biblioteca do Supabase carregou sem disponibilizar o cliente."));
    };
    script.onerror = () => reject(new Error("Não foi possível carregar a biblioteca do Supabase. Confira sua conexão."));
    document.head.appendChild(script);
  });
}

function initializeSupabaseClient(projectUrl, publishableKey) {
  if (supabaseClient) return Promise.resolve(supabaseClient);
  if (!supabaseClientInitialization) {
    supabaseClientInitialization = loadSupabaseSdk()
      .then(() => {
        supabaseClient = window.supabase.createClient(projectUrl, publishableKey, {
          auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
        });
        return supabaseClient;
      })
      .catch((error) => {
        supabaseClientInitialization = null;
        throw error;
      });
  }
  return supabaseClientInitialization;
}

function readLocalRecords(key) {
  const savedRecords = window.localStorage.getItem(key);
  if (!savedRecords) return [];
  const parsedRecords = JSON.parse(savedRecords);
  if (!Array.isArray(parsedRecords)) throw new Error("Os dados locais não estão no formato esperado.");
  return parsedRecords;
}

function hasImportableLocalData() {
  try {
    return [
      STORAGE_KEY,
      CLIENT_STORAGE_KEY,
      CATALOG_STORAGE_KEY,
      FINANCE_STORAGE_KEY,
      FINANCIAL_DECLARATIONS_STORAGE_KEY,
      RECEIVABLES_STORAGE_KEY,
      RECEIVABLE_PAYMENTS_STORAGE_KEY,
    ]
      .some((key) => readLocalRecords(key).length > 0);
  } catch (error) {
    console.error("Não foi possível verificar os dados locais para importação.", error);
    return false;
  }
}

function demoRoleForApp(role) {
  return {
    ...role,
    is_system: role.isSystem === true || role.is_system === true,
  };
}

function demoRoleForStorage(role) {
  const { is_system, ...storedRole } = role;
  return { ...storedRole, isSystem: is_system === true };
}

function demoProfileForApp(profile, rolesById) {
  const roleId = profile.roleId || profile.role_id;
  const role = rolesById.get(roleId);
  return {
    ...profile,
    user_id: profile.userId || profile.user_id || profile.id,
    full_name: profile.full_name || profile.fullName || "Perfil DEMO",
    email: profile.email || "",
    role_id: roleId,
    companies: Array.isArray(profile.companies) ? [...profile.companies] : [],
    can_complete_orders_with_exception: profile.can_complete_orders_with_exception === true
      || profile.canCompleteOrdersWithException === true,
    is_demo_coordinator: isDemoEnvironment() && profile.email === "coordenacao@demo.invalid",
    roles: role || null,
  };
}

function demoProfileForStorage(profile, appUser) {
  const storedProfile = { ...profile };
  delete storedProfile.roles;
  delete storedProfile.role_id;
  delete storedProfile.user_id;
  return {
    ...storedProfile,
    userId: appUser.user_id,
    roleId: appUser.role_id,
    companies: [...appUser.companies],
    can_complete_orders_with_exception: appUser.can_complete_orders_with_exception === true,
  };
}

async function loadTeamData() {
  if (isDemoEnvironment()) {
    const [storedRoles, storedProfiles] = await Promise.all([
      runDemoProviderOperation(() => currentDataProvider().readCollection("roles")),
      runDemoProviderOperation(() => currentDataProvider().readCollection("userProfiles")),
    ]);
    teamRoles = storedRoles.map(demoRoleForApp);
    const rolesById = new Map(teamRoles.map((role) => [role.id, role]));
    demoProfiles = storedProfiles.map((profile) => demoProfileForApp(profile, rolesById));
    teamUsers = demoProfiles.filter((user) =>
      user.companies.some((company) => currentCompanies.has(company)));
    renderDemoProfileSelector();
    renderTeam();
    return;
  }
  if (!isCloudEnvironment()) throw new Error("A leitura da equipe cloud foi bloqueada fora do ambiente cloud.");
  const canViewUsers = ["team.view", "users.manage", "users.delete"].some(hasPermission);
  const [rolesResult, usersResult] = await Promise.all([
    supabaseClient.from("roles").select("id,name,description,permissions,is_system,hierarchy").order("hierarchy", { ascending: false }).order("name", { ascending: true }),
    canViewUsers
      ? supabaseClient.from("user_profiles").select("user_id,full_name,email,role_id,companies,can_complete_orders_with_exception,roles(name,permissions,is_system)").order("full_name", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (rolesResult.error) throw rolesResult.error;
  if (usersResult.error) throw usersResult.error;
  teamRoles = rolesResult.data;
  teamUsers = usersResult.data;
  renderTeam();
}

function applyPermissionsToInterface() {
  const pagePermissions = {
    inicio: "dashboard.view",
    ordens: "orders.view",
    agenda: "orders.view",
    orcamentos: "orders.view",
    clientes: "clients.view",
    catalogo: "catalog.view",
    equipe: "team.view",
    financeiro: "finance.view",
  };
  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    const permission = pagePermissions[link.dataset.page];
    if (link.dataset.page === "equipe") {
      link.hidden = !["team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission);
    } else {
      link.hidden = !hasPermission(permission);
    }
  });

  if (!elements.teamPasswordForm.dataset.handlerBound) {
    elements.teamPasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isDemoEnvironment()) {
        announce("A redefinição de senha não está disponível no DEMO, que não possui contas de autenticação.");
        return;
      }
      if (!isCloudEnvironment() || !hasPermission("users.manage")) {
        announce("Seu cargo não permite redefinir senhas de usuários.");
        return;
      }
      const form = elements.teamPasswordForm;
      const formData = new FormData(form);
      const password = String(formData.get("password"));
      const confirmation = String(formData.get("passwordConfirmation"));
      if (password.length < 8 || password.length > 72) {
        announce("A senha deve ter entre 8 e 72 caracteres.");
        return;
      }
      if (password !== confirmation) {
        announce("As senhas não coincidem.");
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        const { data, error } = await supabaseClient.functions.invoke("manage-team", {
          body: {
            action: "reset-user-password",
            userId: String(formData.get("userId")),
            password,
          },
        });
        if (error) throw new Error(await getFunctionErrorMessage(error, data));
        closeEntityModal(elements.teamPasswordModal, form);
        announce("Senha redefinida. A pessoa deverá criar uma nova senha no próximo acesso.");
      } catch (error) {
        console.error("Não foi possível redefinir a senha do usuário.", error);
        announce(error.message || "Não foi possível redefinir a senha.");
      } finally {
        submitButton.disabled = false;
      }
    });
    elements.teamPasswordForm.dataset.handlerBound = "true";
  }

  document.querySelector("#new-order-button").hidden = !hasPermission("orders.create");
  elements.newOrderFromList.hidden = !hasPermission("orders.create");
  elements.agendaNewOrder.hidden = !hasPermission("orders.create");
  elements.newQuoteButton.hidden = !hasPermission("orders.create");
  elements.newQuoteFromList.hidden = true;
  document.querySelectorAll("[data-dashboard-permission]").forEach((shortcut) => {
    shortcut.hidden = !hasPermission(shortcut.dataset.dashboardPermission);
  });
  const dashboardShortcuts = Array.from(document.querySelectorAll("[data-dashboard-permission]"));
  document.querySelector("#home-shortcuts-panel").hidden = !dashboardShortcuts.some((shortcut) => !shortcut.hidden);
  document.querySelector("#dashboard-attention").hidden = !hasPermission("orders.view");
  document.querySelector("#new-client-button").hidden = !hasPermission("clients.create");
  document.querySelector("#new-catalog-item-button").hidden = !hasPermission("catalog.create");
  elements.newFinanceButton.hidden = !hasPermission("finance.create");
  document.querySelector("#new-team-user-button").hidden = isDemoEnvironment() || !hasPermission("users.manage");
  document.querySelector("#new-role-button").hidden = !hasPermission("roles.manage");
  document.querySelector(".command-banner").hidden = !hasPermission("dashboard.view");
  const statCards = Array.from(document.querySelectorAll("[data-stat-permission]"));
  statCards.forEach((card) => {
    card.hidden = !hasPermission(card.dataset.statPermission);
  });
  document.querySelector(".stats-grid").hidden = !hasPermission("dashboard.view") || !statCards.some((card) => !card.hidden);
  document.querySelector(".orders-panel").hidden = !hasPermission("orders.view");
  document.querySelector(".schedule-panel").hidden = !hasPermission("orders.view");
  const importAllowed = !isDemoEnvironment()
    && ["orders.create", "clients.create", "catalog.create", "finance.create"].every(hasPermission);
  elements.importLocalData.hidden = !importAllowed || orders.length + clients.length + catalogItems.length + financialTransactions.length > 0;
  document.querySelector("#team-users-tab").hidden = !["team.view", "users.manage", "users.delete"].some(hasPermission);
  document.querySelector("#team-roles-tab").hidden = !["team.view", "roles.manage", "roles.delete"].some(hasPermission);
}

async function loadCloudData(user) {
  if (!isCloudEnvironment()) {
    throw new Error("Os dados cloud não podem ser carregados fora do ambiente cloud.");
  }
  currentAuthUser = user;
  const { data: profile, error: profileError } = await supabaseClient
    .from("user_profiles")
    .select("user_id,full_name,email,role_id,companies,can_complete_orders_with_exception,roles(name,permissions)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || profile.user_id !== user.id || !profile.role_id || !profile.roles) {
    throw new Error("Sua conta ainda não tem um cargo. Peça ao Developer para concluir seu cadastro.");
  }
  const rolePermissions = profile.roles.permissions;
  if (!rolePermissions || typeof rolePermissions !== "object" || Array.isArray(rolePermissions)) {
    throw new Error("Não foi possível validar as permissões do seu cargo.");
  }

  currentProfile = profile;
  currentCompanies = profile.role_id === DEVELOPER_ROLE_ID
    ? new Set(ALL_COMPANIES)
    : new Set(ALL_COMPANIES.filter((company) => Array.isArray(profile.companies) && profile.companies.includes(company)));
  if (profile.role_id !== DEVELOPER_ROLE_ID && currentCompanies.size === 0) {
    throw new Error("Sua conta não está vinculada a uma empresa autorizada.");
  }
  currentPermissions = new Set(
    Object.entries(rolePermissions)
      .filter(([, allowed]) => allowed === true)
      .map(([permission]) => permission),
  );
  const financialTransactionColumns = hasPermission("clients.view")
    ? "*"
    : "id,kind,description,category,amount,company,transaction_date,service_order_id";
  const financialDeclarationColumns = [
    "id", "service_order_id", "service_order_reference", "company", "total_amount",
    "declared_status", "declared_received_amount", "declared_balance_amount",
    "declared_received_date", "declared_payment_method", "declared_due_date",
    "declared_terms", "declared_notes", "status", "reported_by_name", "reported_at",
    "reviewed_by_name", "reviewed_at", "rejection_reason", "confirmed_received_amount",
    "confirmed_balance_amount", "confirmed_received_date", "confirmed_payment_method",
    "confirmed_due_date",
  ];
  if (hasPermission("clients.view")) financialDeclarationColumns.splice(3, 0, "client_id");
  const receivableColumns = [
    "id", "declaration_id", "service_order_id", "service_order_reference", "company",
    "total_amount", "initial_received_amount", "amount_paid", "balance_due", "due_date",
    "terms", "status", "created_at",
  ];
  if (hasPermission("clients.view")) receivableColumns.splice(4, 0, "client_id");
  syncCompanySelectors();
  if (!["dashboard.view", "orders.view", "clients.view", "catalog.view", "finance.view", "team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission)) {
    throw new Error("Seu cargo ainda não tem acesso a nenhuma área do sistema.");
  }

  const [ordersResult, clientsResult, catalogResult, financeResult, completionOverridesResult, declarationsResult, receivablesResult, paymentsResult] = await Promise.all([
    hasPermission("orders.view")
      ? supabaseClient.from("service_orders").select("*").order("date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("clients.view")
      ? supabaseClient.from("clients").select("*").order("name", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("catalog.view")
      ? supabaseClient.rpc("list_catalog_items")
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("financial_transactions").select(financialTransactionColumns).order("transaction_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("orders.view")
      ? supabaseClient.from("service_order_completion_overrides").select("service_order_id,actor_name,reason,skipped_requirements,created_at").order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("service_order_financial_declarations").select(financialDeclarationColumns.join(",")).order("reported_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("accounts_receivable").select(receivableColumns.join(",")).order("due_date", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("accounts_receivable_payments").select("id,receivable_id,amount,payment_date,payment_method,notes,reported_by_name,created_at").order("payment_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  const failedResult = [ordersResult, clientsResult, catalogResult, financeResult, completionOverridesResult, declarationsResult, receivablesResult, paymentsResult].find((result) => result.error);
  if (failedResult) throw failedResult.error;

  orders = ordersResult.data.map(orderFromCloud);
  completionOverrides = completionOverridesResult.data.map(completionOverrideFromCloud);
  clients = clientsResult.data.map((record) => collectionFromCloud(CLIENT_STORAGE_KEY, record));
  catalogItems = catalogResult.data.map((record) => collectionFromCloud(CATALOG_STORAGE_KEY, record));
  if (hasPermission("orders.view")) await loadServiceOrderItems();
  financialTransactions = financeResult.data
    .map((record) => collectionFromCloud(FINANCE_STORAGE_KEY, record))
    .map(normalizeFinanceTransaction);
  financialDeclarations = declarationsResult.data.map(financialDeclarationFromCloud);
  accountsReceivable = receivablesResult.data.map(receivableFromCloud);
  receivablePayments = paymentsResult.data.map(receivablePaymentFromCloud);
  if (["team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission)) await loadTeamData();
  applyPermissionsToInterface();
  elements.dataModeLabel.textContent = "BANCO NA NUVEM";
  elements.cloudSignOut.hidden = false;
  elements.enterDemo.hidden = false;
  elements.exitDemo.hidden = true;
  elements.demoProfileSelect.hidden = true;
  elements.demoCompanySelect.hidden = true;
  elements.enterDemoAuth.hidden = true;
  elements.exportLocalData.hidden = true;
  renderOrders();
  renderClients();
  renderCatalog();
  renderFinance();
}

async function loadDemoWorkspace(profileId, generation, selectedCompany = null) {
  const provider = currentDataProvider();
  const [storedRoles, storedProfiles] = await Promise.all([
    runDemoProviderOperation(() => provider.readCollection("roles")),
    runDemoProviderOperation(() => provider.readCollection("userProfiles")),
  ]);
  if (!isDemoEnvironment() || generation !== demoGeneration) {
    throw new Error("A sessão DEMO mudou durante o carregamento.");
  }
  const roles = storedRoles.map(demoRoleForApp);
  const rolesById = new Map(roles.map((role) => [role.id, role]));
  const profiles = storedProfiles.map((profile) => demoProfileForApp(profile, rolesById));
  const selectedProfile = profiles.find((profile) => profile.user_id === profileId)
    || profiles.find((profile) => profile.email === "coordenacao@demo.invalid")
    || profiles[0];
  if (!selectedProfile) throw new Error("O seed DEMO não contém perfis fictícios disponíveis.");
  const companies = new Set(selectedProfile.companies.filter(isCompany));
  if (!companies.size) throw new Error("O perfil fictício selecionado não tem acesso a uma empresa válida.");
  if (selectedCompany && !companies.has(selectedCompany)) {
    throw new Error("O perfil selecionado não tem acesso à empresa solicitada.");
  }
  const visibleCompanies = selectedCompany ? [selectedCompany] : Array.from(companies);
  const role = rolesById.get(selectedProfile.role_id);
  if (!role) throw new Error("O cargo do perfil fictício não está disponível.");
  const permissions = new Set(
    Object.entries(role.permissions || {})
      .filter(([, allowed]) => allowed === true)
      .map(([permission]) => permission),
  );
  const can = (permission) => permissions.has(permission)
    || (permission === "orders.complete_with_exception"
      && selectedProfile.can_complete_orders_with_exception
      && permissions.has("orders.complete"));
  const read = (collection) => runDemoProviderOperation(() =>
    provider.readCollection(collection, [], { company: visibleCompanies }));
  const [loadedOrders, loadedClients, loadedCatalog, loadedTransactions, loadedDeclarations, loadedReceivables, loadedPayments, loadedOverrides] = await Promise.all([
    can("orders.view")
      ? runDemoProviderOperation(() => provider.readOrders({ company: visibleCompanies }))
      : Promise.resolve([]),
    can("clients.view") ? read(CLIENT_STORAGE_KEY) : Promise.resolve([]),
    can("catalog.view") ? read(CATALOG_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCE_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCIAL_DECLARATIONS_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(RECEIVABLES_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(RECEIVABLE_PAYMENTS_STORAGE_KEY) : Promise.resolve([]),
    can("orders.view") ? read("completionOverrides") : Promise.resolve([]),
  ]);
  if (!isDemoEnvironment() || generation !== demoGeneration) {
    throw new Error("A sessão DEMO mudou durante o carregamento.");
  }
  return {
    profile: { ...selectedProfile, roles: role },
    permissions,
    companies,
    viewCompany: selectedCompany,
    profiles,
    roles,
    teamUsers: profiles.filter((profile) =>
      profile.companies.some((company) => visibleCompanies.includes(company))),
    orders: loadedOrders.map(normalizeServiceOrder),
    clients: loadedClients,
    catalogItems: loadedCatalog.map(normalizeCatalogItem),
    financialTransactions: loadedTransactions.map(normalizeFinanceTransaction),
    financialDeclarations: loadedDeclarations,
    accountsReceivable: loadedReceivables,
    receivablePayments: loadedPayments,
    completionOverrides: loadedOverrides,
  };
}

function showDemoWorkspace(workspace) {
  currentAuthUser = null;
  currentProfile = workspace.profile;
  currentPermissions = workspace.permissions;
  currentCompanies = workspace.companies;
  demoViewCompany = workspace.viewCompany;
  demoProfiles = workspace.profiles;
  teamRoles = workspace.roles;
  teamUsers = workspace.teamUsers;
  orders = workspace.orders;
  clients = workspace.clients;
  catalogItems = workspace.catalogItems;
  financialTransactions = workspace.financialTransactions;
  financialDeclarations = workspace.financialDeclarations;
  accountsReceivable = workspace.accountsReceivable;
  receivablePayments = workspace.receivablePayments;
  completionOverrides = workspace.completionOverrides;
  elements.dataModeLabel.textContent = "AMBIENTE DEMO";
  elements.cloudSignOut.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
  elements.enterDemo.hidden = true;
  elements.enterDemoAuth.hidden = true;
  elements.exitDemo.hidden = false;
  elements.exitDemo.disabled = false;
  elements.appShell.inert = false;
  renderDemoProfileSelector();
  renderDemoCompanySelector();
  elements.financeMonth.value = currentMonthValue();
  syncCompanySelectors();
  applyPermissionsToInterface();
  renderAccountProfile(null, currentProfile);
  renderOrders();
  renderClients();
  renderCatalog();
  renderFinance();
  renderTeam();
}

function renderDemoProfileSelector() {
  elements.demoProfileSelect.innerHTML = demoProfiles.map((profile) =>
    `<option value="${escapeHtml(profile.user_id)}">${escapeHtml(profile.full_name)} · ${escapeHtml(profile.roles && profile.roles.name || "DEMO")}</option>`
  ).join("");
  elements.demoProfileSelect.value = currentProfileUserId() || "";
  elements.demoProfileSelect.hidden = !isDemoEnvironment() || demoProfiles.length < 2;
}

function renderDemoCompanySelector() {
  const companies = Array.from(currentCompanies);
  const options = companies.length > 1
    ? '<option value="all">Todas as empresas</option>'
    : "";
  elements.demoCompanySelect.innerHTML = options + companies.map((company) =>
    `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
  ).join("");
  elements.demoCompanySelect.value = demoViewCompany || "all";
  elements.demoCompanySelect.hidden = !isDemoEnvironment() || companies.length < 2;
}

async function enterDemoEnvironment() {
  if (isDemoEnvironment() || demoTransitioning) return;
  demoTransitioning = true;
  showStartupScreen("Preparando o ambiente DEMO local...");
  clearSessionUserState();
  const generation = ++demoGeneration;
  try {
    selectDataEnvironment(DATA_ENVIRONMENTS.DEMO);
    demoTransitioning = false;
    const provider = currentDataProvider();
    await runDemoProviderOperation(() => provider.open());
    if (!window.AceguaDemoSeed || typeof window.AceguaDemoSeed.initialize !== "function") {
      throw new Error("O módulo de dados fictícios DEMO não foi carregado.");
    }
    await runDemoProviderOperation(() => window.AceguaDemoSeed.initialize({ provider }));
    const workspace = await loadDemoWorkspace(null, generation);
    if (generation !== demoGeneration || !isDemoEnvironment()) return;
    showDemoWorkspace(workspace);
    navigateToInitialRoute();
    showApplication();
  } catch (error) {
    console.error("Não foi possível iniciar o ambiente DEMO.", error);
    const provider = dataProviders[DATA_ENVIRONMENTS.DEMO];
    if (provider) provider.close();
    demoTransitioning = false;
    dataEnvironment = null;
    clearSessionUserState();
    showStartupError(`Não foi possível iniciar o ambiente DEMO. ${error.message || "Tente novamente."}`);
    elements.demoRetry.hidden = false;
  }
}

async function switchDemoProfile(profileId) {
  if (!isDemoEnvironment() || demoTransitioning || !demoProfiles.some((profile) => profile.user_id === profileId)) return;
  const previousProfileId = currentProfile.user_id;
  demoTransitioning = true;
  elements.demoProfileSelect.disabled = true;
  elements.appShell.inert = true;
  try {
    await waitForDemoProviderOperations();
    const generation = ++demoGeneration;
    demoTransitioning = false;
    const workspace = await loadDemoWorkspace(profileId, generation);
    if (generation !== demoGeneration || !isDemoEnvironment()) return;
    showDemoWorkspace(workspace);
    navigateToInitialRoute();
  } catch (error) {
    console.error("Não foi possível alternar o perfil DEMO.", error);
    elements.demoProfileSelect.value = previousProfileId;
    announce(`Não foi possível carregar o perfil fictício. ${error.message || "Tente novamente."}`);
  } finally {
    demoTransitioning = false;
    elements.appShell.inert = false;
    elements.demoProfileSelect.disabled = false;
  }
}

async function switchDemoCompany(companyValue) {
  if (!isDemoEnvironment() || demoTransitioning) return;
  const previousValue = demoViewCompany || "all";
  const selectedCompany = companyValue === "all" ? null : companyValue;
  if (selectedCompany && !currentCompanies.has(selectedCompany)) return;
  demoTransitioning = true;
  elements.demoCompanySelect.disabled = true;
  elements.appShell.inert = true;
  try {
    await waitForDemoProviderOperations();
    const generation = ++demoGeneration;
    demoTransitioning = false;
    const workspace = await loadDemoWorkspace(currentProfileUserId(), generation, selectedCompany);
    if (generation !== demoGeneration || !isDemoEnvironment()) return;
    showDemoWorkspace(workspace);
    navigateToInitialRoute();
  } catch (error) {
    console.error("Não foi possível alternar a empresa DEMO.", error);
    elements.demoCompanySelect.value = previousValue;
    announce(`Não foi possível carregar a empresa fictícia. ${error.message || "Tente novamente."}`);
  } finally {
    demoTransitioning = false;
    elements.appShell.inert = false;
    elements.demoCompanySelect.disabled = false;
  }
}

async function exitDemoEnvironment() {
  if (!isDemoEnvironment() || demoTransitioning) return;
  if (!window.confirm("Sair do DEMO e excluir permanentemente os dados fictícios deste navegador? Esta ação não pode ser desfeita.")) return;
  demoTransitioning = true;
  elements.exitDemo.disabled = true;
  elements.appShell.inert = true;
  try {
    showStartupScreen("Aguardando as operações do DEMO terminarem...");
    await waitForDemoProviderOperations();
    const provider = currentDataProvider();
    showStartupScreen("Excluindo os dados locais do DEMO...");
    await provider.deleteDatabase({
      onBlocked: () => {
        showStartupScreen("A exclusão está aguardando conexões abertas. Feche outras abas que ainda usam o DEMO; a saída será concluída quando a exclusão terminar.");
      },
    });
    demoGeneration += 1;
    elements.appShell.inert = false;
    clearSessionUserState();
    dataEnvironment = null;
    demoTransitioning = false;
    await initializeApp();
  } catch (error) {
    console.error("Não foi possível excluir o banco DEMO.", error);
    const provider = dataProviders[DATA_ENVIRONMENTS.DEMO];
    if (provider) provider.close();
    demoTransitioning = true;
    showStartupError(`Não foi possível confirmar a exclusão do banco DEMO. Por segurança, o ambiente foi bloqueado. Feche as outras abas e recarregue para verificar novamente; os dados não foram declarados apagados. ${error.message || ""}`);
    elements.initializationRetry.hidden = true;
    elements.enterDemoStartup.hidden = true;
    elements.demoRetry.hidden = true;
  }
}

function isInvalidSessionError(error) {
  const invalidSessionCodes = ["PGRST301", "PGRST302"];
  return Number(error && error.status) === 401
    || invalidSessionCodes.includes(error && error.code)
    || (error && error.name === "AuthSessionMissingError");
}

async function clearInvalidSession() {
  if (!isCloudEnvironment() || !supabaseClient) return;
  try {
    const { error } = await supabaseClient.auth.signOut({ scope: "local" });
    if (error) throw error;
  } catch (error) {
    console.error("Não foi possível limpar a sessão inválida do Supabase.", error);
  }
}

async function enterCloud(user) {
  if (!isCloudEnvironment()) throw new Error("Uma sessão cloud foi bloqueada fora do ambiente cloud.");
  showStartupScreen("Sessão validada. Carregando perfil, permissões e empresas...");
  clearSessionUserState();
  if (!user || typeof user.id !== "string" || !user.id) {
    await clearInvalidSession();
    showAuthScreen("Sua sessão expirou. Entre novamente para continuar.");
    return;
  }
  currentAuthUser = user;
  if (user.app_metadata && user.app_metadata.must_change_password === true) {
    showPasswordChangeScreen();
    return;
  }
  try {
    await loadCloudData(user);
    renderAccountProfile(user, currentProfile);
    showAuthError("");
    navigateToInitialRoute();
    showApplication();
  } catch (error) {
    console.error("Não foi possível carregar os dados do Supabase.", error);
    clearSessionUserState();
    if (isInvalidSessionError(error)) {
      await clearInvalidSession();
      showAuthScreen("Sua sessão expirou. Entre novamente para continuar.");
    } else {
      showStartupError(`Não foi possível carregar os dados da nuvem. ${error.message || "Tente novamente."}`);
    }
  }
}

async function initializeApp() {
  showStartupScreen();
  clearSessionUserState();
  updateDateHeading();
  initializeTheme();
  elements.financeMonth.value = currentMonthValue();
  const config = window.ACEGUA_SUPABASE_CONFIG || {};
  const projectUrl = String(config.projectUrl || "").trim();
  const publishableKey = String(config.publishableKey || "").trim();

  if (!projectUrl && !publishableKey) {
    selectDataEnvironment(DATA_ENVIRONMENTS.LEGACY_LOCAL);
    orders = await loadOrders();
    clients = await loadCollection(CLIENT_STORAGE_KEY, demoClients);
    catalogItems = (await loadCollection(CATALOG_STORAGE_KEY, demoCatalog)).map(normalizeCatalogItem);
    attachLocalQuoteItems();
    financialTransactions = (await loadCollection(FINANCE_STORAGE_KEY, [])).map(normalizeFinanceTransaction);
    financialDeclarations = await loadCollection(FINANCIAL_DECLARATIONS_STORAGE_KEY, []);
    accountsReceivable = await loadCollection(RECEIVABLES_STORAGE_KEY, []);
    receivablePayments = await loadCollection(RECEIVABLE_PAYMENTS_STORAGE_KEY, []);
    elements.financeMonth.value = currentMonthValue();
    renderAccountProfile();
    elements.dataModeLabel.textContent = "DADOS NESTE DISPOSITIVO";
    elements.cloudSignOut.hidden = true;
    elements.enterDemo.hidden = false;
    elements.exitDemo.hidden = true;
    elements.demoProfileSelect.hidden = true;
    elements.enterDemoAuth.hidden = true;
    elements.exportLocalData.hidden = false;
    elements.importLocalData.hidden = true;
    syncCompanySelectors();
    renderOrders();
    renderClients();
    renderCatalog();
    renderFinance();
    navigateToInitialRoute();
    showApplication();
    return;
  }

  selectDataEnvironment(DATA_ENVIRONMENTS.CLOUD);
  if (!projectUrl || !publishableKey) {
    showStartupError("Preencha a URL do projeto e a chave pública no arquivo assets/scripts/supabase-config.js.");
    return;
  }

  try {
    supabaseClient = await initializeSupabaseClient(projectUrl, publishableKey);
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      clearSessionUserState();
      showAuthScreen("");
      return;
    }
    if (!data.session.user) {
      await clearInvalidSession();
      clearSessionUserState();
      showAuthScreen("Sua sessão expirou. Entre novamente para continuar.");
      return;
    }
    await enterCloud(data.session.user);
  } catch (error) {
    console.error("Não foi possível inicializar o Supabase.", error);
    clearSessionUserState();
    if (isInvalidSessionError(error)) {
      await clearInvalidSession();
      showAuthScreen("Sua sessão expirou. Entre novamente para continuar.");
    } else {
      showStartupError(`Não foi possível verificar sua sessão. ${error.message || "Confira sua conexão e tente novamente."}`);
    }
  }
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  elements.themeToggle.setAttribute("aria-pressed", String(isDark));
  elements.themeToggle.setAttribute("aria-label", isDark ? "Ativar tema claro" : "Ativar tema escuro");
  document.querySelector('meta[name="theme-color"]').setAttribute("content", isDark ? "#111820" : "#f5f6f8");

  document.querySelectorAll("[data-light-src][data-dark-src]").forEach((image) => {
    image.src = isDark ? image.dataset.darkSrc : image.dataset.lightSrc;
  });
}

function initializeTheme() {
  let theme = "light";
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "light" || savedTheme === "dark") theme = savedTheme;
  } catch (error) {
    console.error("Não foi possível carregar a preferência de tema.", error);
    announce("A preferência de tema não pôde ser carregada neste navegador.");
  }
  applyTheme(theme);
}

function openPwaInstallHelp() {
  elements.pwaInstallHelpModal.hidden = false;
  document.body.style.overflow = "hidden";
  elements.pwaInstallHelpModal.querySelector("[data-pwa-help-close]").focus();
}

function closePwaInstallHelp() {
  elements.pwaInstallHelpModal.hidden = true;
  document.body.style.overflow = "";
}

async function requestPwaInstall() {
  if (!deferredInstallPrompt) {
    openPwaInstallHelp();
    return;
  }

  const installPrompt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      elements.pwaInstallButtons.forEach((button) => { button.hidden = true; });
    } else {
      announce("Instalação cancelada. Você pode tentar novamente quando quiser.");
    }
  } catch (error) {
    console.error("Não foi possível abrir o aviso de instalação.", error);
    announce("A instalação não pôde ser iniciada. Consulte as instruções para adicionar o app à tela inicial.");
    openPwaInstallHelp();
  }
}

function initializePwa() {
  elements.pwaInstallButtons.forEach((button) => {
    button.addEventListener("click", requestPwaInstall);
  });
  document.querySelectorAll("[data-pwa-help-close]").forEach((button) => {
    button.addEventListener("click", closePwaInstallHelp);
  });
  elements.pwaInstallHelpModal.addEventListener("click", (event) => {
    if (event.target === elements.pwaInstallHelpModal) closePwaInstallHelp();
  });

  const isInstalled = window.matchMedia("(display-mode: standalone)").matches
    || window.navigator.standalone === true;
  if (isInstalled) {
    elements.pwaInstallButtons.forEach((button) => { button.hidden = true; });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    elements.pwaInstallButtons.forEach((button) => { button.hidden = true; });
  });

  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Não foi possível registrar o service worker.", error);
      announce("O cache da interface para uso offline não pôde ser ativado. Recarregue o sistema ou contate o responsável.");
    });
  }
}

function openModal(client = null, quote = null) {
  if (quote && !canConvertQuote(quote)) {
    announce(quote.clientId && !hasPermission("clients.view")
      ? "É necessário ter acesso aos clientes para preservar o vínculo deste orçamento."
      : "Este orçamento não está aprovado, já gerou uma ordem ou seu cargo não permite a conversão.");
    return;
  }
  if (!quote && !hasPermission("orders.create")) {
    announce("Seu cargo não permite criar ordens de serviço.");
    return;
  }
  const form = elements.form;
  form.reset();
  form.querySelectorAll("input, select, textarea").forEach((control) => { control.disabled = false; });
  prepareClientFields(form, quote);
  if (client && clients.some((record) => record.id === client.id)) {
    form.elements.clientSelector.value = client.id;
    form.elements.clientSelector.dispatchEvent(new Event("change"));
  }
  if (quote) {
    const linkedClient = quote.clientId
      ? clients.find((record) => record.id === quote.clientId)
      : null;
    if (linkedClient) {
      form.elements.clientSelector.value = linkedClient.id;
      form.elements.clientSelector.dispatchEvent(new Event("change"));
    }
    form.elements.service.value = quote.service;
    form.elements.date.value = quote.date;
    form.elements.value.value = Number(quote.value).toFixed(2);
    form.elements.company.value = normalizeCompany(quote.company);
    form.elements.status.value = "agendada";
    form.elements.serviceAddress.value = quote.serviceAddress || linkedClient && linkedClient.address || "";
    form.elements.assignedTechnician.value = "";
    form.elements.sourceQuoteId.value = quote.id;
    const sourceNote = document.querySelector("#order-source-quote-note");
    sourceNote.textContent = `Orçamento aprovado ${quote.id}. Os itens, valores, condições, cliente e empresa serão copiados sem alterar o histórico.`;
    sourceNote.hidden = false;
    ["client", "clientSelector", "service", "value", "company", "status"].forEach((field) => {
      form.elements[field].disabled = true;
    });
  } else {
    form.elements.sourceQuoteId.value = "";
    document.querySelector("#order-source-quote-note").hidden = true;
  }
  if (!quote) form.elements.company.value = defaultCompany();
  renderCatalogOptions(form.elements.company.value);
  form.querySelector('button[type="submit"]').textContent = quote ? "Gerar ordem de serviço" : "Salvar ordem de serviço";
  elements.modal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.client.focus();
}

function closeModal() {
  elements.modal.hidden = true;
  document.body.style.overflow = "";
  elements.form.reset();
  document.querySelector("#order-source-quote-note").hidden = true;
  elements.form.querySelector('button[type="submit"]').textContent = "Salvar ordem de serviço";
}

function openQuoteModal(order = null, client = null, readOnly = false) {
  if (order && (!isQuoteRecord(order)
    || !hasPermission(readOnly ? "orders.view" : "orders.edit")
    || (!readOnly && order.status !== "orcamento"))) return;
  if (!order && !hasPermission("orders.create")) return;

  const form = elements.quoteForm;
  quoteModalReadOnly = readOnly;
  form.querySelectorAll("input, select, textarea, button:not([data-close-modal])")
    .forEach((control) => { control.disabled = false; });
  form.reset();
  form.elements.quoteId.value = order ? order.id : "";
  prepareClientFields(form, order);
  if (client && clients.some((record) => record.id === client.id)) {
    form.elements.clientSelector.value = client.id;
    form.elements.clientSelector.dispatchEvent(new Event("change"));
  }
  form.elements.date.value = order ? order.date : daysFromToday(0);
  form.elements.company.value = order ? normalizeCompany(order.company) : defaultCompany();
  renderCatalogOptions(form.elements.company.value);
  form.elements.validityDays.value = order ? Number(order.quoteValidityDays) || 15 : 15;
  form.elements.discount.value = order ? Number(order.quoteDiscount) || 0 : 0;
  form.elements.notes.value = order ? order.quoteNotes || "" : "";
  elements.quoteItems.innerHTML = "";
  (order ? getQuoteItems(order) : [{ description: "", quantity: 1, unitPrice: 0, visible: true }])
    .forEach(addQuoteItemRow);
  document.querySelector("#quote-modal-title").textContent = order
    ? readOnly ? `Orçamento ${order.id}` : `Editar orçamento ${order.id}`
    : "Novo orçamento";
  const profileClientId = client && clients.some((record) => record.id === client.id)
    ? client.id
    : order && order.clientId;
  const profileClient = clients.find((record) => record.id === profileClientId);
  elements.quoteModalClientLink.innerHTML = profileClient
    ? clientProfileLinkMarkup(profileClient.id, profileClient.name, { compact: true })
    : "";
  document.querySelector("#quote-modal .modal-heading p").textContent = readOnly
    ? "Consulte os itens, valores e condições deste orçamento."
    : "Monte os itens, quantidades e valores da proposta.";
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.textContent = order ? "Salvar alterações" : "Salvar orçamento";
  submitButton.hidden = readOnly;
  if (readOnly) {
    form.querySelectorAll("input, select, textarea, button:not([data-close-modal])")
      .forEach((control) => { control.disabled = true; });
  }
  elements.quoteValidationError.hidden = true;
  elements.quoteModal.hidden = false;
  document.body.style.overflow = "hidden";
  refreshQuoteFormSummary();
  if (readOnly) {
    const closeButton = elements.quoteModal.querySelector("[data-close-modal]");
    if (closeButton) closeButton.focus();
  } else {
    form.elements.client.focus();
  }
}

function printQuote(order) {
  const items = getQuoteItems(order);
  const discount = Math.max(0, Number(order.quoteDiscount) || 0);
  const totals = calculateQuoteTotals(items, discount);
  const visibleItems = items.filter((item) => item.visible);
  const hiddenItems = items.filter((item) => !item.visible);
  const hiddenTotalCents = hiddenItems.reduce((sum, item) => sum + quoteLineAmountCents(item), 0);
  const exactNameMatches = order.clientId
    ? []
    : clients.filter((record) => record.name === order.client);
  const client = order.clientId
    ? clients.find((record) => record.id === order.clientId)
    : exactNameMatches.length === 1 ? exactNameMatches[0] : null;
  const clientDetails = client
    ? [client.phone && `Telefone: ${client.phone}`, client.email && `E-mail: ${client.email}`, client.address]
      .filter(Boolean)
      .map((detail) => `<span>${escapeHtml(detail)}</span>`)
      .join("")
    : "";
  const formatLongDate = (value) => {
    const date = value instanceof Date ? value : value ? new Date(`${value}T12:00:00`) : new Date();
    return Number.isNaN(date.getTime())
      ? "A combinar"
      : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(date);
  };
  const issuedDate = new Date();
  const validUntil = new Date(issuedDate);
  validUntil.setDate(validUntil.getDate() + (Number(order.quoteValidityDays) || 15));
  const quantityFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const rows = visibleItems.map((item) => `
    <tr>
      <td>${escapeHtml(item.description)}</td>
      <td>${quantityFormat.format(item.quantity)}</td>
      <td>${escapeHtml(formatCurrency(item.unitPrice))}</td>
      <td>${escapeHtml(formatCurrency(quoteLineAmountCents(item) / 100))}</td>
    </tr>
  `);
  if (hiddenItems.length) {
    rows.push(`<tr><td>Outros</td><td>—</td><td>—</td><td>${escapeHtml(formatCurrency(hiddenTotalCents / 100))}</td></tr>`);
  }
  const previousTitle = document.title;
  elements.quotePrintView.innerHTML = `
    <article class="quote-document">
      <header class="quote-document-header">
        <div class="quote-document-brand">
          <img src="assets/images/logosVariants/Logo%20padr%C3%A3o.png" alt="Acegua Security" />
          <strong>ACEGUA SECURITY</strong>
        </div>
        <div class="quote-document-reference">
          <span>ORÇAMENTO</span>
          <h1>${escapeHtml(order.id)}</h1>
          <small>Emitido em ${escapeHtml(formatLongDate(issuedDate))}</small>
        </div>
      </header>
      <section class="quote-document-client">
        <h2>Proposta para</h2>
        <strong>${clientProfileLinkMarkup(order.clientId, order.client)}</strong>
        ${clientDetails}
      </section>
      <section class="quote-document-service">
        <h2>Data prevista do serviço</h2>
        <p>${escapeHtml(formatLongDate(order.date))}</p>
      </section>
      <table class="quote-document-items">
        <thead><tr><th>Descrição</th><th>Qtd.</th><th>Valor unitário</th><th>Total</th></tr></thead>
        <tbody>
          ${rows.join("")}
          <tr class="quote-document-subtotal"><td colspan="3">Subtotal</td><td>${escapeHtml(formatCurrency(totals.subtotal))}</td></tr>
          ${totals.discount > 0 ? `<tr class="quote-document-discount"><td colspan="3">Desconto</td><td>− ${escapeHtml(formatCurrency(totals.discount))}</td></tr>` : ""}
        </tbody>
      </table>
      <div class="quote-document-total"><span>Total do orçamento</span><strong>${escapeHtml(formatCurrency(totals.total))}</strong></div>
      <p class="quote-document-validity">Este orçamento é válido até ${escapeHtml(formatLongDate(validUntil))}.</p>
      ${order.quoteNotes ? `<section class="quote-document-notes"><h2>Observações e condições</h2><p>${escapeHtml(order.quoteNotes).replace(/\r?\n/g, "<br />")}</p></section>` : ""}
      <div class="quote-document-acceptance">
        <p>Declaro que estou de acordo com os serviços e valores descritos neste orçamento.</p>
        <div><span>Assinatura do cliente</span><span>Data</span></div>
      </div>
      <footer>ACEGUA SECURITY · Documento gerado pelo sistema de gestão de serviços.</footer>
    </article>
  `;
  elements.quotePrintView.hidden = false;
  elements.quotePrintView.setAttribute("aria-hidden", "false");
  document.body.classList.add("printing-quote");
  document.title = `Orcamento ${order.id} - Acegua Security`;
  window.addEventListener("afterprint", () => {
    document.body.classList.remove("printing-quote");
    elements.quotePrintView.hidden = true;
    elements.quotePrintView.setAttribute("aria-hidden", "true");
    document.title = previousTitle;
  }, { once: true });
  window.print();
}

function updateDateHeading() {
  const today = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  document.querySelector("#today-date").textContent = `SISTEMA DE GESTÃO · ${today.toLocaleUpperCase("pt-BR")}`;
}

document.querySelectorAll(".filter-tab").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
    renderOrders();
  });
});

elements.search.addEventListener("input", renderOrders);
document.querySelector("#new-order-button").addEventListener("click", () => openModal());
elements.newOrderFromList.addEventListener("click", () => openModal());
elements.agendaNewOrder.addEventListener("click", () => {
  openModal();
  elements.form.elements.date.value = agendaSelectedDate;
});
elements.newQuoteButton.addEventListener("click", () => openQuoteModal());
elements.newQuoteFromList.addEventListener("click", () => openQuoteModal());
document.querySelector("#client-profile-back").addEventListener("click", () => {
  if (clientProfileReturnState) {
    if (clientProfileReturnState.historyEntryCreated && window.location.hash.startsWith("#cliente/")) {
      window.history.back();
    } else {
      restoreClientProfileReturnState();
    }
    return;
  }
  replaceLocationHash("clientes");
  navigateToPage("clientes", document.querySelector('.nav-link[data-page="clientes"]'));
});
elements.clientProfileEdit.addEventListener("click", () => {
  if (!hasPermission("clients.edit")) return;
  const client = clients.find((record) => record.id === activeClientProfileId);
  if (client) openEntityModal(elements.clientModal, elements.clientForm, "cliente", client, "cliente");
});
elements.clientProfileNewQuote.addEventListener("click", () => {
  if (!hasPermission("orders.create")) return;
  const client = clients.find((record) => record.id === activeClientProfileId);
  if (client) openQuoteModal(null, client);
});
elements.clientProfileNewOrder.addEventListener("click", () => {
  if (!hasPermission("orders.create")) return;
  const client = clients.find((record) => record.id === activeClientProfileId);
  if (client) openModal(client);
});
elements.clientProfileView.addEventListener("click", (event) => {
  const quoteEditButton = event.target.closest("[data-client-edit-quote]");
  const financeEditButton = event.target.closest("[data-client-edit-finance]");
  const quoteButton = event.target.closest("[data-client-open-quote]");
  const orderButton = event.target.closest("[data-client-open-order]");
  const financeButton = event.target.closest("[data-client-open-finance]");
  if (quoteEditButton) {
    if (!hasPermission("orders.edit")) return;
    const order = orders.find((record) => record.id === quoteEditButton.dataset.clientEditQuote);
    if (order) openQuoteModal(order);
    return;
  }
  if (financeEditButton) {
    if (!hasPermission("finance.edit")) return;
    const transaction = financialTransactions.find((record) => record.id === financeEditButton.dataset.clientEditFinance);
    if (transaction) openFinanceModal(transaction);
    return;
  }
  if (quoteButton) {
    if (!hasPermission("orders.view")) return;
    const order = orders.find((record) => record.id === quoteButton.dataset.clientOpenQuote);
    if (order) openQuoteModal(order, null, true);
    return;
  }
  if (orderButton) {
    if (!hasPermission("orders.view")) return;
    const order = orders.find((record) => record.id === orderButton.dataset.clientOpenOrder);
    if (order) openOrderDetails(order);
    return;
  }
  if (financeButton) {
    if (!hasPermission("finance.view")) return;
    const transaction = financialTransactions.find((record) => record.id === financeButton.dataset.clientOpenFinance);
    if (transaction) openFinanceModal(transaction, true);
  }
});
elements.agendaPrevMonth.addEventListener("click", () => changeAgendaMonth(-1));
elements.agendaNextMonth.addEventListener("click", () => changeAgendaMonth(1));
elements.agendaToday.addEventListener("click", () => {
  agendaSelectedDate = daysFromToday(0);
  agendaMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  renderAgenda();
});
elements.agendaWeatherDays.addEventListener("click", (event) => {
  const dayButton = event.target.closest("[data-weather-date]");
  if (dayButton) selectAgendaDate(dayButton.dataset.weatherDate);
});
window.setInterval(() => {
  if (!document.hidden
    && (!document.querySelector('.app-page[data-page="inicio"]').hidden || !document.querySelector("#agenda").hidden)) {
    loadWeatherForecast();
  }
}, 30 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden
    && (!document.querySelector('.app-page[data-page="inicio"]').hidden || !document.querySelector("#agenda").hidden)) {
    loadWeatherForecast();
  }
});
elements.agendaGrid.addEventListener("click", (event) => {
  const orderButton = event.target.closest("[data-agenda-order]");
  if (orderButton) {
    const order = orders.find((item) => item.id === orderButton.dataset.agendaOrder);
    if (order) openOrderDetails(order);
    return;
  }
  const dateButton = event.target.closest("[data-agenda-date]");
  if (dateButton) selectAgendaDate(dateButton.dataset.agendaDate);
});
elements.agendaDayList.addEventListener("click", (event) => {
  const orderButton = event.target.closest("[data-agenda-order]");
  if (!orderButton) return;
  const order = orders.find((item) => item.id === orderButton.dataset.agendaOrder);
  if (order) openOrderDetails(order);
});
document.querySelectorAll("[data-dashboard-page]").forEach((shortcut) => {
  shortcut.addEventListener("click", () => {
    const page = shortcut.dataset.dashboardPage;
    navigateToPage(page, document.querySelector(`.nav-link[data-page="${page}"]`));
  });
});
document.querySelector("#close-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-modal").addEventListener("click", closeModal);

elements.modal.addEventListener("click", (event) => {
  if (event.target === elements.modal) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!elements.pwaInstallHelpModal.hidden) closePwaInstallHelp();
  if (!elements.modal.hidden) closeModal();
  if (!elements.quoteModal.hidden && elements.quoteModal.classList.contains("is-modal-stack")) {
    closeEntityModal(elements.quoteModal, elements.quoteForm);
    return;
  }
  if (!elements.quoteModal.hidden) closeEntityModal(elements.quoteModal, elements.quoteForm);
  if (!elements.orderDetailsModal.hidden) closeOrderDetails();
  if (!elements.clientModal.hidden) closeEntityModal(elements.clientModal, elements.clientForm);
  if (!elements.catalogModal.hidden) closeEntityModal(elements.catalogModal, elements.catalogForm);
  if (!elements.teamUserModal.hidden) closeEntityModal(elements.teamUserModal, elements.teamUserForm);
  if (!elements.teamPasswordModal.hidden) closeEntityModal(elements.teamPasswordModal, elements.teamPasswordForm);
  if (!elements.roleModal.hidden) closeEntityModal(elements.roleModal, elements.roleForm);
});

[elements.form, elements.quoteForm, elements.orderDetailsForm].forEach((form) => {
  const clientInput = form.elements.client;
  const clientSelector = form.elements.clientSelector;

  clientSelector.addEventListener("change", () => {
    const client = clients.find((record) => record.id === clientSelector.value);
    form.elements.clientId.value = client ? client.id : "";
    clientInput.dataset.linkedClientName = client ? client.name : "";
    if (client) clientInput.value = client.name;
  });

  clientInput.addEventListener("input", () => {
    if (!hasPermission("clients.view")) return;
    if (clientInput.value === clientInput.dataset.linkedClientName) return;
    form.elements.clientId.value = "";
    clientSelector.value = "";
    clientInput.dataset.linkedClientName = "";
  });
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasPermission("orders.create")) {
    announce("Seu cargo não permite criar ordens de serviço.");
    return;
  }
  const formData = new FormData(elements.form);
  const sourceQuoteId = String(formData.get("sourceQuoteId") || "");
  const sourceQuote = sourceQuoteId ? orders.find((order) => order.id === sourceQuoteId) : null;
  if (sourceQuoteId && (!sourceQuote || !canConvertQuote(sourceQuote))) {
    announce("Este orçamento não está mais disponível para conversão. Atualize os dados e tente novamente.");
    return;
  }
  if (sourceQuote && sourceQuote.clientId && !hasPermission("clients.view")) {
    announce("É necessário ter acesso aos clientes para preservar o vínculo deste orçamento.");
    return;
  }
  const date = String(formData.get("date"));
  const company = sourceQuote ? normalizeCompany(sourceQuote.company) : String(formData.get("company") || "");
  const newOrder = {
    id: nextRecordId(orders, "AS-"),
    client: sourceQuote ? sourceQuote.client : String(formData.get("client")).trim(),
    clientId: sourceQuote ? sourceQuote.clientId || null : clientIdFromForm(elements.form),
    sourceQuoteId: sourceQuote ? sourceQuote.id : null,
    service: sourceQuote ? sourceQuote.service : String(formData.get("service")).trim(),
    serviceAddress: String(formData.get("serviceAddress") || "").trim(),
    assignedTechnician: String(formData.get("assignedTechnician") || "").trim(),
    date,
    value: sourceQuote ? Number(sourceQuote.value) : Number(formData.get("value")),
    company,
    status: sourceQuote ? "agendada" : String(formData.get("status")),
    quoteItems: sourceQuote ? sourceQuote.quoteItems.map((item) => ({ ...item })) : [],
    serviceOrderItems: [],
    quoteDiscount: sourceQuote ? Number(sourceQuote.quoteDiscount) || 0 : 0,
    quoteValidityDays: sourceQuote ? Number(sourceQuote.quoteValidityDays) || 15 : 15,
    quoteNotes: sourceQuote ? sourceQuote.quoteNotes || "" : "",
  };

  if (!newOrder.client || !newOrder.service || !date || !isCompany(company) || !Number.isFinite(newOrder.value) || newOrder.value < 0) {
    announce("Confira os campos do formulário antes de salvar.");
    return;
  }

  if (sourceQuote) {
    newOrder.serviceOrderItems = getQuoteItems(sourceQuote).map((item, index) =>
      quoteItemToServiceOrderItem(sourceQuote, item, index, newOrder.id));
  }

  orders = [newOrder, ...orders];
  if (!await saveOrders(newOrder, true)) {
    orders = orders.filter((order) => order.id !== newOrder.id);
    renderOrders();
    return;
  }

  activeFilter = "todas";
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === "todas"));
  elements.search.value = "";
  closeModal();
  renderOrders();
  if (sourceQuote) {
    let compositionLoaded = true;
    if (isCloudEnvironment()) {
      try {
        await loadServiceOrderItems();
      } catch (error) {
        compositionLoaded = false;
        console.error("A ordem foi gerada, mas seus itens não puderam ser carregados.", error);
      }
    }
    const savedOrder = orders.find((order) => order.id === newOrder.id) || newOrder;
    openOrderDetails(savedOrder);
    announce(compositionLoaded
      ? `Ordem ${newOrder.id} gerada a partir do orçamento ${sourceQuote.id}.`
      : `OS ${newOrder.id} criada, mas seus itens não puderam ser carregados. Atualize a tela para tentar novamente.`);
  } else {
    announce(`Ordem ${newOrder.id} criada com sucesso.`);
  }
});

document.querySelector("#add-quote-item").addEventListener("click", () => {
  addQuoteItemRow();
  refreshQuoteFormSummary();
  elements.quoteItems.lastElementChild.querySelector("[data-quote-item-name]").focus();
});
elements.quoteItems.addEventListener("input", refreshQuoteFormSummary);
elements.quoteItems.addEventListener("change", (event) => {
  if (event.target.matches("[data-quote-catalog-id]")) {
    const row = event.target.closest("[data-quote-item]");
    row.dataset.catalogSelectionChanged = "true";
    const catalogItem = catalogItems.find((item) => item.id === event.target.value
      && item.company === elements.quoteForm.elements.company.value
      && item.isActive
      && hasCompanyAccess(item.company));
    if (catalogItem) {
      row.querySelector("[data-quote-item-name]").value = catalogItem.name;
      row.querySelector("[data-quote-item-price]").value = Number(catalogItem.price).toFixed(2);
      row.dataset.originalCatalogItemId = catalogItem.id;
      row.dataset.catalogDescription = catalogItem.description || "";
      row.dataset.catalogKind = catalogItem.kind || "";
      row.dataset.catalogUnit = catalogItem.unit || "";
      row.dataset.catalogCostPrice = !isCloudEnvironment()
        ? String(Number(catalogItem.costPrice) || 0)
        : "";
    } else {
      row.dataset.originalCatalogItemId = "";
      row.dataset.catalogDescription = "";
      row.dataset.catalogKind = "";
      row.dataset.catalogUnit = "";
      row.dataset.catalogCostPrice = "";
    }
  }
  refreshQuoteFormSummary();
});
elements.quoteItems.addEventListener("input", (event) => {
  if (!event.target.matches("[data-quote-item-name]")) return;
  const row = event.target.closest("[data-quote-item]");
  const selectedCatalogItem = catalogItems.find((item) => item.id === row.querySelector("[data-quote-catalog-id]").value);
  if (selectedCatalogItem && selectedCatalogItem.name !== event.target.value) {
    row.querySelector("[data-quote-catalog-id]").value = "";
    row.dataset.catalogSelectionChanged = "true";
    row.dataset.originalCatalogItemId = "";
    row.dataset.catalogDescription = "";
    row.dataset.catalogKind = "";
    row.dataset.catalogUnit = "";
    row.dataset.catalogCostPrice = "";
  }
});
elements.quoteItems.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-quote-item]");
  if (!removeButton) return;
  removeButton.closest("[data-quote-item]").remove();
  refreshQuoteFormSummary();
});
elements.quoteForm.elements.discount.addEventListener("input", refreshQuoteFormSummary);
elements.quoteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (quoteModalReadOnly) {
    announce("Este orçamento está aberto somente para consulta.");
    return;
  }
  const form = elements.quoteForm;
  const formData = new FormData(form);
  const quoteId = String(formData.get("quoteId") || "");
  const isEditing = Boolean(quoteId);
  if (!hasPermission(isEditing ? "orders.edit" : "orders.create")) {
    announce("Seu cargo não permite salvar este orçamento.");
    return;
  }

  const client = String(formData.get("client") || "").trim();
  const date = String(formData.get("date") || "");
  const company = String(formData.get("company") || "");
  const validityDays = Number(formData.get("validityDays"));
  const discount = Number(formData.get("discount"));
  const quoteNotes = String(formData.get("notes") || "").trim();
  const quoteItems = readQuoteItemsFromForm();
  const itemIsInvalid = quoteItems.length === 0 || quoteItems.some((item) => (
    !item.description
    || item.description.length > 120
    || !Number.isFinite(item.quantity)
    || item.quantity <= 0
    || !Number.isFinite(item.unitPrice)
    || item.unitPrice < 0
  ));
  const totals = calculateQuoteTotals(quoteItems, discount);
  const maximumOrderValue = 9999999999.99;
  if (!client || !date || !isCompany(company) || !Number.isInteger(validityDays) || validityDays < 1 || validityDays > 365 || itemIsInvalid) {
    elements.quoteValidationError.textContent = "Preencha cliente, empresa, data, validade e todos os itens corretamente.";
    elements.quoteValidationError.hidden = false;
    return;
  }
  if (!Number.isFinite(totals.subtotal) || totals.subtotal > maximumOrderValue) {
    elements.quoteValidationError.textContent = "O subtotal excede o limite permitido para um orçamento.";
    elements.quoteValidationError.hidden = false;
    return;
  }
  if (!Number.isFinite(discount) || discount < 0 || discount > totals.subtotal) {
    elements.quoteValidationError.textContent = "O desconto deve estar entre zero e o subtotal.";
    elements.quoteValidationError.hidden = false;
    return;
  }

  const existingOrder = isEditing ? orders.find((order) => order.id === quoteId) : null;
  if (isEditing && (!existingOrder || existingOrder.status !== "orcamento")) {
    elements.quoteValidationError.textContent = "Este orçamento não está mais disponível para edição.";
    elements.quoteValidationError.hidden = false;
    return;
  }
  const visibleQuoteItems = quoteItems.filter((item) => item.visible);
  const serviceSummary = visibleQuoteItems.length === 0
    ? "Serviços e produtos diversos"
    : visibleQuoteItems.length === 1
      ? visibleQuoteItems[0].description
      : `${visibleQuoteItems[0].description} + ${visibleQuoteItems.length - 1} ${visibleQuoteItems.length === 2 ? "item" : "itens"}`;
  const quote = {
    ...(existingOrder || {}),
    id: quoteId || nextRecordId(orders, "AS-"),
    client,
    clientId: clientIdFromForm(form, existingOrder && existingOrder.clientId),
    service: serviceSummary.slice(0, 90),
    date,
    company,
    value: totals.total,
    status: "orcamento",
    quoteItems,
    quoteDiscount: discount,
    quoteValidityDays: validityDays,
    quoteNotes,
  };

  const submitButton = form.querySelector('button[type="submit"]');
  const previousOrders = orders;
  submitButton.disabled = true;
  elements.quoteValidationError.hidden = true;
  orders = isEditing
    ? orders.map((order) => order.id === quote.id ? quote : order)
    : [quote, ...orders];
  try {
    if (!await saveOrders(quote, !isEditing)) {
      orders = previousOrders;
      renderOrders();
      return;
    }
    const quotesPageIsOpen = !document.querySelector(".orders-page").hidden && document.querySelector(".orders-panel").classList.contains("is-quotes-view");
    activeFilter = quotesPageIsOpen ? "orcamento" : "todas";
    document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
    elements.search.value = "";
    closeEntityModal(elements.quoteModal, form);
    renderOrders();
    announce(isEditing ? `Orçamento ${quote.id} atualizado.` : `Orçamento ${quote.id} criado.`);
  } finally {
    submitButton.disabled = false;
  }
});

elements.table.addEventListener("click", async (event) => {
  const convertButton = event.target.closest("[data-convert-quote]");
  if (convertButton) {
    const quote = orders.find((item) => item.id === convertButton.dataset.convertQuote);
    if (quote) openModal(null, quote);
    return;
  }
  const startButton = event.target.closest("[data-start-order]");
  if (startButton) {
    await startServiceOrder(startButton.dataset.startOrder);
    return;
  }
  const printButton = event.target.closest("[data-print-quote]");
  if (printButton) {
    const order = orders.find((item) => item.id === printButton.dataset.printQuote);
    if (order) printQuote(order);
    return;
  }
  const editQuoteButton = event.target.closest("[data-edit-quote]");
  if (editQuoteButton) {
    const order = orders.find((item) => item.id === editQuoteButton.dataset.editQuote);
    if (order && hasPermission("orders.edit")) openQuoteModal(order);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-order]");
  if (deleteButton) {
    if (!hasPermission("orders.delete")) return;
    const order = orders.find((item) => item.id === deleteButton.dataset.deleteOrder);
    if (order && (order.sourceQuoteId || generatedOrderForQuote(order.id))) {
      announce("O orçamento convertido e sua ordem vinculada são mantidos como histórico.");
      return;
    }
    if (!order || !window.confirm(`Excluir a ordem ${order.id}? Esta ação não pode ser desfeita.`)) return;
    const previousOrders = orders;
    orders = orders.filter((item) => item.id !== order.id);
    if (!await deleteOrderRecord(order.id)) orders = previousOrders;
    renderOrders();
    if (orders !== previousOrders) announce(`Ordem ${order.id} excluída.`);
    return;
  }
  const button = event.target.closest("[data-open-order]");
  if (!button) return;
  const order = orders.find((item) => item.id === button.dataset.openOrder);
  if (!order) return;
  openOrderDetails(order);
});

document.querySelector("#close-order-details").addEventListener("click", closeOrderDetails);
document.querySelector("#cancel-order-details").addEventListener("click", closeOrderDetails);
elements.orderSourceQuoteButton.addEventListener("click", () => {
  if (!hasPermission("orders.view")) {
    announce("Seu cargo não permite consultar o orçamento de origem.");
    return;
  }
  const quote = orders.find((item) => item.id === elements.orderSourceQuoteButton.dataset.sourceQuoteId);
  if (!quote || !isQuoteRecord(quote)) {
    announce("O orçamento de origem não está mais disponível.");
    return;
  }
  elements.quoteModal.classList.add("is-modal-stack");
  openQuoteModal(quote, null, true);
});
elements.completeOrderOverrideButton.addEventListener("click", openCompletionOverrideModal);
elements.orderDetailsModal.addEventListener("click", (event) => {
  if (event.target === elements.orderDetailsModal) closeOrderDetails();

  const removeButton = event.target.closest("[data-remove-order-photo]");
  if (!removeButton) return;
  const type = removeButton.dataset.removeOrderPhoto;
  if (!hasPermission("orders.edit") && !(type === "exit" && hasPermission("orders.complete"))) return;
  const index = Number(removeButton.dataset.photoIndex);
  if (!Array.isArray(orderPhotoDraft[type]) || !Number.isInteger(index)) return;
  orderPhotoDraft[type].splice(index, 1);
  renderOrderPhotoGallery(type);
});
elements.orderDetailsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveOrderDetails();
});
elements.completeOrderButton.addEventListener("click", () => {
  const form = elements.orderDetailsForm;
  const totalAmount = hasPermission("orders.edit") ? Number(form.elements.value.value) : null;
  openFinancialClosureModal(form.elements.id.value, "", totalAmount);
});
elements.addOrderItemButton.addEventListener("click", addServiceOrderItem);
elements.orderItemsList.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-order-item]");
  if (deleteButton) {
    await deleteServiceOrderItem(deleteButton);
    return;
  }
  const saveButton = event.target.closest("[data-save-order-item]");
  if (saveButton) await updateServiceOrderItem(saveButton);
});
elements.reportOrderFinanceButton.addEventListener("click", () => {
  openFinancialClosureModal(elements.orderDetailsForm.elements.id.value);
});
document.querySelectorAll("[data-close-completion-override]").forEach((button) => {
  button.addEventListener("click", closeCompletionOverrideModal);
});
elements.completionOverrideModal.addEventListener("click", (event) => {
  if (event.target === elements.completionOverrideModal) closeCompletionOverrideModal();
});
elements.completionOverrideForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const reason = String(elements.completionOverrideForm.elements.reason.value).trim();
  if (reason.length < 10) {
    announce("Informe uma justificativa com pelo menos 10 caracteres.");
    elements.completionOverrideForm.elements.reason.focus();
    return;
  }
  const orderId = elements.completionOverrideForm.elements.orderId.value;
  const totalAmount = hasPermission("orders.edit") ? Number(elements.orderDetailsForm.elements.value.value) : null;
  closeCompletionOverrideModal();
  openFinancialClosureModal(orderId, reason, totalAmount);
});
elements.financialClosureForm.elements.status.addEventListener("change", updateFinancialClosureAmounts);
elements.financialClosureForm.elements.receivedAmount.addEventListener("input", updateFinancialClosureAmounts);
elements.financialClosureForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = elements.financialClosureForm;
  updateFinancialClosureAmounts();
  if (!form.reportValidity()) return;
  if (!pendingFinancialCompletion || pendingFinancialCompletion.orderId !== form.elements.orderId.value) {
    announce("A ordem desta declaração não está mais disponível. Reabra os detalhes da ordem.");
    return;
  }
  const financialData = {
    status: form.elements.status.value,
    receivedAmount: Number(form.elements.receivedAmount.value),
    receivedDate: form.elements.receivedDate.value,
    paymentMethod: String(form.elements.paymentMethod.value || "").trim(),
    dueDate: form.elements.dueDate.value,
    terms: String(form.elements.terms.value || "").trim(),
    notes: String(form.elements.notes.value || "").trim(),
  };
  await saveOrderDetails(true, pendingFinancialCompletion.overrideReason, financialData);
});
document.querySelectorAll("[data-close-financial-closure]").forEach((button) => {
  button.addEventListener("click", closeFinancialClosureModal);
});
elements.financialClosureModal.addEventListener("click", (event) => {
  if (event.target === elements.financialClosureModal) closeFinancialClosureModal();
});
elements.financialDeclarationsList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-review-financial]");
  if (!button) return;
  openFinancialReviewModal(button.dataset.reviewFinancial, button.dataset.financialDecision);
});
elements.receivablesList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pay-receivable]");
  if (button) openReceivablePaymentModal(button.dataset.payReceivable);
});
elements.financialReviewApprovalButton.addEventListener("click", () => saveFinancialReview("approved"));
elements.financialReviewRejectionButton.addEventListener("click", () => saveFinancialReview("rejected"));
document.querySelectorAll("[data-close-financial-review]").forEach((button) => {
  button.addEventListener("click", closeFinancialReviewModal);
});
elements.financialReviewModal.addEventListener("click", (event) => {
  if (event.target === elements.financialReviewModal) closeFinancialReviewModal();
});
elements.financialReviewForm.elements.confirmedReceivedAmount.addEventListener("input", updateFinancialReviewBalance);
elements.financialReviewForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveFinancialReview(financialReviewDecision);
});
document.querySelectorAll("[data-close-receivable-payment]").forEach((button) => {
  button.addEventListener("click", closeReceivablePaymentModal);
});
elements.receivablePaymentModal.addEventListener("click", (event) => {
  if (event.target === elements.receivablePaymentModal) closeReceivablePaymentModal();
});
elements.receivablePaymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveReceivablePayment();
});

[
  { type: "arrival", input: elements.arrivalPhotoInput },
  { type: "exit", input: elements.exitPhotoInput },
].forEach(({ type, input }) => {
  input.addEventListener("change", async () => {
    const files = Array.from(input.files);
    if (files.length === 0) return;
    if (orderPhotoDraft[type].length + files.length > 6) {
      input.value = "";
      announce("Adicione no máximo 6 fotos por etapa do atendimento.");
      return;
    }

    input.disabled = true;
    try {
      const photos = [];
      for (const file of files) photos.push(await createOrderPhoto(file));
      orderPhotoDraft[type].push(...photos);
      renderOrderPhotoGallery(type);
    } catch (error) {
      console.error("Não foi possível preparar as fotos da ordem de serviço.", error);
      announce(error.message);
    } finally {
      input.value = "";
      input.disabled = false;
    }
  });
});

function setMobileMenuOpen(isOpen) {
  elements.sidebar.classList.toggle("is-open", isOpen);
  elements.appShell.classList.toggle("is-menu-open", isOpen);
  elements.mobileMenu.setAttribute("aria-expanded", String(isOpen));
  elements.mobileMenu.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
}

elements.mobileMenu.addEventListener("click", () => {
  setMobileMenuOpen(!elements.sidebar.classList.contains("is-open"));
});

document.addEventListener("click", (event) => {
  const profileLink = event.target.closest("[data-client-profile]");
  if (profileLink) {
    event.preventDefault();
    event.stopPropagation();
    openClientProfile(profileLink.dataset.clientProfile);
    return;
  }
}, true);

document.addEventListener("click", (event) => {
  if (!elements.sidebar.classList.contains("is-open") || !(event.target instanceof Node)) return;
  if (!elements.sidebar.contains(event.target) && !elements.mobileMenu.contains(event.target)) {
    setMobileMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMobileMenuOpen(false);
});

elements.themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.error("Não foi possível salvar a preferência de tema.", error);
    announce("O tema foi alterado, mas a preferência não pôde ser salva.");
  }
});

elements.cloudLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isCloudEnvironment() || !supabaseClient) {
    showAuthError("A conexão com o Supabase não está configurada. Confira as instruções de configuração.");
    return;
  }

  const submitButton = elements.cloudLoginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showAuthError("");
  try {
    const formData = new FormData(elements.cloudLoginForm);
    const identifier = String(formData.get("identifier")).trim().toLowerCase();
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: identifier.includes("@") ? identifier : `${identifier}@${TEAM_AUTH_DOMAIN}`,
      password: String(formData.get("password")),
    });
    if (error) throw error;
    await enterCloud(data.user || data.session.user);
  } catch (error) {
    console.error("Não foi possível iniciar a sessão no Supabase.", error);
    showAuthError(`Não foi possível entrar. ${error.message}`);
  } finally {
    submitButton.disabled = false;
  }
});

elements.passwordChangeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isCloudEnvironment() || !supabaseClient) {
    elements.passwordChangeError.textContent = "A alteração de senha só está disponível no ambiente cloud.";
    elements.passwordChangeError.hidden = false;
    return;
  }
  const formData = new FormData(elements.passwordChangeForm);
  const password = String(formData.get("password"));
  const confirmation = String(formData.get("passwordConfirmation"));
  if (password.length < 8 || password.length > 72) {
    elements.passwordChangeError.textContent = "A senha deve ter entre 8 e 72 caracteres.";
    elements.passwordChangeError.hidden = false;
    return;
  }
  if (password !== confirmation) {
    elements.passwordChangeError.textContent = "As senhas não coincidem.";
    elements.passwordChangeError.hidden = false;
    return;
  }

  const submitButton = elements.passwordChangeForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  elements.passwordChangeError.hidden = true;
  try {
    const { data: currentSession, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    if (!currentSession.session) throw new Error("Sua sessão expirou. Saia e entre novamente.");
    const loginEmail = currentAuthUser && typeof currentAuthUser.email === "string"
      ? currentAuthUser.email
      : "";
    if (!loginEmail) throw new Error("Não foi possível identificar sua conta. Saia e entre novamente.");
    const { data, error } = await supabaseClient.functions.invoke("manage-team", {
      body: { action: "change-temporary-password", password },
      headers: { Authorization: `Bearer ${currentSession.session.access_token}` },
    });
    if (error) throw new Error(await getFunctionErrorMessage(error, data));
    const { data: signInData, error: signInError } = await supabaseClient.auth.signInWithPassword({
      email: loginEmail,
      password,
    });
    if (signInError) {
      throw new Error("A senha foi atualizada, mas não foi possível entrar automaticamente. Saia e entre com a nova senha.");
    }
    await enterCloud(signInData.user || signInData.session.user);
    elements.passwordChangeForm.reset();
  } catch (error) {
    console.error("Não foi possível trocar a senha inicial.", error);
    elements.passwordChangeError.textContent = error.message || "Não foi possível trocar a senha. Tente novamente.";
    elements.passwordChangeError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});

elements.passwordChangeSignOut.addEventListener("click", async () => {
  if (!isCloudEnvironment() || !supabaseClient) return;
  const button = elements.passwordChangeSignOut;
  button.disabled = true;
  elements.passwordChangeError.hidden = true;
  try {
    const { error } = await supabaseClient.auth.signOut({ scope: "local" });
    if (error) throw error;
    clearSessionUserState();
    showAuthScreen("");
  } catch (error) {
    console.error("Não foi possível encerrar a sessão temporária.", error);
    elements.passwordChangeError.textContent = error.message || "Não foi possível sair da conta.";
    elements.passwordChangeError.hidden = false;
  } finally {
    button.disabled = false;
  }
});

elements.initializationRetry.addEventListener("click", () => {
  elements.initializationRetry.disabled = true;
  initializeApp().finally(() => {
    elements.initializationRetry.disabled = false;
  });
});

elements.enterDemo.addEventListener("click", enterDemoEnvironment);
elements.enterDemoAuth.addEventListener("click", enterDemoEnvironment);
elements.enterDemoStartup.addEventListener("click", enterDemoEnvironment);
elements.demoRetry.addEventListener("click", enterDemoEnvironment);
elements.exitDemo.addEventListener("click", exitDemoEnvironment);
elements.demoProfileSelect.addEventListener("change", (event) => {
  void switchDemoProfile(event.target.value);
});
elements.demoCompanySelect.addEventListener("change", (event) => {
  void switchDemoCompany(event.target.value);
});

elements.cloudSignOut.addEventListener("click", async () => {
  if (!isCloudEnvironment()) return;
  if (!supabaseClient) return;
  elements.cloudSignOut.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    clearSessionUserState();
    showAuthScreen("");
  } catch (error) {
    console.error("Não foi possível encerrar a sessão do Supabase.", error);
    announce("Não foi possível sair da conta. Tente novamente.");
  } finally {
    elements.cloudSignOut.disabled = false;
  }
});

elements.exportLocalData.addEventListener("click", () => {
  if (isDemoEnvironment()) {
    announce("A exportação de dados não está disponível no ambiente DEMO.");
    return;
  }
  const exportData = {
    format: "acegua-security-data-v1",
    exportedAt: new Date().toISOString(),
    orders,
    clients,
    catalogItems,
    financialTransactions: financialTransactions.map(normalizeFinanceTransaction),
    financialDeclarations,
    accountsReceivable,
    receivablePayments,
  };
  const file = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
  const url = window.URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `acegua-dados-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.URL.revokeObjectURL(url);
  announce("Cópia dos dados preparada para baixar.");
});

async function importRecordsToCloud(importedData) {
  if (!isCloudEnvironment()) {
    throw new Error("A importação para o banco da equipe está bloqueada fora do ambiente cloud.");
  }
  const importedOrdersData = importedData.orders || [];
  const importedClients = importedData.clients || [];
  const importedCatalog = Array.isArray(importedData.catalogItems)
    ? importedData.catalogItems.map(normalizeCatalogItem)
    : importedData.catalogItems || [];
  const importedTransactions = importedData.financialTransactions || [];
  const importedDeclarations = importedData.financialDeclarations || [];
  const importedReceivables = importedData.accountsReceivable || [];
  const importedReceivablePayments = importedData.receivablePayments || [];
  if (![importedOrdersData, importedClients, importedCatalog, importedTransactions, importedDeclarations, importedReceivables, importedReceivablePayments].every(Array.isArray)) {
    throw new Error("O arquivo não contém listas válidas de ordens, clientes, catálogo e movimentações financeiras.");
  }
  if (importedDeclarations.length || importedReceivables.length || importedReceivablePayments.length) {
    throw new Error("O banco da equipe não importa declarações, contas a receber ou pagamentos de saldo. Preserve esses registros no arquivo de cópia e registre-os no fluxo de conferência antes de importar os demais dados.");
  }
  const importedClientIds = new Set(importedClients.map((client) => client.id));
  const importedOrders = importedOrdersData
    .map(normalizeServiceOrder)
    .map((order) => order.clientId && importedClientIds.has(order.clientId)
      ? order
      : { ...order, clientId: null });
  const importedOrderItems = importedOrders.flatMap((order) => {
    if (!Array.isArray(order.serviceOrderItems)) return [];
    if (order.serviceOrderItems.some((item) => !item || typeof item !== "object")) {
      throw new Error(`O arquivo contém uma composição inválida na OS ${order.id}.`);
    }
    return order.serviceOrderItems.map((item) => ({ order, item }));
  });
  const importedQuotes = new Map(importedOrders.filter((order) => !order.sourceQuoteId).map((order) => [order.id, order]));
  const convertedOrders = importedOrders.filter((order) => order.sourceQuoteId);
  const convertedQuoteIds = new Set();
  convertedOrders.forEach((order) => {
    const sourceQuote = importedQuotes.get(order.sourceQuoteId);
    if (!sourceQuote || !isApprovedQuote(sourceQuote) || convertedQuoteIds.has(order.sourceQuoteId)) {
      throw new Error("O arquivo contém uma OS convertida sem orçamento aprovado correspondente, ou mais de uma conversão para o mesmo orçamento.");
    }
    convertedQuoteIds.add(order.sourceQuoteId);
  });
  const originalOrders = importedOrders.filter((order) => !order.sourceQuoteId);
  const containsClientLinks = importedOrders.some((order) => order.clientId)
    || importedTransactions.some((record) => {
      const linkedOrder = importedOrders.find((order) => order.id === record.serviceOrderId);
      return Boolean(
        (linkedOrder && linkedOrder.clientId)
        || (record.clientId && importedClientIds.has(record.clientId)),
      );
    });
  if (containsClientLinks && !hasPermission("clients.view")) {
    throw new Error("A importação de vínculos com clientes exige a permissão clients.view.");
  }
  if (importedOrderItems.length && !hasPermission("orders.edit")) {
    throw new Error("A importação da composição das OS exige a permissão orders.edit.");
  }
  if (importedCatalog.some((item) => !hasCompanyAccess(item.company))) {
    throw new Error("A importação do catálogo contém itens de uma empresa sem acesso para este usuário.");
  }
  const preparedImportedOrderItems = importedOrderItems.map(({ order, item }) => {
    const plannedQuantity = Number(item.plannedQuantity);
    const executedQuantity = Number(item.executedQuantity);
    const saleUnitPrice = Number(item.saleUnitPrice);
    const costUnitPrice = item.costUnitPrice === null || item.costUnitPrice === undefined
      ? null
      : Number(item.costUnitPrice);
    if (typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !item.name
      || !["servico", "produto", "material"].includes(item.kind)
      || typeof item.unit !== "string" || !item.unit || item.unit.length > 30 || !isValidItemQuantity(plannedQuantity)
      || !isValidItemQuantity(executedQuantity, true)
      || !["pending", "in_progress", "completed", "not_executed"].includes(item.status)
      || (item.status === "completed" && executedQuantity <= 0)
      || (item.status === "not_executed" && executedQuantity !== 0)
      || !Number.isFinite(saleUnitPrice) || saleUnitPrice < 0
      || (costUnitPrice !== null && (!Number.isFinite(costUnitPrice) || costUnitPrice < 0))
      || String(item.notes || "").length > 1000) {
      throw new Error(`O arquivo contém um item inválido na OS ${order.id}.`);
    }
    const catalogItem = importedCatalog.find((entry) => entry.id === item.catalogItemId
      && entry.company === order.company);
    return {
      order,
      item,
      plannedQuantity,
      executedQuantity,
      saleUnitPrice,
      costUnitPrice,
      catalogItemId: catalogItem ? catalogItem.id : null,
    };
  });
  if (orders.length + clients.length + catalogItems.length + financialTransactions.length > 0) {
    throw new Error("A importação só está disponível quando o banco da equipe está vazio.");
  }

  const total = importedOrders.length + importedClients.length + importedCatalog.length + importedTransactions.length;
  if (total === 0) throw new Error("O arquivo não contém cadastros para importar.");
  if (!window.confirm(`Importar ${importedOrders.length} ordens, ${importedOrderItems.length} itens de OS, ${importedClients.length} clientes, ${importedCatalog.length} itens de catálogo e ${importedTransactions.length} movimentações financeiras para o banco da equipe?`)) return;

  if (importedClients.length) {
    const { error } = await supabaseClient.from("clients").insert(importedClients.map((record) => collectionToCloud(CLIENT_STORAGE_KEY, record)));
    if (error) throw error;
  }
  if (importedCatalog.length) {
    const { error } = await supabaseClient.from("catalog_items").insert(importedCatalog.map((record) => collectionToCloud(CATALOG_STORAGE_KEY, record)));
    if (error) throw error;
  }
  if (importedOrders.length) {
    if (originalOrders.length) {
      const { error } = await supabaseClient.from("service_orders").insert(originalOrders.map(orderToCloud));
      if (error) throw error;
    }
    if (convertedOrders.length) {
      const { error } = await supabaseClient.from("service_orders").insert(convertedOrders.map(orderToCloud));
      if (error) throw error;
    }
  }
  for (const snapshot of preparedImportedOrderItems) {
    const { error } = await supabaseClient.rpc("restore_service_order_item_snapshot", {
      p_id: snapshot.item.id,
      p_service_order_id: snapshot.order.id,
      p_catalog_item_id: snapshot.catalogItemId,
      p_source_quote_line_id: snapshot.item.sourceQuoteLineId ? String(snapshot.item.sourceQuoteLineId) : null,
      p_name: snapshot.item.name,
      p_description: String(snapshot.item.description || ""),
      p_kind: snapshot.item.kind,
      p_unit: snapshot.item.unit,
      p_planned_quantity: snapshot.plannedQuantity,
      p_executed_quantity: snapshot.executedQuantity,
      p_status: snapshot.item.status,
      p_notes: String(snapshot.item.notes || ""),
      p_cost_unit_price: snapshot.costUnitPrice,
      p_sale_unit_price: snapshot.saleUnitPrice,
    });
    if (error) throw error;
  }
  if (importedTransactions.length) {
    const { error } = await supabaseClient.from("financial_transactions").insert(importedTransactions.map((record) => {
      const linkedOrder = importedOrders.find((order) => order.id === record.serviceOrderId);
      const orderClientId = linkedOrder && importedClientIds.has(linkedOrder.clientId)
        ? linkedOrder.clientId
        : null;
      const importedClientId = record.clientId && importedClientIds.has(record.clientId)
        ? record.clientId
        : null;
      const clientId = orderClientId || importedClientId;
      const company = linkedOrder ? linkedOrder.company : normalizeCompany(record.company);
      return collectionToCloud(FINANCE_STORAGE_KEY, { ...record, clientId, company });
    }));
    if (error) throw error;
  }
  await loadCloudData(currentAuthUser);
  announce("Dados importados para o banco da equipe.");
}

elements.importLocalData.addEventListener("click", async () => {
  if (!isCloudEnvironment()) return;
  elements.importLocalData.disabled = true;
  try {
    if (hasImportableLocalData()) {
      await importRecordsToCloud({
        orders: readLocalRecords(STORAGE_KEY),
        clients: readLocalRecords(CLIENT_STORAGE_KEY),
        catalogItems: readLocalRecords(CATALOG_STORAGE_KEY),
        financialTransactions: readLocalRecords(FINANCE_STORAGE_KEY),
        financialDeclarations: readLocalRecords(FINANCIAL_DECLARATIONS_STORAGE_KEY),
        accountsReceivable: readLocalRecords(RECEIVABLES_STORAGE_KEY),
        receivablePayments: readLocalRecords(RECEIVABLE_PAYMENTS_STORAGE_KEY),
      });
    } else {
      elements.localDataFile.click();
    }
  } catch (error) {
    console.error("Não foi possível importar os dados locais.", error);
    announce(error.message);
  } finally {
    elements.importLocalData.disabled = false;
  }
});

elements.localDataFile.addEventListener("change", async () => {
  if (!isCloudEnvironment()) {
    elements.localDataFile.value = "";
    announce("A importação para a equipe não está disponível no ambiente DEMO.");
    return;
  }
  const [file] = elements.localDataFile.files;
  if (!file) return;
  try {
    const importedData = JSON.parse(await file.text());
    await importRecordsToCloud(importedData);
  } catch (error) {
    console.error("Não foi possível importar o arquivo de dados.", error);
    announce(error.message || "Não foi possível importar esse arquivo.");
  } finally {
    elements.localDataFile.value = "";
  }
});

function navigateToPage(page, activeLink, clientId = null) {
  if (!canAccessPage(page)) {
    announce("Seu cargo não permite acessar esta área.");
    return false;
  }
  if (page === "clientes" && clientId && !clients.some((client) => client.id === clientId)) {
    announce("O cliente solicitado não está disponível.");
    return false;
  }
  if (page !== "clientes" || !clientId) clientProfileReturnState = null;
  activeClientProfileId = page === "clientes" ? clientId : null;
  elements.clientsDirectoryView.hidden = page === "clientes" && Boolean(clientId);
  elements.clientProfileView.hidden = page !== "clientes" || !clientId;
  if (!activeClientProfileId) clearClientProfileData();
  const isQuotePage = page === "orcamentos";
  if (isQuotePage) activeFilter = "orcamento";
  else if (page === "inicio" || page === "ordens") activeFilter = "todas";

  const visiblePage = page === "orcamentos" ? "ordens" : page;
  document.querySelectorAll(".app-page").forEach((section) => {
    section.hidden = section.dataset.page !== visiblePage;
  });
  const ordersPanel = document.querySelector(".orders-panel");
  const ordersPage = ordersPanel.closest(".app-page");
  ordersPage.classList.toggle("quotes-page-mode", isQuotePage);
  ordersPage.querySelector(".page-heading h1").textContent = isQuotePage ? "Orçamentos" : "Ordens de serviço";
  ordersPage.querySelector(".page-heading .heading-copy").textContent = isQuotePage
    ? "Acompanhe as propostas, gere ordens para os orçamentos aprovados e consulte os PDFs."
    : "Consulte e acompanhe os atendimentos da equipe.";
  ordersPage.querySelector(".orders-page-kicker").textContent = isQuotePage ? "PROPOSTAS COMERCIAIS" : "ATENDIMENTOS";
  ordersPanel.classList.toggle("is-quotes-view", isQuotePage);
  ordersPanel.querySelector(".panel-heading h2").textContent = isQuotePage ? "Orçamentos" : "Ordens de serviço";
  ordersPanel.querySelector(".panel-heading p").textContent = isQuotePage
    ? "Consulte propostas, converta orçamentos aprovados e gere PDFs."
    : "Acompanhe os atendimentos da sua equipe.";
  elements.empty.querySelector("strong").textContent = isQuotePage ? "Nenhum orçamento encontrado" : "Nenhuma ordem encontrada";
  elements.empty.querySelector("p").textContent = isQuotePage
    ? "Crie um orçamento ou tente outro termo de busca."
    : "Tente outro termo ou ajuste o filtro.";
  elements.search.placeholder = isQuotePage ? "Buscar orçamento..." : "Buscar ordem...";
  elements.search.setAttribute("aria-label", isQuotePage ? "Buscar orçamento" : "Buscar ordem de serviço");
  document.querySelector(".orders-toolbar .filter-tabs").setAttribute("aria-label", isQuotePage ? "Filtrar orçamentos" : "Filtrar ordens de serviço");
  elements.newOrderFromList.hidden = !hasPermission("orders.create") || isQuotePage;
  elements.newQuoteFromList.hidden = !hasPermission("orders.create") || !isQuotePage;
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
  elements.search.value = "";
  if (["inicio", "ordens", "orcamentos"].includes(page)) renderOrders();
  if (page === "agenda") renderAgenda();
  if (["inicio", "agenda"].includes(page)) loadWeatherForecast();
  if (page === "financeiro") renderFinance();

  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    const isActive = link === activeLink;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const labels = { inicio: "Visão geral", ordens: "Ordens de serviço", agenda: "Agenda", orcamentos: "Orçamentos", clientes: "Clientes", catalogo: "Catálogo", equipe: "Equipe", financeiro: "Financeiro" };
  document.querySelector("#current-page-label").textContent = labels[page] || labels.inicio;
  setMobileMenuOpen(false);

  if (page === "clientes") renderClients();
  if (page === "catalogo") renderCatalog();
  if (page === "equipe") {
    if (activeTeamTab === "users" && !["team.view", "users.manage", "users.delete"].some(hasPermission)) activeTeamTab = "roles";
    if (activeTeamTab === "roles" && !["team.view", "roles.manage", "roles.delete"].some(hasPermission)) activeTeamTab = "users";
    updateTeamTabs();
    renderTeam();
  }
  if (page === "ordens" || page === "orcamentos") {
    window.setTimeout(() => document.querySelector("#ordens").scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return true;
}

function updateTeamTabs() {
  const usersTab = document.querySelector("#team-users-tab");
  const rolesTab = document.querySelector("#team-roles-tab");
  const isUsersTab = activeTeamTab === "users";
  usersTab.hidden = !["team.view", "users.manage", "users.delete"].some(hasPermission);
  rolesTab.hidden = !["team.view", "roles.manage", "roles.delete"].some(hasPermission);
  usersTab.classList.toggle("is-selected", isUsersTab);
  rolesTab.classList.toggle("is-selected", !isUsersTab);
  usersTab.setAttribute("aria-selected", String(isUsersTab));
  rolesTab.setAttribute("aria-selected", String(!isUsersTab));
  document.querySelector("#team-users-panel").hidden = !isUsersTab;
  document.querySelector("#team-roles-panel").hidden = isUsersTab;
  const canCreateUsers = !isDemoEnvironment() && hasPermission("users.manage");
  document.querySelector("#new-team-user-button").hidden = !isUsersTab || !canCreateUsers;
  document.querySelector("#team-demo-user-notice").hidden = !isDemoEnvironment() || !isUsersTab;
  document.querySelector("#new-role-button").hidden = isUsersTab || !hasPermission("roles.manage");
}

function canAssignRole(role) {
  if (role.id === DEVELOPER_ROLE_ID) {
    return Boolean(currentProfile && currentProfile.role_id === DEVELOPER_ROLE_ID);
  }
  return Object.entries(role.permissions || {})
    .every(([permission, allowed]) => allowed !== true || hasPermission(permission));
}

function selectedTeamCompanies() {
  return Array.from(elements.teamUserForm.querySelectorAll('input[name="companies"]:checked'))
    .map((input) => input.value);
}

function syncTeamUserCompanyOptions() {
  const isDeveloperRole = elements.teamUserForm.elements.roleId.value === DEVELOPER_ROLE_ID;
  const allowedCompanies = accessibleCompanies();
  elements.teamUserForm.querySelectorAll('input[name="companies"]').forEach((input) => {
    const available = allowedCompanies.includes(input.value);
    input.closest("label").hidden = !available;
    input.disabled = isDeveloperRole || !available;
    if (isDeveloperRole) input.checked = true;
    else if (!available) input.checked = false;
  });
  document.querySelector("#team-user-companies-hint").textContent = isDeveloperRole
    ? "Developer tem acesso a todas as empresas, independentemente desta seleção."
    : "Selecione uma ou ambas as empresas. Essa escolha limita ordens, orçamentos e movimentações.";
}

function syncTeamUserExceptionOption() {
  const selectedRole = teamRoles.find((role) => role.id === elements.teamUserForm.elements.roleId.value);
  const isDeveloperRole = selectedRole && selectedRole.id === DEVELOPER_ROLE_ID;
  const roleCanComplete = Boolean(selectedRole && (
    selectedRole.id === DEVELOPER_ROLE_ID
    || selectedRole.permissions && selectedRole.permissions["orders.complete"] === true
  ));
  const roleHasExceptionPermission = Boolean(selectedRole
    && selectedRole.permissions
    && selectedRole.permissions["orders.complete_with_exception"] === true);
  const canGrantIndividually = (isCloudEnvironment() || isDemoEnvironment())
    && hasPermission("orders.complete_with_exception");
  elements.teamUserExceptionAccess.disabled = !canGrantIndividually || isDeveloperRole || !roleCanComplete;
  if (isDeveloperRole || !roleCanComplete) elements.teamUserExceptionAccess.checked = false;

  document.querySelector("#team-user-exception-hint").textContent = isDeveloperRole
    ? "Developer sempre tem acesso, independentemente desta seleção."
    : !roleCanComplete
    ? "O cargo precisa da permissão Concluir ordens antes de receber esta exceção individual."
    : canGrantIndividually
      ? roleHasExceptionPermission
        ? "O cargo já concede essa permissão a todos; esta opção adiciona uma concessão individual."
        : "Concessão individual. O cargo também precisa permitir concluir ordens."
      : "Você não pode alterar esta permissão individual com o seu acesso atual.";
}

function syncRolePermissionDependencies() {
  const dependencies = {
    "orders.view": ["orders.create", "orders.edit", "orders.complete", "orders.complete_with_exception", "orders.delete"],
    "clients.view": ["clients.create", "clients.edit", "clients.delete"],
    "catalog.view": ["catalog.create", "catalog.edit", "catalog.delete"],
    "finance.view": ["finance.create", "finance.edit", "finance.delete"],
  };
  Object.entries(dependencies).forEach(([viewPermission, actionPermissions]) => {
    const viewCheckbox = elements.rolePermissions.querySelector(`[data-permission="${viewPermission}"]`);
    const viewEnabled = Boolean(viewCheckbox && viewCheckbox.checked);
    actionPermissions.forEach((permission) => {
      const checkbox = elements.rolePermissions.querySelector(`[data-permission="${permission}"]`);
      if (!checkbox) return;
      checkbox.disabled = !hasPermission(permission) || !viewEnabled;
      if (!viewEnabled) checkbox.checked = false;
    });
  });
  const completePermission = elements.rolePermissions.querySelector('[data-permission="orders.complete"]');
  const exceptionPermission = elements.rolePermissions.querySelector('[data-permission="orders.complete_with_exception"]');
  if (exceptionPermission) {
    exceptionPermission.disabled = !hasPermission("orders.complete_with_exception")
      || !completePermission
      || !completePermission.checked;
    if (!completePermission || !completePermission.checked) exceptionPermission.checked = false;
  }
}

function renderTeam() {
  const canViewUsers = ["team.view", "users.manage", "users.delete"].some(hasPermission);
  const canManageUsers = hasPermission("users.manage");
  const canManageRoles = hasPermission("roles.manage");
  const canDeleteUsers = hasPermission("users.delete");
  const canDeleteRoles = hasPermission("roles.delete");
  const canSeeDeveloper = isDeveloper();
  const userRows = canViewUsers
    ? teamUsers.filter((user) => canSeeDeveloper || user.role_id !== DEVELOPER_ROLE_ID)
    : [];
  const visibleRoles = teamRoles.filter((role) => canSeeDeveloper || role.id !== DEVELOPER_ROLE_ID);
  elements.teamUsersTable.innerHTML = userRows.map((user) => {
    const role = Array.isArray(user.roles) ? user.roles[0] : user.roles;
    const canEdit = canManageUsers && user.user_id !== currentProfileUserId();
    const canResetPassword = !isDemoEnvironment() && canEdit && role && !role.is_system && canAssignRole(role);
    const canDelete = canDeleteUsers && user.user_id !== currentProfileUserId()
      && role && !role.is_system && user.role_id !== DEVELOPER_ROLE_ID;
    const userCompanies = role && role.id === DEVELOPER_ROLE_ID
      ? "Todas as empresas"
      : (user.companies || []).map((company) => companyLabels[company]).filter(Boolean).join(", ") || "Nenhuma";
    const roleHasExceptionPermission = Boolean(role && role.permissions && role.permissions["orders.complete_with_exception"] === true);
    const exceptionAccess = role && role.id === DEVELOPER_ROLE_ID
      ? "Developer"
      : [
        roleHasExceptionPermission ? "Cargo" : "",
        user.can_complete_orders_with_exception ? "Individual" : "",
      ].filter(Boolean).join(" + ") || "Não";
    const loginLabel = user.email.toLowerCase().endsWith(`@${TEAM_AUTH_DOMAIN}`)
      ? user.email.slice(0, -(TEAM_AUTH_DOMAIN.length + 1))
      : user.email;
    const userActions = [
      canEdit ? `<button class="row-action-text" type="button" data-edit-team-user="${escapeHtml(user.user_id)}">Alterar acesso</button>` : "",
      canResetPassword ? `<button class="row-action-text" type="button" data-reset-team-user="${escapeHtml(user.user_id)}">Redefinir senha</button>` : "",
      canDelete ? `<button class="row-action-text" type="button" data-delete-team-user="${escapeHtml(user.user_id)}">Excluir usuário</button>` : "",
    ].filter(Boolean).join("");
    return `<tr>
      <td data-label="Usuário"><div class="team-user-cell"><span class="client-avatar">${escapeHtml(initials(user.full_name || loginLabel))}</span><span class="team-user-info"><strong>${escapeHtml(user.full_name)}</strong><small>${escapeHtml(loginLabel)}</small></span></div></td>
      <td data-label="Cargo"><span class="team-role-badge">${escapeHtml(role && role.name ? role.name : "Sem cargo")}</span></td>
      <td data-label="Empresas">${escapeHtml(userCompanies)}</td>
      <td data-label="Exceção OS">${escapeHtml(exceptionAccess)}</td>
      <td data-label="Ações">${userActions ? `<div class="team-user-actions">${userActions}</div>` : '<span class="module-muted">—</span>'}</td>
    </tr>`;
  }).join("");
  elements.teamUsersEmpty.hidden = userRows.length > 0;
  document.querySelector("#team-user-count").textContent = `${userRows.length} ${userRows.length === 1 ? "usuário" : "usuários"}`;

  elements.teamRolesGrid.innerHTML = visibleRoles.map((role) => {
    const enabledPermissions = Object.values(role.permissions || {}).filter((allowed) => allowed === true).length;
    const assignedUsers = canViewUsers ? teamUsers.filter((user) => user.role_id === role.id).length : null;
    const canEdit = canManageRoles && !role.is_system && role.id !== (currentProfile && currentProfile.role_id) && canAssignRole(role);
    const canDelete = canDeleteRoles && !role.is_system && role.id !== (currentProfile && currentProfile.role_id);
    return `<article class="role-card">
      <div class="role-card-heading"><span class="role-icon" aria-hidden="true">♧</span><span class="role-hierarchy-badge">Nível ${escapeHtml(role.hierarchy)}</span>${role.is_system ? '<span class="system-role-badge">PROTEGIDO</span>' : ""}</div>
      <h3>${escapeHtml(role.name)}</h3>
      <p>${escapeHtml(role.description || "Sem descrição para este cargo.")}</p>
      <div class="role-card-meta"><span>${enabledPermissions} ${enabledPermissions === 1 ? "permissão" : "permissões"}</span>${assignedUsers === null ? "" : `<span>${assignedUsers} ${assignedUsers === 1 ? "usuário" : "usuários"}</span>`}</div>
      <div class="role-card-actions">
        ${canEdit ? `<button class="button button-secondary role-edit-button" type="button" data-edit-role="${escapeHtml(role.id)}">Editar cargo</button>` : ""}
        ${canDelete ? `<button class="row-action-text" type="button" data-delete-role="${escapeHtml(role.id)}">Excluir cargo</button>` : ""}
      </div>
    </article>`;
  }).join("");
  elements.teamRolesEmpty.hidden = visibleRoles.length > 0;
  updateTeamTabs();
}

function openTeamUserModal(user = null) {
  if (isDemoEnvironment() && !user) {
    announce("O DEMO não permite criar contas reais. Use os perfis fictícios disponíveis no seletor de perfil.");
    return;
  }
  if (!hasPermission("users.manage")) return;
  const assignableRoles = teamRoles.filter((role) =>
    (isDeveloper() || role.id !== DEVELOPER_ROLE_ID) && canAssignRole(role)
  );
  if (assignableRoles.length === 0) {
    announce("Crie ou ajuste um cargo compatível com suas permissões antes de cadastrar usuários.");
    return;
  }

  const form = elements.teamUserForm;
  form.reset();
  const userId = form.elements.userId;
  const fullName = form.elements.fullName;
  const username = form.elements.username;
  const password = form.elements.password;
  const roleSelect = form.elements.roleId;
  const isEditing = Boolean(user);
  userId.value = user ? user.user_id : "";
  fullName.value = user ? user.full_name : "";
  username.value = user
    ? user.email.toLowerCase().endsWith(`@${TEAM_AUTH_DOMAIN}`)
      ? user.email.slice(0, -(TEAM_AUTH_DOMAIN.length + 1))
      : user.email
    : "";
  fullName.disabled = isEditing;
  username.disabled = isEditing;
  password.disabled = isEditing;
  password.required = !isEditing;
  document.querySelector("#temporary-password-field").hidden = isEditing;
  roleSelect.innerHTML = assignableRoles.map((role) => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.name)}</option>`).join("");
  const defaultRole = assignableRoles.find((role) => !role.is_system) || assignableRoles[0];
  if (user) roleSelect.value = user.role_id;
  else if (defaultRole) roleSelect.value = defaultRole.id;
  elements.teamUserForm.querySelectorAll('input[name="companies"]').forEach((input) => {
    input.checked = Boolean(user && Array.isArray(user.companies) && user.companies.includes(input.value));
  });
  elements.teamUserExceptionAccess.checked = Boolean(user && user.can_complete_orders_with_exception);
  syncTeamUserCompanyOptions();
  syncTeamUserExceptionOption();
  document.querySelector("#team-user-modal-title").textContent = isEditing ? "Alterar acesso" : "Novo usuário";
  document.querySelector("#team-user-modal-copy").textContent = isEditing
    ? "Atualize o cargo, as empresas e as permissões individuais desta pessoa."
    : "Crie o acesso, escolha as empresas e defina o cargo e as permissões.";
  form.querySelector('button[type="submit"]').textContent = isEditing ? "Salvar acesso" : "Criar usuário";
  elements.teamUserModal.hidden = false;
  document.body.style.overflow = "hidden";
  (isEditing ? roleSelect : fullName).focus();
}

function openTeamPasswordModal(user) {
  if (isDemoEnvironment()) {
    announce("O DEMO não possui contas de autenticação para redefinir senhas.");
    return;
  }
  if (!hasPermission("users.manage") || user.user_id === currentProfileUserId()) return;
  const form = elements.teamPasswordForm;
  form.reset();
  form.elements.userId.value = user.user_id;
  document.querySelector("#team-password-modal-copy").textContent = `Defina uma senha temporária para ${user.full_name}. A pessoa deverá alterá-la no próximo acesso.`;
  elements.teamPasswordModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.password.focus();
}

function openRoleModal(role = null) {
  if (!hasPermission("roles.manage")) return;
  if (role && (role.is_system || role.id === (currentProfile && currentProfile.role_id) || !canAssignRole(role))) {
    announce("Este cargo não pode ser editado por você.");
    return;
  }

  const form = elements.roleForm;
  form.reset();
  form.elements.roleId.value = role ? role.id : "";
  form.elements.name.value = role ? role.name : "";
  form.elements.description.value = role ? role.description : "";
  form.elements.hierarchy.value = role ? role.hierarchy : "1";
  elements.rolePermissions.innerHTML = permissionGroups.map((group) => `
    <fieldset class="permission-group">
      <legend>${escapeHtml(group.title)}</legend>
      <div class="permission-options">${group.permissions.map(([permission, label]) => `
        <label class="permission-option">
          <input type="checkbox" data-permission="${escapeHtml(permission)}" ${role && role.permissions[permission] === true ? "checked" : ""} ${hasPermission(permission) ? "" : "disabled"} />
          <span>${escapeHtml(label)}</span>
        </label>
      `).join("")}</div>
    </fieldset>
  `).join("");
  syncRolePermissionDependencies();
  document.querySelector("#role-modal-title").textContent = role ? "Editar cargo" : "Novo cargo";
  form.querySelector('button[type="submit"]').textContent = role ? "Salvar alterações" : "Criar cargo";
  elements.roleModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.name.focus();
}

document.querySelectorAll("[data-team-tab]").forEach((button) => {
  button.addEventListener("click", () => {
    activeTeamTab = button.dataset.teamTab;
    updateTeamTabs();
  });
});

document.querySelector("#new-team-user-button").addEventListener("click", () => openTeamUserModal());
document.querySelector("#new-role-button").addEventListener("click", () => openRoleModal());
elements.teamUserForm.elements.roleId.addEventListener("change", () => {
  syncTeamUserCompanyOptions();
  syncTeamUserExceptionOption();
});
elements.teamUsersTable.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-team-user]");
  if (deleteButton) {
    if (!hasPermission("users.delete")) return;
    const user = teamUsers.find((record) => record.user_id === deleteButton.dataset.deleteTeamUser);
    const role = user && (Array.isArray(user.roles) ? user.roles[0] : user.roles);
    if (!user || !role || role.is_system || user.user_id === currentProfileUserId()) return;
    if (!window.confirm(`Excluir o usuário "${user.full_name}"? Esta ação não pode ser desfeita.`)) return;
    void (async () => {
      deleteButton.disabled = true;
      try {
        if (isDemoEnvironment()) {
          const nextProfiles = demoProfiles.filter((profile) => profile.user_id !== user.user_id);
          if (!await saveCollection("userProfiles", nextProfiles, "o perfil fictício", { deletedId: user.user_id })) {
            throw new Error("Não foi possível excluir o perfil fictício.");
          }
        } else {
          if (!isCloudEnvironment()) throw new Error("A exclusão de usuários só está disponível no cloud e no DEMO.");
          const { data, error } = await supabaseClient.functions.invoke("manage-team", {
            body: { action: "delete-user", userId: user.user_id },
          });
          if (error) throw new Error(await getFunctionErrorMessage(error, data));
        }
        await loadTeamData();
        announce("Usuário excluído.");
      } catch (error) {
        console.error("Não foi possível excluir o usuário da equipe.", error);
        announce(error.message || "Não foi possível excluir o usuário.");
      } finally {
        deleteButton.disabled = false;
      }
    })();
    return;
  }
  if (!hasPermission("users.manage")) return;
  const resetButton = event.target.closest("[data-reset-team-user]");
  if (resetButton) {
    const user = teamUsers.find((record) => record.user_id === resetButton.dataset.resetTeamUser);
    if (user) openTeamPasswordModal(user);
    return;
  }
  const editButton = event.target.closest("[data-edit-team-user]");
  if (!editButton) return;
  const user = teamUsers.find((record) => record.user_id === editButton.dataset.editTeamUser);
  if (user && user.user_id !== currentProfileUserId()) openTeamUserModal(user);
});
elements.teamRolesGrid.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-role]");
  if (deleteButton) {
    if (!hasPermission("roles.delete")) return;
    const role = teamRoles.find((record) => record.id === deleteButton.dataset.deleteRole);
    if (!role || role.is_system || role.id === (currentProfile && currentProfile.role_id)) return;
    if (!window.confirm(`Excluir o cargo "${role.name}"? Esta ação não pode ser desfeita. Usuários vinculados precisam ser transferidos antes.`)) return;
    void (async () => {
      deleteButton.disabled = true;
      try {
        if (isDemoEnvironment()) {
          if (!await saveCollection("roles", teamRoles, "o cargo fictício", { deletedId: role.id })) {
            throw new Error("Não foi possível excluir o cargo fictício.");
          }
        } else {
          if (!isCloudEnvironment()) throw new Error("A exclusão de cargos só está disponível no cloud e no DEMO.");
          const { error } = await supabaseClient.from("roles").delete().eq("id", role.id);
          if (error) {
            if (error.code === "23503") throw new Error("Não é possível excluir este cargo enquanto houver usuários vinculados. Atribua outro cargo a essas pessoas e tente novamente.");
            throw error;
          }
        }
        await loadTeamData();
        announce("Cargo excluído.");
      } catch (error) {
        console.error("Não foi possível excluir o cargo.", error);
        announce(error.message || "Não foi possível excluir o cargo.");
      } finally {
        deleteButton.disabled = false;
      }
    })();
    return;
  }
  const button = event.target.closest("[data-edit-role]");
  if (!button || !hasPermission("roles.manage")) return;
  const role = teamRoles.find((record) => record.id === button.dataset.editRole);
  if (role) openRoleModal(role);
});
elements.teamUserForm.elements.username.addEventListener("input", (event) => {
  event.target.setCustomValidity(event.target.value.includes("..") ? "Não use dois pontos seguidos no nome de usuário." : "");
});
elements.rolePermissions.addEventListener("change", syncRolePermissionDependencies);
elements.teamUserForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isDemoEnvironment() && !elements.teamUserForm.elements.userId.value) {
    announce("O DEMO não cria contas ou novos perfis; altere os perfis fictícios disponíveis.");
    return;
  }
  if (!isDemoEnvironment() && !isCloudEnvironment()) return;
  if (!hasPermission("users.manage")) {
    announce("Seu cargo não permite gerenciar usuários.");
    return;
  }
  const form = elements.teamUserForm;
  const submitButton = form.querySelector('button[type="submit"]');
  const formData = new FormData(form);
  const userId = String(formData.get("userId") || "");
  const roleId = String(formData.get("roleId") || "");
  const companies = roleId === DEVELOPER_ROLE_ID ? ALL_COMPANIES : selectedTeamCompanies();
  if (!teamRoles.some((role) => role.id === roleId && canAssignRole(role))) {
    announce("Selecione um cargo que você tenha permissão para atribuir.");
    return;
  }
  if (companies.length === 0) {
    announce("Selecione pelo menos uma empresa para este usuário.");
    return;
  }

  submitButton.disabled = true;
  try {
    if (userId) {
      const updates = { role_id: roleId, companies };
      if (hasPermission("orders.complete_with_exception")) {
        updates.can_complete_orders_with_exception = elements.teamUserExceptionAccess.checked;
      }
      if (isDemoEnvironment()) {
        const existingProfile = demoProfiles.find((profile) => profile.user_id === userId);
        if (!existingProfile) throw new Error("O perfil fictício não está mais disponível.");
        const updatedProfile = {
          ...existingProfile,
          role_id: roleId,
          companies,
          can_complete_orders_with_exception: hasPermission("orders.complete_with_exception")
            ? elements.teamUserExceptionAccess.checked
            : existingProfile.can_complete_orders_with_exception,
        };
        const storedProfile = demoProfileForStorage(existingProfile, updatedProfile);
        if (!await saveCollection("userProfiles", demoProfiles, "o perfil fictício", {
          record: storedProfile,
          isUpdate: true,
        })) throw new Error("Não foi possível atualizar o perfil fictício.");
      } else {
        const { error } = await supabaseClient.from("user_profiles").update(updates).eq("user_id", userId);
        if (error) throw error;
      }
      announce("Acesso do usuário atualizado.");
    } else {
      const { data, error } = await supabaseClient.functions.invoke("manage-team", {
        body: {
          action: "create-user",
          fullName: String(formData.get("fullName")).trim(),
          username: String(formData.get("username")).trim().toLowerCase(),
          password: String(formData.get("password")),
          roleId,
          companies,
          canCompleteWithException: elements.teamUserExceptionAccess.checked,
        },
      });
      if (error) throw new Error(await getFunctionErrorMessage(error, data));
      announce("Usuário criado. Ele precisará trocar a senha no primeiro acesso.");
    }
    closeEntityModal(elements.teamUserModal, form);
    await loadTeamData();
  } catch (error) {
    console.error("Não foi possível salvar o usuário da equipe.", error);
    announce(error.message || "Não foi possível salvar o usuário.");
  } finally {
    submitButton.disabled = false;
  }
});

elements.roleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isDemoEnvironment() && !isCloudEnvironment()) return;
  if (!hasPermission("roles.manage")) {
    announce("Seu cargo não permite gerenciar cargos.");
    return;
  }
  const form = elements.roleForm;
  const submitButton = form.querySelector('button[type="submit"]');
  const formData = new FormData(form);
  const roleId = String(formData.get("roleId") || "");
  const permissions = Object.fromEntries(
    Array.from(elements.rolePermissions.querySelectorAll("[data-permission]"))
      .map((input) => [input.dataset.permission, input.checked]),
  );
  const roleData = {
    name: String(formData.get("name")).trim(),
    description: String(formData.get("description")).trim(),
    hierarchy: Number(formData.get("hierarchy")),
    permissions,
  };
  if (!roleData.name) {
    announce("Informe um nome para o cargo.");
    return;
  }
  if (!Number.isInteger(roleData.hierarchy) || roleData.hierarchy < 0 || roleData.hierarchy > 999) {
    announce("Informe um nível de hierarquia entre 0 e 999.");
    return;
  }
  if (!Object.values(permissions).some((allowed) => allowed)) {
    announce("Selecione ao menos uma permissão para este cargo.");
    return;
  }
  const permissionDependencies = {
    "orders.view": ["orders.create", "orders.edit", "orders.complete", "orders.complete_with_exception", "orders.delete"],
    "clients.view": ["clients.create", "clients.edit", "clients.delete"],
    "catalog.view": ["catalog.create", "catalog.edit", "catalog.delete"],
    "finance.view": ["finance.create", "finance.edit", "finance.delete"],
  };
  if (Object.entries(permissionDependencies).some(([viewPermission, actions]) =>
    actions.some((permission) => permissions[permission]) && !permissions[viewPermission]
  )) {
    announce("Para permitir ações em um módulo, habilite também a visualização desse módulo.");
    return;
  }
  if (permissions["orders.complete_with_exception"] && !permissions["orders.complete"]) {
    announce("Para concluir com exceção, habilite também a permissão Concluir ordens.");
    return;
  }
  if (Object.entries(permissions).some(([permission, allowed]) => allowed && !hasPermission(permission))) {
    announce("Você não pode conceder permissões que não possui.");
    return;
  }

  submitButton.disabled = true;
  try {
    if (isDemoEnvironment()) {
      const existingRole = teamRoles.find((role) => role.id === roleId);
      const updatedRole = {
        ...(existingRole || {}),
        ...roleData,
        id: roleId || currentDataProvider().generateId("role"),
        is_system: existingRole ? existingRole.is_system === true : false,
        updatedAt: new Date().toISOString(),
        ...(existingRole ? {} : { createdAt: new Date().toISOString() }),
      };
      if (!await saveCollection("roles", teamRoles, "o cargo fictício", {
        record: demoRoleForStorage(updatedRole),
        isUpdate: Boolean(roleId),
      })) throw new Error("Não foi possível atualizar o cargo fictício.");
    } else {
      const result = roleId
        ? await supabaseClient.from("roles").update(roleData).eq("id", roleId).select("id,hierarchy").maybeSingle()
        : await supabaseClient.from("roles").insert(roleData).select("id,hierarchy").single();
      if (result.error) throw result.error;
      if (!result.data) {
        throw new Error("O banco não atualizou o cargo. Confira se você tem a permissão necessária e se o schema do Supabase está atualizado.");
      }
      if (Number(result.data.hierarchy) !== roleData.hierarchy) {
        throw new Error(`O banco manteve o nível ${result.data.hierarchy} em vez do nível solicitado (${roleData.hierarchy}).`);
      }
    }
    closeEntityModal(elements.roleModal, form);
    await loadTeamData();
    announce(roleId ? "Cargo atualizado." : "Cargo criado.");
  } catch (error) {
    console.error("Não foi possível salvar o cargo.", error);
    announce(error.message || "Não foi possível salvar o cargo.");
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
  link.addEventListener("click", () => navigateToPage(link.dataset.page, link));
});
window.addEventListener("hashchange", handleClientProfileHashChange);

document.querySelectorAll(".is-disabled").forEach((link) => {
  link.addEventListener("click", (event) => event.preventDefault());
});

document.querySelector("#new-client-button").addEventListener("click", () => openEntityModal(elements.clientModal, elements.clientForm, "cliente", null, "cliente"));
document.querySelector("#new-catalog-item-button").addEventListener("click", () => openEntityModal(elements.catalogModal, elements.catalogForm, "item", null, "item"));
elements.newFinanceButton.addEventListener("click", () => openFinanceModal());
elements.financeMonth.addEventListener("change", renderFinance);
elements.financeKindFilter.addEventListener("change", renderFinance);
elements.financeCompanyFilter.addEventListener("change", renderFinance);
elements.financeOrderSelect.addEventListener("change", updateFinanceCompanyFromOrder);

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => {
    const modal = button.closest(".modal-backdrop");
    closeEntityModal(modal, modal.querySelector("form"));
  });
});

[elements.clientModal, elements.catalogModal, elements.financeModal, elements.teamUserModal, elements.teamPasswordModal, elements.quoteModal, elements.roleModal].forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeEntityModal(modal, modal.querySelector("form"));
  });
});

elements.clientSearch.addEventListener("input", renderClients);
elements.catalogSearch.addEventListener("input", renderCatalog);

elements.catalogImageInput.addEventListener("change", async () => {
  const file = elements.catalogImageInput.files[0];
  if (!file) return;

  const previousImage = selectedCatalogImage;
  elements.catalogImageInput.disabled = true;
  try {
    selectedCatalogImage = await createCatalogThumbnail(file);
    showCatalogImagePreview(selectedCatalogImage);
  } catch (error) {
    console.error("Não foi possível preparar a miniatura do catálogo.", error);
    selectedCatalogImage = previousImage;
    elements.catalogImageInput.value = "";
    announce(error.message);
  } finally {
    elements.catalogImageInput.disabled = false;
  }
});

document.querySelector("#remove-catalog-image").addEventListener("click", () => {
  selectedCatalogImage = "";
  elements.catalogImageInput.value = "";
  showCatalogImagePreview("");
});

document.querySelectorAll("[data-catalog-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeCatalogFilter = button.dataset.catalogFilter;
    document.querySelectorAll("[data-catalog-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
    renderCatalog();
  });
});

document.querySelectorAll("[data-catalog-status]").forEach((button) => {
  button.addEventListener("click", () => {
    activeCatalogStatus = button.dataset.catalogStatus;
    document.querySelectorAll("[data-catalog-status]").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
    renderCatalog();
  });
});

elements.catalogCompanyFilter.addEventListener("change", () => {
  activeCatalogCompany = elements.catalogCompanyFilter.value;
  renderCatalog();
});

elements.catalogForm.elements.kind.addEventListener("change", () => syncCatalogStockField(elements.catalogForm));

[elements.form, elements.orderDetailsForm, elements.quoteForm].forEach((form) => {
  form.elements.company.addEventListener("change", () => renderCatalogOptions(form.elements.company.value));
});

elements.clientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.clientForm);
  const existingId = String(formData.get("id"));
  if (!hasPermission(existingId ? "clients.edit" : "clients.create")) {
    announce("Seu cargo não permite esta ação nos clientes.");
    return;
  }
  const client = {
    id: existingId || nextRecordId(clients, "CL-"),
    name: String(formData.get("name")).trim(),
    kind: String(formData.get("kind")),
    phone: String(formData.get("phone")).trim(),
    email: String(formData.get("email")).trim(),
    address: String(formData.get("address")).trim(),
    ...(isDemoEnvironment()
      ? { company: existingId ? clients.find((record) => record.id === existingId)?.company || defaultCompany() : defaultCompany() }
      : {}),
  };
  if (!client.name) {
    announce("Informe o nome do cliente antes de salvar.");
    return;
  }

  const previousClients = clients;
  clients = existingId
    ? clients.map((record) => record.id === existingId ? client : record)
    : [client, ...clients];
  if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cliente", { record: client, isUpdate: Boolean(existingId) })) {
    clients = previousClients;
    return;
  }

  closeEntityModal(elements.clientModal, elements.clientForm);
  renderClients();
  announce(existingId ? "Cadastro do cliente atualizado." : "Cliente cadastrado com sucesso.");
});

elements.catalogForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (catalogSaveInProgress) return;
  catalogSaveInProgress = true;
  const submitButton = elements.catalogForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const formData = new FormData(elements.catalogForm);
    const existingId = String(formData.get("id"));
    if (!hasPermission(existingId ? "catalog.edit" : "catalog.create")) {
      announce("Seu cargo não permite esta ação no catálogo.");
      return;
    }
    const existingItem = existingId ? catalogItems.find((record) => record.id === existingId) : null;
    const item = {
      id: existingId || nextRecordId(catalogItems, "CT-"),
      name: String(formData.get("name")).trim(),
      kind: String(formData.get("kind")),
      category: String(formData.get("category")).trim(),
      company: String(formData.get("company")),
      unit: String(formData.get("unit")).trim(),
      costPrice: hasPermission("finance.view")
        ? Number(formData.get("costPrice"))
        : Number(existingItem && existingItem.costPrice) || 0,
      price: Number(formData.get("price")),
      reference: String(formData.get("reference") || "").trim(),
      isActive: String(formData.get("isActive")) === "true",
      tracksStock: String(formData.get("tracksStock")) === "true" && String(formData.get("kind")) !== "servico",
      description: String(formData.get("description")).trim(),
      image: selectedCatalogImage,
    };
    if (!item.name || !item.category || !item.unit || item.unit.length > 30 || !isCompany(item.company)
      || !hasCompanyAccess(item.company) || !["servico", "produto", "material"].includes(item.kind)
      || !Number.isFinite(item.costPrice) || item.costPrice < 0
      || !Number.isFinite(item.price) || item.price < 0 || item.reference.length > 80) {
      announce("Confira o nome, tipo, empresa, unidade, custo e preço do item.");
      return;
    }

    const previousItems = catalogItems;
    catalogItems = existingId
      ? catalogItems.map((record) => record.id === existingId ? item : record)
      : [item, ...catalogItems];
    if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o item do catálogo", { record: item, isUpdate: Boolean(existingId) })) {
      catalogItems = previousItems;
      return;
    }

    closeEntityModal(elements.catalogModal, elements.catalogForm);
    revealCatalogItem(item);
    renderCatalog();
    announce(existingId ? "Item do catálogo atualizado." : "Item adicionado ao catálogo.");
  } finally {
    catalogSaveInProgress = false;
    submitButton.disabled = false;
  }
});

elements.financeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (financeModalReadOnly) {
    announce("Esta movimentação está aberta somente para consulta.");
    return;
  }
  const formData = new FormData(elements.financeForm);
  const existingId = String(formData.get("id") || "");
  const existingTransaction = financialTransactions.find((transaction) => transaction.id === existingId);
  if (!hasPermission(existingId ? "finance.edit" : "finance.create")) {
    announce("Seu cargo não permite esta ação no financeiro.");
    return;
  }
  if (existingId && !existingTransaction) {
    announce("A movimentação que você tentou editar não foi encontrada.");
    return;
  }

  const amount = Number(formData.get("amount"));
  const date = String(formData.get("date") || "");
  const serviceOrderId = hasPermission("orders.view")
    ? String(formData.get("serviceOrderId") || "")
    : existingTransaction ? existingTransaction.serviceOrderId || "" : "";
  const linkedOrder = orders.find((order) => order.id === serviceOrderId);
  const company = linkedOrder
    ? normalizeCompany(linkedOrder.company)
    : serviceOrderId && existingTransaction && !hasPermission("orders.view")
      ? normalizeCompany(existingTransaction.company)
      : String(formData.get("company") || "");
  const selectedClientId = hasPermission("clients.view")
    ? clients.some((client) => client.id === elements.financeClientSelect.value)
      ? elements.financeClientSelect.value
      : ""
    : existingTransaction && existingTransaction.clientId || "";
  const shouldUseOrderClient = linkedOrder && linkedOrder.clientId
    && (!existingTransaction || existingTransaction.serviceOrderId !== serviceOrderId);
  const transaction = {
    id: existingId || nextRecordId(financialTransactions, "FIN-"),
    kind: String(formData.get("kind") || ""),
    description: String(formData.get("description") || "").trim(),
    category: String(formData.get("category") || "").trim(),
    amount,
    company,
    date,
    serviceOrderId,
    clientId: shouldUseOrderClient ? linkedOrder.clientId : selectedClientId || null,
  };
  if (!["receita", "despesa"].includes(transaction.kind)
    || !transaction.description
    || !transaction.category
    || !isCompany(company)
    || !Number.isFinite(amount)
    || amount <= 0
    || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    announce("Confira o tipo, a descrição, a categoria, a data e o valor da movimentação.");
    return;
  }
  if (serviceOrderId && hasPermission("orders.view") && !linkedOrder) {
    announce("A ordem de serviço selecionada não está disponível.");
    return;
  }

  const previousTransactions = financialTransactions;
  financialTransactions = existingId
    ? financialTransactions.map((record) => record.id === existingId ? transaction : record)
    : [transaction, ...financialTransactions];
  if (!await saveCollection(FINANCE_STORAGE_KEY, financialTransactions, "a movimentação financeira", {
    record: transaction,
    isUpdate: Boolean(existingId),
  })) {
    financialTransactions = previousTransactions;
    return;
  }

  closeEntityModal(elements.financeModal, elements.financeForm);
  renderFinance();
  announce(existingId ? "Movimentação atualizada." : "Movimentação registrada.");
});

elements.financeTable.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-transaction]");
  const deleteButton = event.target.closest("[data-delete-transaction]");
  if (editButton) {
    if (!hasPermission("finance.edit")) return;
    const transaction = financialTransactions.find((record) => record.id === editButton.dataset.editTransaction);
    if (transaction) openFinanceModal(transaction);
    return;
  }
  if (deleteButton) {
    if (!hasPermission("finance.delete")) return;
    const transaction = financialTransactions.find((record) => record.id === deleteButton.dataset.deleteTransaction);
    if (!transaction || !window.confirm(`Excluir a movimentação "${transaction.description}"?`)) return;
    const previousTransactions = financialTransactions;
    financialTransactions = financialTransactions.filter((record) => record.id !== transaction.id);
    if (!await saveCollection(FINANCE_STORAGE_KEY, financialTransactions, "as movimentações financeiras", { deletedId: transaction.id })) {
      financialTransactions = previousTransactions;
      return;
    }
    renderFinance();
    announce("Movimentação excluída.");
  }
});

elements.clientTable.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-client]");
  const deleteButton = event.target.closest("[data-delete-client]");
  if (editButton) {
    if (!hasPermission("clients.edit")) return;
    const client = clients.find((record) => record.id === editButton.dataset.editClient);
    if (client) openEntityModal(elements.clientModal, elements.clientForm, "cliente", client, "cliente");
    return;
  }
  if (deleteButton) {
    if (!hasPermission("clients.delete")) return;
    const client = clients.find((record) => record.id === deleteButton.dataset.deleteClient);
    if (!client || !window.confirm(`Excluir o cadastro de ${client.name}?`)) return;
    const previousClients = clients;
    const previousOrders = orders;
    const previousTransactions = financialTransactions;
    const nextClients = clients.filter((record) => record.id !== client.id);
    const nextOrders = orders.map((order) => order.clientId === client.id
      ? { ...order, clientId: null }
      : order);
    const nextTransactions = financialTransactions.map((transaction) => transaction.clientId === client.id
      ? { ...transaction, clientId: null }
      : transaction);
    const hasLinkedOrders = nextOrders.some((order, index) => order !== orders[index]);
    const hasLinkedTransactions = nextTransactions.some((transaction, index) => transaction !== financialTransactions[index]);

    if (isDemoEnvironment()) {
      const nextDeclarations = financialDeclarations.map((declaration) =>
        declaration.clientId === client.id ? { ...declaration, clientId: null } : declaration);
      const nextReceivables = accountsReceivable.map((receivable) =>
        receivable.clientId === client.id ? { ...receivable, clientId: null } : receivable);
      try {
        await persistLocalWorkflowCollections({
          [CLIENT_STORAGE_KEY]: nextClients,
          [STORAGE_KEY]: nextOrders,
          [FINANCE_STORAGE_KEY]: nextTransactions,
          [FINANCIAL_DECLARATIONS_STORAGE_KEY]: nextDeclarations,
          [RECEIVABLES_STORAGE_KEY]: nextReceivables,
        });
      } catch (error) {
        console.error("Não foi possível excluir o cliente e atualizar seus vínculos no DEMO.", error);
        announce(error.message || "Não foi possível excluir o cliente e seus vínculos.");
        return;
      }
      clients = nextClients;
      orders = nextOrders;
      financialTransactions = nextTransactions;
      financialDeclarations = nextDeclarations;
      accountsReceivable = nextReceivables;
      renderClients();
      renderFinance();
      announce("Cadastro do cliente excluído.");
      return;
    }

    if (!isCloudEnvironment()) {
      if (hasLinkedOrders) {
        orders = nextOrders;
        if (!await saveOrders(null)) {
          orders = previousOrders;
          return;
        }
      }
      if (hasLinkedTransactions) {
        financialTransactions = nextTransactions;
        if (!await saveCollection(FINANCE_STORAGE_KEY, financialTransactions, "as movimentações financeiras")) {
          financialTransactions = previousTransactions;
          if (hasLinkedOrders) {
            orders = previousOrders;
            if (!await saveOrders(null)) announce("Não foi possível restaurar os vínculos das ordens no armazenamento local.");
          }
          return;
        }
      }
    }

    clients = nextClients;
    if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cadastro de clientes", { deletedId: client.id })) {
      clients = previousClients;
      orders = previousOrders;
      financialTransactions = previousTransactions;
      if (!isCloudEnvironment()) {
        let rollbackFailed = false;
        if (hasLinkedOrders && !await saveOrders(null)) rollbackFailed = true;
        if (hasLinkedTransactions
          && !await saveCollection(FINANCE_STORAGE_KEY, financialTransactions, "as movimentações financeiras")) {
          rollbackFailed = true;
        }
        if (rollbackFailed) {
          announce("O cliente foi mantido, mas não foi possível restaurar todos os vínculos no armazenamento local.");
        }
      }
      return;
    }
    if (isCloudEnvironment()) {
      orders = nextOrders;
      financialTransactions = nextTransactions;
    }
    renderClients();
    renderFinance();
    announce("Cadastro do cliente excluído.");
  }
});

elements.catalogGrid.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-item]");
  const statusButton = event.target.closest("[data-toggle-catalog-status]");
  const deleteButton = event.target.closest("[data-delete-catalog-item]");
  if (editButton) {
    if (!hasPermission("catalog.edit")) return;
    const item = catalogItems.find((record) => record.id === editButton.dataset.editItem);
    if (item) openEntityModal(elements.catalogModal, elements.catalogForm, "item", item, "item");
    return;
  }
  if (deleteButton) {
    const item = catalogItems.find((record) => record.id === deleteButton.dataset.deleteCatalogItem);
    if (!item || !isDeveloper() || !hasCompanyAccess(item.company)) return;
    if (!window.confirm(`Excluir definitivamente "${item.name}" (${item.id})? O vínculo ao cadastro nas OS poderá ser removido, mas as cópias históricas de nome e valores serão preservadas. Esta ação não pode ser desfeita.`)) return;
    const previousItems = catalogItems;
    deleteButton.disabled = true;
    if (isDemoEnvironment()) {
      const nextItems = catalogItems.filter((record) => record.id !== item.id);
      const nextOrders = orders.map((order) => ({
        ...order,
        quoteItems: (order.quoteItems || []).map((quoteItem) =>
          quoteItem.catalogItemId === item.id ? { ...quoteItem, catalogItemId: null } : quoteItem),
        serviceOrderItems: (order.serviceOrderItems || []).map((orderItem) =>
          orderItem.catalogItemId === item.id ? { ...orderItem, catalogItemId: null } : orderItem),
      }));
      try {
        await runDemoProviderOperation(() => currentDataProvider().saveCollectionsAtomically({
          [CATALOG_STORAGE_KEY]: nextItems,
          [STORAGE_KEY]: nextOrders,
        }, { companyScope: demoCompanyScope() }));
        catalogItems = nextItems;
        orders = nextOrders;
      } catch (error) {
        console.error("Não foi possível excluir o item e atualizar os vínculos no DEMO.", error);
        announce(error.message || "Não foi possível excluir o item do catálogo.");
        deleteButton.disabled = false;
        return;
      }
    } else {
      catalogItems = catalogItems.filter((record) => record.id !== item.id);
      if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o item do catálogo", { deletedId: item.id, verifyDeleted: true })) {
        catalogItems = previousItems;
        renderCatalog();
        return;
      }
    }
    renderCatalog();
    announce(`Item "${item.name}" excluído do catálogo.`);
    return;
  }
  if (statusButton) {
    const item = catalogItems.find((record) => record.id === statusButton.dataset.toggleCatalogStatus);
    const nextActive = statusButton.dataset.nextActive === "true";
    if (!item || !hasCompanyAccess(item.company)
      || (nextActive ? !hasPermission("catalog.edit") : !hasPermission("catalog.delete"))) return;
    if (!window.confirm(`${nextActive ? "Reativar" : "Inativar"} "${item.name}"? O item permanecerá no histórico do catálogo.`)) return;
    const previousItems = catalogItems;
    const updatedItem = { ...item, isActive: nextActive };
    catalogItems = catalogItems.map((record) => record.id === item.id ? updatedItem : record);
    if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o item do catálogo", { record: updatedItem, isUpdate: true })) {
      catalogItems = previousItems;
      return;
    }
    renderCatalog();
    announce(nextActive ? "Item reativado no catálogo." : "Item inativado e preservado no histórico.");
  }
});

initializePwa();
initializeApp();
