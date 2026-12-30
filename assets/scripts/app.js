const STORAGE_KEY = "acegua-service-orders-v1";
const CLIENT_STORAGE_KEY = "acegua-clients-v1";
const CATALOG_STORAGE_KEY = "acegua-catalog-v1";
const FINANCE_STORAGE_KEY = "acegua-financial-transactions-v1";
const FINANCE_WALLETS_STORAGE_KEY = "acegua-financial-wallets-v1";
const FINANCE_EXCHANGE_RATES_STORAGE_KEY = "acegua-financial-exchange-rates-v1";
const FINANCIAL_TRANSFERS_STORAGE_KEY = "acegua-financial-transfers-v1";
const FINANCIAL_DECLARATIONS_STORAGE_KEY = "acegua-financial-declarations-v1";
const RECEIVABLES_STORAGE_KEY = "acegua-accounts-receivable-v1";
const RECEIVABLE_PAYMENTS_STORAGE_KEY = "acegua-receivable-payments-v1";
const PAYABLES_STORAGE_KEY = "acegua-accounts-payable-v1";
const PAYABLE_PAYMENTS_STORAGE_KEY = "acegua-payable-payments-v1";
const PAYABLE_RECURRENCES_STORAGE_KEY = "acegua-payable-recurrences-v1";
const FINANCIAL_RECONCILIATIONS_STORAGE_KEY = "acegua-financial-reconciliations-v1";
const FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY = "acegua-financial-period-closures-v1";
const STOCK_MOVEMENTS_STORAGE_KEY = "acegua-stock-movements-v1";
const PURCHASE_LIST_STORAGE_KEY = "acegua-purchase-list-v1";
const LEGACY_STORAGE_KEYS = [
  STORAGE_KEY, CLIENT_STORAGE_KEY, CATALOG_STORAGE_KEY, FINANCE_STORAGE_KEY,
  FINANCE_WALLETS_STORAGE_KEY, FINANCE_EXCHANGE_RATES_STORAGE_KEY,
  FINANCIAL_TRANSFERS_STORAGE_KEY, FINANCIAL_DECLARATIONS_STORAGE_KEY,
  RECEIVABLES_STORAGE_KEY, RECEIVABLE_PAYMENTS_STORAGE_KEY,
  PAYABLES_STORAGE_KEY, PAYABLE_PAYMENTS_STORAGE_KEY, PAYABLE_RECURRENCES_STORAGE_KEY,
  FINANCIAL_RECONCILIATIONS_STORAGE_KEY, FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY,
  STOCK_MOVEMENTS_STORAGE_KEY, PURCHASE_LIST_STORAGE_KEY,
];
const WEATHER_CACHE_KEY = "acegua-weather-forecast-v1";
const WEATHER_REQUEST_STATE_KEY = "acegua-weather-request-state-v1";
const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const WEATHER_CACHE_JITTER_MS = 10 * 60 * 1000;
const WEATHER_STALE_LIMIT_MS = 12 * 60 * 60 * 1000;
const FINANCE_DUE_NOTIFICATION_PREFERENCE_KEY = "acegua-finance-due-notifications-v1";
const FINANCE_DUE_NOTIFICATION_STATE_KEY = "acegua-finance-due-notification-state-v1";
const FINANCE_DUE_ALERT_DAYS = 7;
const WEATHER_TIME_ZONE = "America/Sao_Paulo";
const WEATHER_API_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-31.8653&lon=-54.1672";
const COMPANY_CENOURA_TECH = "cenoura_tech_solutions";
const COMPANY_ACEGUA_SECURITY = "acegua_security";
const ORDER_PHOTO_BUCKET = "service-order-photos";
const CATALOG_PHOTO_BUCKET = "catalog-item-photos";
const ORDER_SIGNATURE_BUCKET = "service-order-signatures";
const ORDER_PHOTO_STORAGE_PREFIX = "storage:";
const ORDER_PHOTO_PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='120'%3E%3Crect width='160' height='120' fill='%23e8e8e8'/%3E%3C/svg%3E";
const orderPhotoSignedUrlCache = new Map();
const catalogPhotoSignedUrlCache = new Map();
const orderSignatureSignedUrlCache = new Map();
let catalogPhotoMigrationStarted = false;
const DEVELOPER_ROLE_ID = "00000000-0000-4000-8000-000000000001";
const THEME_STORAGE_KEY = "acegua-theme";
const TEAM_AUTH_DOMAIN = "users.acegua.invalid";
const companyLabels = {
  [COMPANY_CENOURA_TECH]: "Cenoura Tech Solutions",
  [COMPANY_ACEGUA_SECURITY]: "Acegua Security",
};
const ALL_COMPANIES = Object.keys(companyLabels);
const recoveryLabels = {
  nao_contatado: "Não contatado",
  contatado: "Contatado",
  aguardando_resposta: "Aguardando resposta",
  interessado: "Interessado",
  recusou: "Recusou",
  sem_resposta: "Sem resposta",
  numero_invalido: "Número inválido",
};
let activeClientStatus = "active";
let clientImportData = null;
let clientImportBusy = false;
let financeDueNotificationFingerprint = "";
let financeDueStorageErrorAnnounced = false;
let financeOverviewCompany = "";

function normalizeClient(client) {
  const company = client.company || (Array.isArray(client.companies) && client.companies.length === 1
    ? client.companies[0] : COMPANY_CENOURA_TECH);
  return { ...client, company, isActive: client.isActive !== false,
    documentNumber: client.documentNumber || "", city: client.city || "",
    recoveryStatus: client.recoveryStatus || "nao_contatado",
    recoveryNotes: client.recoveryNotes || "", recoveryUpdatedAt: client.recoveryUpdatedAt || null,
    recoveryHistory: Array.isArray(client.recoveryHistory) ? client.recoveryHistory : [] };
}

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
  { title: "Estoque", permissions: [
    ["stock.view", "Visualizar estoque"],
    ["stock.move", "Registrar movimentações de estoque"],
  ] },
  { title: "Financeiro", permissions: [
    ["finance.view", "Visualizar movimentações financeiras"],
    ["finance.create", "Registrar movimentações e transferências financeiras"],
    ["finance.edit", "Editar movimentações e ajustar cotações"],
    ["finance.delete", "Excluir movimentações e estornar transferências"],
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
  return dateToIsoString(date);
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
  accountMenuToggle: document.querySelector("#account-menu-toggle"),
  accountMenu: document.querySelector("#account-menu"),
  accountPasswordModal: document.querySelector("#account-password-modal"),
  accountPasswordForm: document.querySelector("#account-password-form"),
  accountPasswordError: document.querySelector("#account-password-error"),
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
  homeTodayBlock: document.querySelector("#home-today-block"),
  homeTodayList: document.querySelector("#home-today-list"),
  homeMoneyBlock: document.querySelector("#home-money-block"),
  homeMoneyBody: document.querySelector("#home-money-body"),
  homePrioritiesBlock: document.querySelector("#home-priorities-block"),
  homePrioritiesList: document.querySelector("#home-priorities-list"),
  homeUpcomingBlock: document.querySelector("#home-upcoming-block"),
  homeUpcomingList: document.querySelector("#home-upcoming-list"),
  homeRegistry: document.querySelector("#home-registry"),
  homeRegistryList: document.querySelector("#home-registry-list"),
  homeEmpty: document.querySelector("#home-empty"),
  dashboardWeatherStatus: document.querySelector("#dashboard-weather-status"),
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
  orderSignatureSection: document.querySelector("#order-signature-section"),
  orderSignatureStatus: document.querySelector("#order-signature-status"),
  orderSignatureBadge: document.querySelector("#order-signature-badge"),
  orderSignaturePreview: document.querySelector("#order-signature-preview"),
  orderSignatureImage: document.querySelector("#order-signature-image"),
  orderSignatureCaption: document.querySelector("#order-signature-caption"),
  orderSignaturePadWrap: document.querySelector("#order-signature-pad-wrap"),
  orderSignaturePad: document.querySelector("#order-signature-pad"),
  orderSignerName: document.querySelector("#order-signer-name"),
  clearOrderSignatureButton: document.querySelector("#clear-order-signature"),
  saveOrderSignatureButton: document.querySelector("#save-order-signature"),
  removeOrderSignatureButton: document.querySelector("#remove-order-signature"),
  downloadOrderReceiptButton: document.querySelector("#download-order-receipt"),
  shareOrderReceiptButton: document.querySelector("#share-order-receipt"),
  saveOrderDetailsButton: document.querySelector("#save-order-details-button"),
  completeOrderButton: document.querySelector("#complete-order-button"),
  completeOrderOverrideButton: document.querySelector("#complete-order-override-button"),
  orderItemsList: document.querySelector("#order-items-list"),
  orderItemsSummary: document.querySelector("#order-items-summary"),
  orderItemAddPanel: document.querySelector("#order-item-add-panel"),
  orderMaterialAddPanel: document.querySelector("#order-material-add-panel"),
  orderItemCatalogSelect: document.querySelector("#order-item-catalog-select"),
  orderItemPlannedQuantity: document.querySelector("#order-item-planned-quantity"),
  orderItemNotes: document.querySelector("#order-item-notes"),
  addOrderItemButton: document.querySelector("#add-order-item-button"),
  orderMaterialCatalogSelect: document.querySelector("#order-material-catalog-select"),
  orderMaterialQuantity: document.querySelector("#order-material-quantity"),
  orderMaterialNotes: document.querySelector("#order-material-notes"),
  addOrderMaterialButton: document.querySelector("#add-order-material-button"),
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
  receivablesTable: document.querySelector("#receivables-list"),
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
  financeTableElement: document.querySelector("#finance-table"),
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
  financeWalletSelect: document.querySelector("#finance-wallet-select"),
  financeTransactionCurrency: document.querySelector("#finance-transaction-currency"),
  financeWalletModal: document.querySelector("#finance-wallet-modal"),
  financeWalletForm: document.querySelector("#finance-wallet-form"),
  financeWalletList: document.querySelector("#finance-wallet-list"),
  financeWalletsEmpty: document.querySelector("#finance-wallets-empty"),
  financeCenouraWalletTotal: document.querySelector("#finance-cenoura-wallet-total"),
  financeAceguaWalletTotal: document.querySelector("#finance-acegua-wallet-total"),
  financeCenouraSummaryWalletTotal: document.querySelector("#finance-cenoura-summary-wallet-total"),
  financeAceguaSummaryWalletTotal: document.querySelector("#finance-acegua-summary-wallet-total"),
  newFinanceWallet: document.querySelector("#new-finance-wallet"),
  financeExchangeRateForm: document.querySelector("#finance-exchange-rate-form"),
  financeCurrentRate: document.querySelector("#finance-current-rate"),
  financeRateHistory: document.querySelector("#finance-rate-history"),
  financialTransfersSection: document.querySelector("#financial-transfers-section"),
  newFinancialTransfer: document.querySelector("#new-financial-transfer"),
  financialTransfersTable: document.querySelector("#financial-transfers-table"),
  financialTransfersList: document.querySelector("#financial-transfers-list"),
  financialTransfersEmpty: document.querySelector("#financial-transfers-empty"),
  financialTransferForm: document.querySelector("#financial-transfer-form"),
  financialTransferModal: document.querySelector("#financial-transfer-modal"),
  financialTransferDetailModal: document.querySelector("#financial-transfer-detail-modal"),
  financialTransferDetail: document.querySelector("#financial-transfer-detail"),
  financialTransferReversalReason: document.querySelector("#financial-transfer-reversal-reason"),
  financialTransferReverseButton: document.querySelector("#reverse-financial-transfer"),
  financialTransferCompanyFilter: document.querySelector("#financial-transfer-company-filter"),
  financialTransferWalletFilter: document.querySelector("#financial-transfer-wallet-filter"),
  financialTransferCurrencyFilter: document.querySelector("#financial-transfer-currency-filter"),
  financialTransferFromFilter: document.querySelector("#financial-transfer-from-filter"),
  financialTransferToFilter: document.querySelector("#financial-transfer-to-filter"),
  financialTransferSourceWallet: document.querySelector("#financial-transfer-form [name='sourceWalletId']"),
  financialTransferDestinationWallet: document.querySelector("#financial-transfer-form [name='destinationWalletId']"),
  financialTransferDestinationPreview: document.querySelector("#financial-transfer-destination-preview"),
  financialTransferSourcePreview: document.querySelector("#financial-transfer-source-preview"),
  financialTransferFxFields: document.querySelector("#financial-transfer-fx-fields"),
  financialTransferFxReasonField: document.querySelector("#financial-transfer-fx-reason-field"),
  financialTransferFxRateHint: document.querySelector("#financial-transfer-rate-hint"),
  financialTransferReversalField: document.querySelector("#financial-transfer-reversal-field"),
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
let currentPage = null;
let agendaTodayOnly = false;
let activeCatalogFilter = "todos";
let activeCatalogStatus = "ativos";
let activeCatalogCompany = "all";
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
let catalogRefreshRequired = false;
let financialTransactions = [];
let financialWallets = [];
let financialExchangeRates = [];
let financialTransfers = [];
let demoAccountsPayable = [];
let demoPayablePayments = [];
let demoPayableRecurrences = [];
let demoPayableAudit = [];
let financialReconciliations = [];
let financialPeriodClosures = [];
let selectedFinancialReconciliationId = "";
let reconciliationDraftKey = "";
let reconciliationDraftMatches = [];
let orderPhotoDraft = { arrival: [], exit: [] };
let orderSignatureDraft = {
  image: "", signerName: "", signedAt: null,
  hasDrawing: false, clearedSaved: false, drawing: false, lastPoint: null,
};
let selectedCatalogImage = "";
let quoteModalReadOnly = false;
let financeModalReadOnly = false;
let pendingFinancialCompletion = null;
let financialReviewDecision = "approved";
let selectedFinancialTransferId = "";
let selectedWalletHistoryId = "";
let transferRequestFingerprint = "";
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
let legacyStorage = null;
let legacySnapshot = null;
let stockBalances = [];
let stockMovements = [];
let purchaseListItems = [];
let purchaseListSnapshot = null;
let purchaseListSequence = 0;
let purchaseListBusy = false;
let purchaseEditId = null;
let purchaseEditRevision = null;
let purchaseReceiveId = null;
let purchaseReceiveAttempt = null;
let activeStockTab = "items";
let stockAttempt = null;
let stockBusy = false;
let stockEpoch = 0;
let stockLoadSequence = 0;
let stockAlertSequence = 0;
const demoProviderOperations = new Set();
let activeTeamTab = "users";
let activeFinanceTab = "overview";
let activeFinanceAccountView = "payable";
let financeMovementSearch = "";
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
    listStockBalances: listLegacyStockBalances,
    recordStockMovement: recordLegacyStockMovement,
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
  document.querySelectorAll("[data-demo-only]").forEach((element) => {
    element.hidden = environment !== DATA_ENVIRONMENTS.DEMO;
  });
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

function resolveCatalogCompany(selectedCompany, allowedCompanies, fallbackCompany) {
  if (allowedCompanies.length > 1
    && (selectedCompany === "all" || allowedCompanies.includes(selectedCompany))) {
    return selectedCompany;
  }
  if (allowedCompanies.length === 1) return allowedCompanies[0];
  return allowedCompanies.includes(fallbackCompany) ? fallbackCompany : "all";
}

function syncCompanySelectors() {
  const allowedCompanies = isDemoEnvironment() && demoViewCompany
    ? [demoViewCompany]
    : accessibleCompanies();
  document.querySelectorAll('select[name="company"]').forEach((select) => {
    const selectedCompany = select.dataset.companyInitialized ? select.value : "";
    select.innerHTML = '<option value="">Selecione a empresa</option>' + allowedCompanies.map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
    ).join("");
    select.value = allowedCompanies.includes(selectedCompany) ? selectedCompany : "";
    select.dataset.companyInitialized = "true";
  });

  elements.catalogCompanyFilter.innerHTML = (allowedCompanies.length > 1 ? '<option value="all">Todas as empresas</option>' : "") + allowedCompanies.map((company) =>
    `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`
  ).join("");
  activeCatalogCompany = resolveCatalogCompany(activeCatalogCompany, allowedCompanies, defaultCompany());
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
    throw error;
  }
}

function readLegacyCollection(key, defaults) {
  if (!legacySnapshot || !legacySnapshot.has(key)) throw new Error("Os dados locais ainda não foram carregados.");
  const savedItems = legacySnapshot.get(key);
  if (!savedItems) return [...defaults];
  const parsedItems = JSON.parse(savedItems);
  if (!Array.isArray(parsedItems)) throw new Error("Os dados salvos não estão no formato esperado.");
  return parsedItems;
}

function currentFinancialCollection(key) {
  const collections = {
    [FINANCE_STORAGE_KEY]: financialTransactions,
    [FINANCE_WALLETS_STORAGE_KEY]: financialWallets,
    [FINANCE_EXCHANGE_RATES_STORAGE_KEY]: financialExchangeRates,
    [FINANCIAL_TRANSFERS_STORAGE_KEY]: financialTransfers,
    [RECEIVABLES_STORAGE_KEY]: accountsReceivable,
    [RECEIVABLE_PAYMENTS_STORAGE_KEY]: receivablePayments,
    [PAYABLES_STORAGE_KEY]: demoAccountsPayable,
    [PAYABLE_PAYMENTS_STORAGE_KEY]: demoPayablePayments,
    accountsPayable: demoAccountsPayable,
    payablePayments: demoPayablePayments,
  };
  return collections[key] || [];
}

function ensureNoClosedFinancialPeriodChanges(collections) {
  const protectedKeys = new Set([
    FINANCE_STORAGE_KEY,
    FINANCE_WALLETS_STORAGE_KEY,
    FINANCE_EXCHANGE_RATES_STORAGE_KEY,
    FINANCIAL_TRANSFERS_STORAGE_KEY,
    RECEIVABLES_STORAGE_KEY,
    RECEIVABLE_PAYMENTS_STORAGE_KEY,
    PAYABLES_STORAGE_KEY,
    PAYABLE_PAYMENTS_STORAGE_KEY,
    "accountsPayable",
    "payablePayments",
  ]);
  Object.entries(collections).forEach(([key, nextRecords]) => {
    if (!protectedKeys.has(key)) return;
    const previousRecords = currentFinancialCollection(key);
    const previousById = new Map(previousRecords.map((record) => [record.id, record]));
    const nextById = new Map(nextRecords.map((record) => [record.id, record]));
    const changed = [];
    previousById.forEach((record, id) => {
      if (!nextById.has(id) || JSON.stringify(record) !== JSON.stringify(nextById.get(id))) {
        changed.push(record, nextById.get(id));
      }
    });
    nextById.forEach((record, id) => {
      if (!previousById.has(id)) changed.push(record);
    });
    changed.filter(Boolean).forEach((record) => {
      const company = normalizeCompany(record.company);
      let dates = [];
      if (key === FINANCE_STORAGE_KEY) dates = [record.date];
      else if (key === FINANCIAL_TRANSFERS_STORAGE_KEY) dates = [record.transferDate];
      else if (key === RECEIVABLES_STORAGE_KEY) dates = [record.dueDate];
      else if (key === RECEIVABLE_PAYMENTS_STORAGE_KEY) dates = [record.paymentDate];
      else if (key === PAYABLES_STORAGE_KEY || key === "accountsPayable") dates = [record.issueDate, record.dueDate];
      else if (key === PAYABLE_PAYMENTS_STORAGE_KEY || key === "payablePayments") dates = [record.paymentDate];
      else if (key === FINANCE_EXCHANGE_RATES_STORAGE_KEY) dates = [record.effectiveAt];
      else if (key === FINANCE_WALLETS_STORAGE_KEY) {
        const openingDate = record.openingDate;
        const affectsClosedBalance = financialPeriodClosures.some((closure) =>
          closure.company === company && closure.status === "closed" && openingDate
          && closure.periodEnd >= openingDate);
        if (affectsClosedBalance) {
          throw new Error("A carteira possui impacto em competência fechada. Reabra o período com justificativa antes de alterá-la.");
        }
      }
      const closed = financialPeriodClosures.find((closure) => closure.company === company
        && closure.status === "closed" && dates.some((date) => date
          && date >= closure.periodStart && date <= closure.periodEnd));
      if (closed) {
        throw new Error(`A competência ${closed.periodStart.slice(0, 7)} está fechada. Reabra-a com justificativa antes de alterar registros.`);
      }
    });
  });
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
  if (key === FINANCE_WALLETS_STORAGE_KEY) return "financial_wallets";
  if (key === FINANCE_EXCHANGE_RATES_STORAGE_KEY) return "financial_exchange_rates";
  if (key === FINANCIAL_TRANSFERS_STORAGE_KEY) return "financial_transfers";
  if (key === FINANCIAL_RECONCILIATIONS_STORAGE_KEY) return "financial_reconciliations";
  if (key === FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY) return "financial_period_closures";
  return "catalog_items";
}

function collectionToCloud(key, record) {
  if (key === CLIENT_STORAGE_KEY) {
    record = normalizeClient(record);
    return {
      id: record.id,
      name: record.name,
      kind: record.kind,
      phone: record.phone,
      email: record.email,
      address: record.address,
      company: record.company,
      is_active: record.isActive,
      document_number: record.documentNumber,
      city: record.city,
      recovery_status: record.recoveryStatus,
      recovery_notes: record.recoveryNotes,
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
      wallet_id: record.walletId || null,
      currency: record.currency || "BRL",
      fx_snapshot_rate: record.fxSnapshotRate || null,
      fx_snapshot_effective_at: record.fxSnapshotEffectiveAt || null,
      financial_transfer_id: record.financialTransferId || null,
      ...(hasPermission("clients.view") ? { client_id: record.clientId || null } : {}),
    };
  }
  if (key === FINANCE_WALLETS_STORAGE_KEY) {
    return {
      id: record.id,
      company: normalizeCompany(record.company),
      name: record.name,
      description: record.description || "",
      kind: record.kind || "",
      currency: record.currency,
      icon: record.icon || "",
      color: record.color || "#a40a10",
      opening_balance: record.openingBalance,
      opening_date: record.openingDate,
      status: record.status || "active",
      ...(record.createdBy ? { created_by: record.createdBy } : {}),
    };
  }
  if (key === FINANCE_EXCHANGE_RATES_STORAGE_KEY) {
    return {
      id: record.id,
      company: normalizeCompany(record.company),
      source_currency: "BRL",
      target_currency: "UYU",
      rate: record.rate,
      effective_at: record.effectiveAt,
      created_by_name: record.createdByName || currentActorName(),
      ...(record.createdBy ? { created_by: record.createdBy } : {}),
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
    minimum_stock: record.minimumStock ?? null,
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
    scheduled_time: normalizeScheduledTime(order.scheduledTime),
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
    client_signature: order.clientSignature || "",
    client_signer_name: order.clientSignerName || "",
    client_signed_at: order.clientSignedAt || null,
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
    scheduledTime: normalizeScheduledTime(record.scheduled_time),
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
    clientSignature: record.client_signature || "",
    clientSignerName: record.client_signer_name || "",
    clientSignedAt: record.client_signed_at || null,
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
    isInternalUse: record.is_internal_use === true,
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
    walletId: record.wallet_id || null,
    amount: Number(record.amount),
    paymentDate: record.payment_date,
    paymentMethod: record.payment_method,
    notes: record.notes || "",
    reportedByName: record.reported_by_name,
    createdAt: record.created_at,
  };
}

function financialTransferFromCloud(record) {
  return {
    id: String(record.id),
    requestId: record.request_id,
    company: normalizeCompany(record.company),
    transferType: record.transfer_type,
    sourceWalletId: record.source_wallet_id,
    destinationWalletId: record.destination_wallet_id,
    sourceCurrency: record.source_currency,
    destinationCurrency: record.destination_currency,
    sourceAmount: Number(record.source_amount),
    destinationAmount: Number(record.destination_amount),
    feeAmount: Number(record.fee_amount),
    fxSnapshotRate: record.fx_snapshot_rate === null || record.fx_snapshot_rate === undefined
      ? null
      : Number(record.fx_snapshot_rate),
    fxSnapshotEffectiveAt: record.fx_snapshot_effective_at || "",
    fxRateOverridden: record.fx_rate_overridden === true,
    fxOverrideReason: record.fx_override_reason || "",
    transferDate: record.transfer_date,
    transferredAt: record.transferred_at,
    description: record.description,
    status: record.status,
    reversalOf: record.reversal_of || "",
    reversalId: record.reversal_id || "",
    reversalReason: record.reversal_reason || "",
    reversedAt: record.reversed_at || "",
    reversedByName: record.reversed_by_name || "",
    createdByName: record.created_by_name || "",
    createdAt: record.created_at,
  };
}

function payableFromCloud(record) {
  return {
    id: record.id,
    company: normalizeCompany(record.company),
    description: record.description,
    category: record.category,
    supplierId: record.supplier_id || null,
    currency: record.currency,
    amount: Number(record.amount),
    issueDate: record.issue_date,
    dueDate: record.due_date,
    documentNumber: record.document_number || "",
    notes: record.notes || "",
    status: record.status || "pending",
    cancelled: record.status === "cancelled",
    cancellationReason: record.cancellation_reason || "",
    cancelledAt: record.cancelled_at || "",
    cancelledByName: record.cancelled_by_name || "",
    recurrenceId: record.recurrence_id || null,
    recurrenceIndex: record.recurrence_index,
    recurrenceDate: record.recurrence_date,
    createdByName: record.created_by_name || "",
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function payablePaymentFromCloud(record) {
  return {
    id: record.id,
    requestId: record.request_id,
    payableId: record.payable_id,
    company: normalizeCompany(record.company),
    walletId: record.wallet_id,
    payableCurrency: record.payable_currency,
    walletCurrency: record.wallet_currency,
    principal: Number(record.principal),
    interest: Number(record.interest),
    discount: Number(record.discount),
    fee: Number(record.fee),
    walletAmount: Number(record.wallet_amount),
    paymentDate: record.payment_date,
    paymentMethod: record.payment_method,
    notes: record.notes || "",
    conversionReason: record.conversion_reason || "",
    fxSnapshotRate: record.fx_snapshot_rate === null ? null : Number(record.fx_snapshot_rate),
    fxSnapshotEffectiveAt: record.fx_snapshot_effective_at || "",
    createdByName: record.created_by_name || "",
    createdAt: record.created_at,
  };
}

function payableRecurrenceFromCloud(record) {
  return {
    id: record.id,
    company: normalizeCompany(record.company),
    description: record.description,
    category: record.category,
    supplierId: record.supplier_id || null,
    currency: record.currency,
    amount: Number(record.amount),
    documentNumber: record.document_number || "",
    notes: record.notes || "",
    frequency: record.frequency,
    startDate: record.start_date,
    endDate: record.end_date || "",
    nextIndex: record.next_index,
    status: record.status,
    history: Array.isArray(record.history) ? record.history : [],
    createdByName: record.created_by_name || "",
    createdAt: record.created_at,
  };
}

function payableAuditFromCloud(record) {
  return {
    id: record.id,
    company: normalizeCompany(record.company),
    payableId: record.payable_id || null,
    recurrenceId: record.recurrence_id || null,
    paymentId: record.payment_id || null,
    action: record.action,
    reason: record.reason || "",
    beforeData: record.before_data || null,
    afterData: record.after_data || null,
    actorName: record.actor_name || "",
    createdAt: record.created_at,
  };
}

function collectionFromCloud(key, record) {
  if (key === FINANCIAL_RECONCILIATIONS_STORAGE_KEY) {
    return {
      id: record.id,
      company: record.company,
      walletId: record.wallet_id,
      periodStart: record.period_start,
      periodEnd: record.period_end,
      currency: record.currency,
      statementOpening: Number(record.statement_opening),
      statementClosing: Number(record.statement_closing),
      calculatedOpening: Number(record.calculated_opening),
      calculatedClosing: Number(record.calculated_closing),
      adjustmentAmount: Number(record.adjustment_amount),
      adjustmentReason: record.adjustment_reason || "",
      matchedMovementIds: record.matched_movement_ids || [],
      status: record.status,
      history: record.history || [],
      createdByName: record.created_by_name || "",
      createdAt: record.created_at,
      updatedByName: record.updated_by_name || "",
      updatedAt: record.updated_at,
    };
  }
  if (key === FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY) {
    return {
      id: record.id,
      company: record.company,
      periodStart: record.period_start,
      periodEnd: record.period_end,
      status: record.status,
      snapshot: record.snapshot || {},
      history: record.history || [],
      createdByName: record.created_by_name || "",
      createdAt: record.created_at,
      updatedByName: record.updated_by_name || "",
      updatedAt: record.updated_at,
    };
  }
  if (key === CLIENT_STORAGE_KEY) {
    return {
      id: record.id,
      name: record.name,
      kind: record.kind,
      phone: record.phone || "",
      email: record.email || "",
      address: record.address || "",
      company: record.company,
      isActive: record.is_active,
      documentNumber: record.document_number || "",
      city: record.city || "",
      recoveryStatus: record.recovery_status || "nao_contatado",
      recoveryNotes: record.recovery_notes || "",
      recoveryUpdatedAt: record.recovery_updated_at,
      recoveryHistory: record.recovery_history || [],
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
      walletId: record.wallet_id || null,
      currency: record.currency || "BRL",
      financialTransferId: record.financial_transfer_id || null,
      fxSnapshotRate: record.fx_snapshot_rate === null || record.fx_snapshot_rate === undefined
        ? null
        : Number(record.fx_snapshot_rate),
      fxSnapshotEffectiveAt: record.fx_snapshot_effective_at || "",
      payablePaymentId: record.payable_payment_id || null,
      payableReversalOf: record.payable_reversal_of || null,
      payableReversalRequestId: record.payable_reversal_request_id || null,
      payableFee: record.payable_fee === true,
      ...(Object.prototype.hasOwnProperty.call(record, "client_id")
        ? { clientId: record.client_id || null }
        : {}),
    };
  }
  if (key === FINANCE_WALLETS_STORAGE_KEY) {
    return {
      id: record.id,
      company: normalizeCompany(record.company),
      name: record.name,
      description: record.description || "",
      kind: record.kind || "",
      currency: record.currency || "BRL",
      icon: record.icon || "",
      color: record.color || "#a40a10",
      openingBalance: Number(record.opening_balance) || 0,
      openingDate: record.opening_date,
      status: record.status || "active",
      createdBy: record.created_by || null,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }
  if (key === FINANCE_EXCHANGE_RATES_STORAGE_KEY) {
    return {
      id: record.id,
      company: normalizeCompany(record.company),
      sourceCurrency: "BRL",
      targetCurrency: "UYU",
      rate: Number(record.rate),
      effectiveAt: record.effective_at,
      createdByName: record.created_by_name || "",
      createdBy: record.created_by || null,
      createdAt: record.created_at,
    };
  }
  if (key === FINANCIAL_TRANSFERS_STORAGE_KEY) return financialTransferFromCloud(record);
  if (!Object.prototype.hasOwnProperty.call(record, "minimum_stock")) {
    throw new Error("A migração de estoque mínimo precisa ser aplicada no Supabase.");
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
    minimumStock: record.minimum_stock === null ? null : Number(record.minimum_stock),
    description: record.description || "",
    image: record.image || "",
  });
}

async function saveLegacyCollection(key, records) {
  await saveLegacyCollectionsAtomically({ [key]: records });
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
  const { data, error } = await (key === CLIENT_STORAGE_KEY && change && !change.deletedId ? request.select("id") : request);
  if (error) throw error;
  if (key === CLIENT_STORAGE_KEY && change && !change.deletedId && (!data || !data.length)) {
    throw new Error("Nenhum cliente foi salvo; confira as permissões e a empresa.");
  }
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
    if (!isCloudEnvironment()) ensureNoClosedFinancialPeriodChanges({ [key]: records });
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
      announce(`Não foi possível salvar ${name} neste navegador: ${error.message || "erro desconhecido"}`);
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
    throw error;
  }
}

function readLegacyOrders() {
  if (!legacySnapshot) throw new Error("Os dados locais ainda não foram carregados.");
  const savedOrders = legacySnapshot.get(STORAGE_KEY);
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

async function saveLegacyOrders() {
  await saveLegacyCollectionsAtomically({ [STORAGE_KEY]: orders });
  return true;
}

// A coluna scheduled_time é criada pela migration
// 20261219210000_add_service_order_scheduled_time.sql. Se o frontend for
// publicado antes de ela ser aplicada, o PostgREST/PostgreSQL recusa a
// gravação por coluna inexistente (PGRST204/42703); nesse caso específico,
// repetimos a gravação sem o horário para não bloquear o atendimento e
// avisamos que o horário não foi gravado. Qualquer outro erro continua
// sendo propagado normalmente.
function isMissingScheduledTimeColumnError(error) {
  if (!error || !["PGRST204", "42703"].includes(error.code)) return false;
  return String(error.message || error.details || "").includes("scheduled_time");
}

function withoutScheduledTime(record) {
  const copy = { ...record };
  delete copy.scheduled_time;
  return copy;
}

async function saveCloudOrders(order, isNew = false) {
  if (!isCloudEnvironment()) throw new Error("Uma gravação Supabase foi bloqueada fora do ambiente cloud.");
  // Assinatura só é coletada em OS existente; inserts usam os padrões vazios.
  const payload = orderToCloud(order);
  if (isNew) {
    delete payload.client_signature;
    delete payload.client_signer_name;
    delete payload.client_signed_at;
  }
  const write = (data) => (isNew
    ? supabaseClient.from("service_orders").insert(data)
    : supabaseClient.from("service_orders").update(data).eq("id", order.id));
  let { error } = await write(payload);
  if (error && isMissingScheduledTimeColumnError(error)) {
    ({ error } = await write(withoutScheduledTime(payload)));
    if (!error) {
      console.warn("A coluna scheduled_time ainda não existe no banco; a ordem foi salva sem o horário. Aplique a migration 20261219210000_add_service_order_scheduled_time.sql e salve a ordem novamente.");
      announce("Ordem salva, mas o horário não foi gravado: a migration do horário ainda não foi aplicada no banco de dados.");
    }
  }
  if (error) throw error;
  return true;
}

async function insertCloudOrders(records) {
  records = records.map((record) => {
    const copy = { ...record };
    delete copy.client_signature;
    delete copy.client_signer_name;
    delete copy.client_signed_at;
    return copy;
  });
  let { error } = await supabaseClient.from("service_orders").insert(records);
  if (error && isMissingScheduledTimeColumnError(error)) {
    ({ error } = await supabaseClient.from("service_orders").insert(records.map(withoutScheduledTime)));
    if (!error) {
      console.warn("A coluna scheduled_time ainda não existe no banco; as ordens foram importadas sem os horários. Aplique a migration 20261219210000_add_service_order_scheduled_time.sql.");
    }
  }
  if (error) throw error;
}

async function saveOrders(order, isNew = false) {
  try {
    const save = () => currentDataProvider().saveOrders(
      order,
      isNew,
      isDemoEnvironment() ? undefined : orders,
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
      announce(`Não foi possível salvar a ordem neste navegador: ${error.message || "erro desconhecido"}`);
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

async function deleteLegacyOrder() {
  await saveLegacyCollectionsAtomically({ [STORAGE_KEY]: orders });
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
    const remove = () => currentDataProvider().deleteOrder(id, isDemoEnvironment() ? undefined : orders, demoCompanyScope());
    return await (isDemoEnvironment() ? runDemoProviderOperation(remove) : remove());
  } catch (error) {
    if (isCloudEnvironment()) {
      console.error("Não foi possível excluir a ordem de serviço.", error);
      announce("Não foi possível excluir a ordem no banco de dados.");
    } else {
      console.error("Não foi possível excluir a ordem salva neste navegador.", error);
      announce(`Não foi possível excluir a ordem neste navegador: ${error.message || "erro desconhecido"}`);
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

function formatCurrency(value, currency = "BRL") {
  const formattedCurrency = ["BRL", "UYU"].includes(currency) ? currency : "BRL";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: formattedCurrency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value).replace(/\u00a0/g, " ");
}

function formatPercent(value, fractionDigits = 1) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}%`;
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
    minimumStock: item.minimumStock === null || item.minimumStock === undefined ? null : Number(item.minimumStock),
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
    currency: ["BRL", "UYU"].includes(transaction.currency) ? transaction.currency : "BRL",
    walletId: transaction.walletId || null,
    clientId: Object.prototype.hasOwnProperty.call(transaction, "clientId")
      ? transaction.clientId
      : (linkedOrder && linkedOrder.clientId) || null,
    company: financeTransactionCompany(transaction),
  };
}

function currentExchangeRate(company, effectiveAt = todayDateValue()) {
  return financialExchangeRates
    .filter((entry) => entry.company === company && entry.effectiveAt <= effectiveAt)
    .sort((left, right) => right.effectiveAt.localeCompare(left.effectiveAt)
      || String(right.createdAt || "").localeCompare(String(left.createdAt || "")))[0] || null;
}

function amountInBRL(amount, currency, rate) {
  if (currency === "BRL") return Number(amount);
  if (currency !== "UYU" || !rate || !Number.isFinite(Number(rate.rate)) || Number(rate.rate) <= 0) return null;
  return Number((Number(amount) / Number(rate.rate)).toFixed(2));
}

function renderFinancePieCharts(container, charts, emptyMessage) {
  const colors = ["#a40a10", "#e05b55", "#e5a13b", "#277b63", "#4d83bd", "#8564a7", "#bd7b48", "#718096"];
  const semanticColors = {
    receitas: "#277b63",
    despesas: "#a40a10",
    estornos: "#4d83bd",
    "a receber": "#277b63",
    "a pagar": "#a40a10",
    pendente: "#e5a13b",
    parcial: "#8564a7",
    vencida: "#a40a10",
  };
  const colorForSegment = (segment, index) => {
    const semanticColor = semanticColors[segment.label.toLocaleLowerCase("pt-BR")];
    if (semanticColor) return semanticColor;
    return colors[index % colors.length];
  };
  const usableCharts = charts.map((chart) => {
    let segments = chart.segments.filter((segment) => Number.isFinite(segment.valueCents)
      && segment.valueCents > 0);
    if (segments.length > 6) {
      const sortedSegments = segments.slice().sort((left, right) => right.valueCents - left.valueCents);
      const topSegments = sortedSegments.slice(0, 5);
      const otherValue = sortedSegments.slice(5).reduce((sum, segment) => sum + segment.valueCents, 0);
      segments = topSegments.concat({ label: "Outras", valueCents: otherValue });
    }
    const totalCents = segments.reduce((sum, segment) => sum + segment.valueCents, 0);
    return { ...chart, segments, totalCents };
  }).filter((chart) => chart.totalCents > 0);
  if (!usableCharts.length) {
    container.innerHTML = `<p class="finance-charts-empty">${escapeHtml(emptyMessage)}</p>`;
    return;
  }
  container.innerHTML = usableCharts.map((chart) => {
    let start = 0;
    const gradient = chart.segments.map((segment, index) => {
      const end = index === chart.segments.length - 1
        ? 100 : start + (segment.valueCents / chart.totalCents) * 100;
      const stop = `${colorForSegment(segment, index)} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
      start = end;
      return stop;
    }).join(", ");
    const legend = chart.segments.map((segment, index) => {
      const percentage = (segment.valueCents / chart.totalCents) * 100;
      return `<li><span class="finance-chart-swatch" style="--finance-chart-color:${colorForSegment(segment, index)}"></span>
        <span class="finance-chart-label" title="${escapeHtml(segment.label)}">${escapeHtml(segment.label)}</span>
        <strong>${escapeHtml(formatCurrency(segment.valueCents / 100, chart.currency))}</strong>
        <small>${formatPercent(percentage)}</small></li>`;
    }).join("");
    const totalLabel = chart.totalLabel || "Total";
    const formattedTotal = formatCurrency(chart.totalCents / 100, chart.currency);
    return `<article class="finance-pie-card">
      <div class="finance-pie-card-heading"><h4>${escapeHtml(chart.title)}</h4><span>${escapeHtml(chart.currency)}</span></div>
      ${chart.subtitle ? `<p class="finance-pie-card-subtitle">${escapeHtml(chart.subtitle)}</p>` : ""}
      <p class="sr-only">${escapeHtml(chart.title)} · ${escapeHtml(totalLabel)}: ${escapeHtml(formattedTotal)}.</p>
      <div class="finance-pie-layout">
        <div class="finance-pie-chart" style="--finance-pie:conic-gradient(${gradient})" aria-hidden="true">
          <div class="finance-pie-center"><strong>${escapeHtml(formattedTotal)}</strong><small>${escapeHtml(totalLabel)}</small></div>
        </div>
        <ul class="finance-pie-legend">${legend}</ul>
      </div>
    </article>`;
  }).join("");
}

function walletBalance(wallet) {
  const openingCents = Math.round(Number(wallet.openingBalance || 0) * 100);
  const transactionCents = financialTransactions.reduce((balance, transaction) => {
    if (transaction.walletId !== wallet.id || transaction.date < wallet.openingDate) return balance;
    const cents = Math.round(Number(transaction.amount || 0) * 100);
    return balance + (transaction.kind === "receita" ? cents : -cents);
  }, openingCents);
  const transferCents = financialTransfers.reduce((balance, transfer) => {
    if (transfer.transferDate < wallet.openingDate
      || !["completed", "reversed"].includes(transfer.status)) return balance;
    if (transfer.sourceWalletId === wallet.id) {
      return balance - Math.round(Number(transfer.sourceAmount) * 100);
    }
    if (transfer.destinationWalletId === wallet.id) {
      return balance + Math.round(Number(transfer.destinationAmount) * 100);
    }
    return balance;
  }, 0);
  return (transactionCents + transferCents) / 100;
}

function normalizeServiceOrder(order) {
  return {
    ...order,
    clientId: order.clientId || null,
    sourceQuoteId: order.sourceQuoteId || null,
    scheduledTime: normalizeScheduledTime(order.scheduledTime),
    serviceAddress: order.serviceAddress || "",
    assignedTechnician: order.assignedTechnician || "",
    clientSignature: order.clientSignature || "",
    clientSignerName: order.clientSignerName || "",
    clientSignedAt: order.clientSignedAt || null,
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

// Horário opcional do atendimento ("HH:MM"). Aceita também o formato com
// segundos retornado pelo tipo time do PostgreSQL ("HH:MM:SS"). Qualquer
// valor inválido ou vazio vira null (sem horário definido).
function normalizeScheduledTime(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(String(value || "").trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

function formatOrderDateTime(order) {
  const time = normalizeScheduledTime(order && order.scheduledTime);
  return time ? `${formatDate(order.date)} · ${time}` : formatDate(order.date);
}

// Ordena por data e, no mesmo dia, por horário; ordens sem horário ficam
// depois das com horário. O id desempata para a ordem ser estável.
function compareOrdersBySchedule(first, second) {
  const byDate = String(first.date).localeCompare(String(second.date));
  if (byDate) return byDate;
  const firstTime = normalizeScheduledTime(first.scheduledTime);
  const secondTime = normalizeScheduledTime(second.scheduledTime);
  if (firstTime && secondTime) return firstTime.localeCompare(secondTime);
  if (firstTime) return -1;
  if (secondTime) return 1;
  return String(first.id).localeCompare(String(second.id));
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
    const matchesFilter = activeFilter === "atrasadas"
      ? isOverdueAppointment(order)
      : activeFilter === "orcamento_pendente"
        ? order.status === "orcamento" && !isConvertedQuote(order)
        : activeFilter === "orcamento"
      ? order.status === "orcamento" || isApprovedQuote(order)
      : activeFilter === "todas"
        ? !isQuoteRecord(order)
        : order.status === activeFilter && !isQuoteRecord(order);
    const searchable = `${order.id} ${order.client} ${order.service} ${companyLabel(order.company)}`.toLocaleLowerCase("pt-BR");
    return matchesFilter && searchable.includes(query);
  }).sort((first, second) => {
    // Listagem da mais recente para a mais antiga; no mesmo dia, horário
    // crescente com ordens sem horário por último.
    const byDate = String(second.date).localeCompare(String(first.date));
    if (byDate) return byDate;
    const firstTime = normalizeScheduledTime(first.scheduledTime);
    const secondTime = normalizeScheduledTime(second.scheduledTime);
    if (firstTime && secondTime) return firstTime.localeCompare(secondTime);
    if (firstTime) return -1;
    if (secondTime) return 1;
    return String(first.id).localeCompare(String(second.id));
  });
}

function orderPaymentStatus(order) {
  if (!hasPermission("finance.view") || isQuoteRecord(order)) return null;
  const state = window.AceguaFinancialWorkflows.orderPaymentState(order, financialDeclarations, accountsReceivable);
  return {
    unreported: { label: "Pagamento não informado", style: "" },
    review: { label: "Pagamento aguardando conferência", style: "is-pending" },
    pending: { label: "Pagamento pendente", style: "is-pending" },
    partial: { label: "Pagamento parcial · saldo pendente", style: "is-pending" },
    paid: { label: "Pagamento recebido", style: "is-approved" },
    no_amount: { label: "Sem valor a receber", style: "" },
    unavailable: { label: "Situação financeira indisponível", style: "is-rejected" },
  }[state] || null;
}

function orderPaymentStatusMarkup(order) {
  const status = orderPaymentStatus(order);
  return status ? `<span class="finance-review-status order-payment-tag ${status.style}">${escapeHtml(status.label)}</span>` : "";
}

function renderOrdersSummary() {
  const summaryElement = document.querySelector("#orders-summary");
  if (!summaryElement) return;
  if (["orcamento", "orcamento_pendente"].includes(activeFilter)) {
    const quotes = orders.filter(isQuoteRecord).map((order) => ({
      ...order, converted: Boolean(generatedOrderForQuote(order.id)),
    }));
    const quoteSummary = quotesReorgSummary(quotes, todayDateValue());
    const quoteCard = (label, value, small, filter, tone = "") => `
    <button class="reorg-summary-card${tone ? ` is-${tone}` : ""}" type="button"
      data-summary-filter="${filter}" aria-label="${label}: ${value}. Ver lista">
      <span>${label}</span><strong>${value}</strong><small>${small}</small>
    </button>`;
    summaryElement.innerHTML = quoteCard("Aguardando aprovação", quoteSummary.pending,
      `${escapeHtml(formatCurrency(quoteSummary.pendingValue))} em propostas abertas`, "orcamento_pendente",
      quoteSummary.expired ? "urgent" : "")
      + quoteCard("Aprovados", quoteSummary.approved, "Prontos para gerar ordem de serviço", "orcamento", "positive")
      + quoteCard("Já viraram OS", quoteSummary.converted, "Orçamentos convertidos em atendimento", "orcamento")
      + quoteCard("Validade vencida", quoteSummary.expired,
        quoteSummary.expired ? "Propostas abertas fora da validade" : "Nenhuma proposta vencida",
        "orcamento_pendente", quoteSummary.expired ? "urgent" : "");
    return;
  }
  const summary = ordersReorgSummary(
    orders.filter((order) => !isQuoteRecord(order)), todayDateValue(),
  );
  const card = (label, value, small, filter, tone = "") => `
    <button class="reorg-summary-card${tone ? ` is-${tone}` : ""}" type="button"
      data-summary-filter="${filter}" aria-label="${label}: ${value}. Ver lista">
      <span>${label}</span><strong>${value}</strong><small>${small}</small>
    </button>`;
  let receivableCard = "";
  if (hasPermission("finance.view")) {
    const openReceivables = accountsReceivable.filter((entry) =>
      hasCompanyAccess(entry.company) && Number(entry.balanceDue) > 0);
    const receivableTotal = openReceivables
      .reduce((total, entry) => total + Number(entry.balanceDue), 0);
    receivableCard = `
    <article class="reorg-summary-card is-positive">
      <span>A receber</span><strong>${escapeHtml(formatCurrency(receivableTotal))}</strong>
      <small>${openReceivables.length} ${openReceivables.length === 1 ? "saldo em aberto" : "saldos em aberto"}</small>
    </article>`;
  }
  summaryElement.innerHTML = card("Atendimentos hoje", summary.today, "Agendados ou em andamento", "agendada")
    + card("Agendadas", summary.scheduled, "Aguardando atendimento", "agendada")
    + card("Em andamento", summary.inProgress, "Serviços em execução", "andamento")
    + card("Atrasadas", summary.overdue, summary.overdue ? "Precisam de atenção" : "Nenhuma em atraso", "atrasadas", summary.overdue ? "urgent" : "")
    + card("Concluídas no mês", summary.completedMonth, "Finalizadas neste mês", "concluida")
    + receivableCard;
}

function renderOrders() {
  const visibleOrders = getVisibleOrders();
  const orderRow = (order, index) => {
    const hasQuote = isQuoteRecord(order) || (Array.isArray(order.quoteItems) && order.quoteItems.length > 0);
    const isQuote = isQuoteRecord(order);
    const generatedOrder = isQuote ? generatedOrderForQuote(order.id) : null;
    const actions = [
      `<button class="row-action-text order-open-button reorg-primary-action" type="button" data-open-order="${escapeHtml(order.id)}" aria-label="Abrir ordem ${escapeHtml(order.id)}">Abrir</button>`,
      order.status === "agendada" && !isQuote && hasPermission("orders.edit")
        ? `<button class="row-action-text reorg-primary-action" type="button" data-start-order="${escapeHtml(order.id)}" aria-label="Iniciar serviço da ordem ${escapeHtml(order.id)}">Iniciar serviço</button>`
        : "",
      hasQuote ? `<button class="row-action-text" type="button" data-print-quote="${escapeHtml(order.id)}">PDF</button>` : "",
      order.status === "orcamento" && !generatedOrder && hasPermission("orders.edit") ? `<button class="row-action-text" type="button" data-edit-quote="${escapeHtml(order.id)}">Editar orçamento</button>` : "",
      isApprovedQuote(order) && generatedOrder
        ? `<button class="row-action-text" type="button" data-open-order="${escapeHtml(generatedOrder.id)}">OS ${escapeHtml(generatedOrder.id)}</button>`
        : isApprovedQuote(order) && canConvertQuote(order)
          ? `<button class="row-action-text reorg-primary-action" type="button" data-convert-quote="${escapeHtml(order.id)}">Gerar ordem de serviço</button>`
          : "",
      !order.sourceQuoteId && !generatedOrder && hasPermission("orders.delete") ? `<button class="row-action-text" type="button" data-delete-order="${escapeHtml(order.id)}" aria-label="Excluir ordem ${escapeHtml(order.id)}">Excluir</button>` : "",
    ].filter(Boolean).join("");
    const statusLabel = isApprovedQuote(order) ? "Orçamento aprovado" : statusLabels[order.status] || "Indefinido";
    return `<tr>
      <td data-label="Cliente e serviço"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(order.client))}</span><span class="client-info"><strong>${clientProfileLinkMarkup(order.clientId, order.client)}</strong><small>${escapeHtml(order.service)}</small><small class="order-company-label">${escapeHtml(companyLabel(order.company))}</small></span></div></td>
      <td class="order-date" data-label="Data">${escapeHtml(formatOrderDateTime(order))}${isQuote && order.status === "orcamento" ? (() => { const validity = quoteValidityInfo(order, todayDateValue()); return validity ? `<small class="quote-validity${validity.expired ? " is-expired" : ""}">${validity.expired ? `Validade vencida em ${escapeHtml(formatDate(validity.expires))}` : `Válido até ${escapeHtml(formatDate(validity.expires))}`}</small>` : ""; })() : ""}</td>
      <td class="order-value" data-label="Valor">${escapeHtml(formatCurrency(order.value))}</td>
      <td data-label="Status"><span class="status-pill ${statusClasses[order.status] || ""}">${escapeHtml(statusLabel)}</span>${orderPaymentStatusMarkup(order)}</td>
      <td data-label="Ação"><div class="order-row-actions">${actions}</div></td>
    </tr>`;
  };
  const groupedOrders = groupOrdersForList(
    visibleOrders.map((order) => ({
      ...order,
      converted: isQuoteRecord(order) ? Boolean(generatedOrderForQuote(order.id)) : false,
      _record: order,
    })),
    todayDateValue(),
  );
  let rowIndex = 0;
  elements.table.innerHTML = groupedOrders.map((group) => `
    <tr class="reorg-group-row"><td colspan="5">
      <div class="reorg-group-heading"><h3>${escapeHtml(group.label)}</h3>
      <span>${group.count} ${group.count === 1 ? "registro" : "registros"} · ${escapeHtml(formatCurrency(group.totalValue))}</span></div>
    </td></tr>`
    + group.items.map((item) => orderRow(item._record, rowIndex++)).join("")).join("");
  renderOrdersSummary();

  elements.empty.hidden = visibleOrders.length > 0;
  elements.table.closest(".table-wrap").querySelector("table").hidden = visibleOrders.length === 0;
  const recordType = ["orcamento", "orcamento_pendente"].includes(activeFilter)
    ? visibleOrders.length === 1 ? "orçamento" : "orçamentos"
    : visibleOrders.length === 1 ? "ordem" : "ordens";
  elements.summary.textContent = `Mostrando ${visibleOrders.length} ${recordType}`;
  elements.countAll.textContent = orders.filter((order) => !isQuoteRecord(order)).length;
  elements.navOpenCount.textContent = orders.filter((order) => order.status === "andamento" || order.status === "agendada").length;
  renderStats();
  renderSchedule();
  renderAgenda();
}

function isPendingAppointment(order) {
  return ["andamento", "agendada"].includes(order.status) && !isQuoteRecord(order);
}

function isOverdueAppointment(order) {
  return isPendingAppointment(order) && typeof order.date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(order.date) && order.date < todayDateValue();
}

// --- Nova Visão geral -------------------------------------------------------
// Tela inicial orientada ao dia: hoje/amanhã, dinheiro, prioridades,
// próximos dias e cadastro discreto. Permissões mandam: cada bloco só é
// montado com a permissão efetiva do módulo; sem finance.view não há
// saldo, vencimento nem valor de atendimento na tela.

let homeStockCounts = null; // { low, near } após loadStockAlerts()

function homePermissions() {
  return {
    dashboard: hasPermission("dashboard.view"),
    orders: hasPermission("orders.view"),
    clients: hasPermission("clients.view"),
    catalog: hasPermission("catalog.view"),
    stock: hasPermission("stock.view"),
    finance: hasPermission("finance.view"),
  };
}

function homeWeatherFor(date) {
  return weatherForecast?.days?.find((day) => day.date === date) || null;
}

function homeWeatherChip(date) {
  const day = homeWeatherFor(date);
  if (!day?.condition) return "";
  const temps = day.minTemperature === null || day.maxTemperature === null
    ? "" : ` ${Math.round(day.minTemperature)}°/${Math.round(day.maxTemperature)}°`;
  const warning = day.warnings.length ? ` · ${day.warnings.join(" · ")}` : "";
  return `<span class="home-weather-chip${day.warnings.length ? " has-warning" : ""}"><span aria-hidden="true">${day.condition.icon}</span> ${escapeHtml(day.condition.label)}${temps}${escapeHtml(warning)}</span>`;
}

function homeAppointmentCard(order, permissions) {
  const time = normalizeScheduledTime(order.scheduledTime);
  const value = permissions.finance && Number.isFinite(Number(order.value))
    ? `<strong class="home-appointment-value">${escapeHtml(formatCurrency(order.value))}</strong>` : "";
  return `<article class="home-appointment">
    <div class="home-appointment-main">
      <strong>${escapeHtml(order.service)}</strong>
      <span>${escapeHtml(order.client)} · ${escapeHtml(companyLabel(order.company))} · ${escapeHtml(order.id)}</span>
    </div>
    <div class="home-appointment-side">
      <span class="home-appointment-time">${time ? escapeHtml(time) : "Sem horário"}</span>
      ${value}
      <button class="row-action-text reorg-primary-action" type="button" data-home-open-order="${escapeHtml(order.id)}">Abrir</button>
    </div>
  </article>`;
}

function renderHomeAppointments() {
  const permissions = homePermissions();
  const show = permissions.dashboard && permissions.orders;
  elements.homeTodayBlock.hidden = !show;
  elements.homeUpcomingBlock.hidden = !show;
  if (!show) {
    elements.homeTodayList.innerHTML = "";
    elements.homeUpcomingList.innerHTML = "";
    return;
  }
  const today = todayDateValue();
  const groups = homeAppointmentGroups(
    orders.filter((order) => !isQuoteRecord(order)), today,
  );
  const daySection = (label, date, items, emptyText) => `
    <section class="home-day" aria-label="${escapeHtml(label)}">
      <header class="home-day-heading">
        <h3>${escapeHtml(label)} <span>${escapeHtml(formatDate(date))}</span></h3>
        ${homeWeatherChip(date)}
      </header>
      ${items.length
        ? `<div class="home-day-items">${items.map((order) => homeAppointmentCard(order, permissions)).join("")}</div>`
        : `<p class="home-day-empty">${escapeHtml(emptyText)}</p>`}
    </section>`;
  const tomorrow = financeAddDays(today, 1);
  let todayHtml = "";
  if (groups.overdue.length) {
    todayHtml += `<section class="home-day is-overdue" aria-label="Atrasadas">
      <header class="home-day-heading"><h3>Atrasadas <span>${groups.overdue.length} ${groups.overdue.length === 1 ? "atendimento" : "atendimentos"}</span></h3></header>
      <div class="home-day-items">${groups.overdue.map((order) => homeAppointmentCard(order, permissions)).join("")}</div>
    </section>`;
  }
  todayHtml += daySection("Hoje", today, groups.today, "Nenhum atendimento hoje.");
  todayHtml += daySection("Amanhã", tomorrow, groups.tomorrow, "Nenhum atendimento amanhã.");
  if (!groups.today.length && !groups.tomorrow.length && groups.next) {
    todayHtml += `<p class="home-next-note">Próximo compromisso: <strong>${escapeHtml(groups.next.client)}</strong> · ${escapeHtml(groups.next.service)} · ${escapeHtml(formatDate(groups.next.date))}${normalizeScheduledTime(groups.next.scheduledTime) ? ` às ${escapeHtml(normalizeScheduledTime(groups.next.scheduledTime))}` : ""}.</p>`;
  }
  elements.homeTodayList.innerHTML = todayHtml;

  elements.homeUpcomingList.innerHTML = groups.upcoming.length
    ? groups.upcoming.slice(0, 4).map((group) => daySection(
      formatAgendaDate(group.date, { weekday: "long" }), group.date, group.items, "",
    )).join("")
    : '<p class="home-day-empty">Nenhum atendimento depois de amanhã.</p>';
}

function homeMoneyData() {
  const companies = accessibleFinancialCompanies();
  const today = todayDateValue();
  const companyRows = companies.map((company) => {
    const balance = companyWalletBalanceCentsBRL(company);
    const exchangeRate = currentExchangeRate(company);
    const payables = openPayablesForCompany(company).map((account) => {
      const converted = amountInBRL(account.balanceCents / 100, account.currency, exchangeRate);
      return {
        kind: "payable", company, description: account.description,
        dueDate: account.dueDate,
        balanceCents: converted === null ? null : Math.round(converted * 100),
        unavailable: converted === null,
      };
    });
    const receivables = accountsReceivable
      .filter((entry) => entry.company === company && Number(entry.balanceDue) > 0)
      .map((entry) => {
        const linkedOrder = orders.find((order) => order.id === entry.serviceOrderReference);
        return {
          kind: "receivable", company,
          description: linkedOrder ? linkedOrder.client : `OS ${entry.serviceOrderReference}`,
          dueDate: entry.dueDate,
          balanceCents: Math.round(Number(entry.balanceDue) * 100),
          unavailable: false,
        };
      });
    return { company, balance, payables, receivables };
  });
  const entries = companyRows.flatMap((row) => [...row.payables, ...row.receivables]);
  return { companies, companyRows, entries, summary: homeMoneySummary(entries, today), today };
}

function renderHomeMoney() {
  const permissions = homePermissions();
  const show = permissions.dashboard && permissions.finance;
  elements.homeMoneyBlock.hidden = !show;
  if (!show) {
    elements.homeMoneyBody.innerHTML = "";
    return;
  }
  const { companyRows, summary, today } = homeMoneyData();
  if (!companyRows.length) {
    elements.homeMoneyBlock.hidden = true;
    elements.homeMoneyBody.innerHTML = "";
    return;
  }
  const weekCard = (label, cents, count, view, tone) => `
    <button class="home-money-card${tone ? ` is-${tone}` : ""}" type="button" data-home-finance="${view}">
      <span>${label}</span>
      <strong>${escapeHtml(formatCurrency(cents / 100))}</strong>
      <small>${count} ${count === 1 ? "conta" : "contas"} vencendo em até 7 dias</small>
    </button>`;
  const balanceCards = companyRows.map((row) => `
    <article class="home-money-card is-balance">
      <span>Saldo · ${escapeHtml(companyLabel(row.company))}</span>
      <strong>${row.balance.unavailable ? "Indisponível" : escapeHtml(formatCurrency(row.balance.totalCents / 100))}</strong>
      <small>${row.balance.unavailable ? "Configure a cotação para converter UYU" : "Total das carteiras"}</small>
    </article>`).join("");
  const alerts = companyRows.flatMap((row) => {
    const payableCents = row.payables.reduce(
      (total, entry) => total + (entry.balanceCents || 0), 0,
    );
    const unavailable = row.balance.unavailable || row.payables.some((entry) => entry.unavailable);
    const margin = financeMarginAlert(row.balance.totalCents, payableCents);
    if (unavailable || !margin.show) return [];
    const text = margin.differenceCents >= 0
      ? `Margem apertada em ${companyLabel(row.company)}: saldo apenas ${formatCurrency(margin.differenceCents / 100)} acima do total a pagar (${formatCurrency(payableCents / 100)}).`
      : `Margem negativa em ${companyLabel(row.company)}: saldo ${formatCurrency(Math.abs(margin.differenceCents) / 100)} abaixo do total a pagar (${formatCurrency(payableCents / 100)}).`;
    return [`<p class="finance-margin-alert home-margin-alert">⚠️ ${escapeHtml(text)}</p>`];
  }).join("");
  const dueItems = summary.nextDues.map((entry) => {
    const badge = financeDueBadge(entry.dueDate, today);
    return `<li class="finance-hero-due-item">
      <div><strong>${escapeHtml(entry.description)}</strong>
      <span class="home-due-meta">${entry.kind === "payable" ? "A pagar" : "A receber"} · ${escapeHtml(companyLabel(entry.company))}</span>
      <span class="finance-hero-due-badge is-${badge.tone}">${escapeHtml(badge.label)}</span></div>
      <strong class="finance-hero-due-amount">${entry.balanceCents === null ? "—" : escapeHtml(formatCurrency(entry.balanceCents / 100))}</strong>
    </li>`;
  }).join("");
  elements.homeMoneyBody.innerHTML = `
    <div class="home-money-cards">
      ${balanceCards}
      ${weekCard("A pagar na semana", summary.payableWeekCents, summary.payableWeekCount, "payable", "payable")}
      ${weekCard("A receber na semana", summary.receivableWeekCents, summary.receivableWeekCount, "receivable", "receivable")}
    </div>
    ${alerts}
    ${dueItems ? `<div class="home-due-panel"><h3>Vencimentos próximos</h3><ul class="finance-hero-due-list">${dueItems}</ul></div>` : '<p class="home-day-empty">Nenhum vencimento próximo.</p>'}`;
}

function renderHomePriorities() {
  const permissions = homePermissions();
  const today = todayDateValue();
  const pending = orders.filter(isPendingAppointment);
  const quotes = orders.filter((order) => order.status === "orcamento" && !isConvertedQuote(order));
  const quoteSummary = quotesReorgSummary(
    quotes.map((order) => ({ ...order, converted: false })), today,
  );
  const allowed = isDemoEnvironment() && demoViewCompany ? [demoViewCompany] : accessibleCompanies();
  const recovery = clientsRecoveryCount(clients, allowed);
  let dueSoon = 0;
  let dueOverdue = 0;
  if (permissions.finance) {
    const { summary } = homeMoneyData();
    dueSoon = summary.dueSoonCount;
    dueOverdue = summary.dueOverdueCount;
  }
  const items = homePriorities({
    overdueOrders: pending.filter(isOverdueAppointment).length,
    dueOverdue,
    dueSoon,
    recovery,
    quotesPending: quoteSummary.pending,
    quotesExpired: quoteSummary.expired,
    stockLow: homeStockCounts?.low || 0,
    stockNear: homeStockCounts?.near || 0,
  }, permissions);
  const show = permissions.dashboard
    && (permissions.orders || permissions.clients || permissions.stock || permissions.finance);
  elements.homePrioritiesBlock.hidden = !show;
  if (!show) {
    elements.homePrioritiesList.innerHTML = "";
    return;
  }
  elements.homePrioritiesList.innerHTML = items.length
    ? items.map((item) => `
      <button class="home-priority is-${item.tone}" type="button" data-home-priority="${item.key}">
        <span class="home-priority-icon" aria-hidden="true">${item.icon}</span>
        <span class="home-priority-copy"><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.detail)}</small></span>
        <strong class="home-priority-count">${item.count}</strong>
        <span class="home-priority-link">Ver <span aria-hidden="true">→</span></span>
      </button>`).join("")
    : '<p class="home-all-clear">✓ Tudo em dia por aqui.</p>';
}

function renderHomeRegistry() {
  const permissions = homePermissions();
  const items = [];
  if (permissions.orders) {
    const completed = orders.filter((order) => order.status === "concluida" && !isQuoteRecord(order)).length;
    const scheduled = orders.filter((order) => order.status === "agendada" && !isQuoteRecord(order)).length;
    const inProgress = orders.filter((order) => order.status === "andamento" && !isQuoteRecord(order)).length;
    items.push(
      { label: "Em andamento", value: inProgress, nav: "ordens", filter: "andamento" },
      { label: "Agendadas", value: scheduled, nav: "ordens", filter: "agendada" },
      { label: "Concluídas", value: completed, nav: "ordens", filter: "concluida" },
    );
  }
  if (permissions.clients) {
    items.push({ label: "Clientes ativos", value: clients.filter((client) => client.isActive).length, nav: "clientes" });
  }
  if (permissions.catalog) {
    items.push({ label: "Catálogo", value: catalogItems.filter((item) => item.isActive).length, nav: "catalogo" });
  }
  const show = permissions.dashboard && items.length > 0;
  elements.homeRegistry.hidden = !show;
  elements.homeRegistryList.innerHTML = show
    ? items.map((item) => `
      <button class="home-registry-item" type="button" data-home-nav="${item.nav}"${item.filter ? ` data-home-filter="${item.filter}"` : ""}>
        <span>${escapeHtml(item.label)}</span><strong>${item.value}</strong>
      </button>`).join("")
    : "";
}

function renderHome() {
  const permissions = homePermissions();
  renderHomeAppointments();
  renderHomeMoney();
  renderHomePriorities();
  renderHomeRegistry();
  const anyBlock = homeBlocksForPermissions(permissions).length > 0;
  elements.homeEmpty.hidden = !permissions.dashboard || anyBlock;
  elements.homeEmpty.textContent = anyBlock
    ? ""
    : "Seu cargo não tem acesso aos módulos exibidos na visão geral.";
}

// Compatibilidade: os renders existentes chamam renderStats/renderSchedule.
function renderStats() {
  renderHome();
}

function renderSchedule() {
  renderHomeAppointments();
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
  // O clima aparece junto de cada dia de atendimento na tela inicial.
  renderHomeAppointments();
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
  if (agendaTodayOnly) agendaSelectedDate = todayDateValue();
  const agendaPage = document.querySelector("#agenda");
  agendaPage.classList.toggle("is-today-view", agendaTodayOnly);
  document.querySelector("#agenda-today-view").hidden = !agendaTodayOnly;
  agendaPage.querySelector(".agenda-calendar-panel").hidden = agendaTodayOnly;
  agendaPage.querySelector(".agenda-weather-panel").hidden = agendaTodayOnly;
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
  eventsByDate.forEach((dateOrders) => dateOrders.sort(compareOrdersBySchedule));

  const agendaSummaryElement = document.querySelector("#agenda-summary");
  if (agendaSummaryElement) {
    const summary = agendaReorgSummary(appointments, todayDateValue());
    const tomorrow = financeAddDays(todayDateValue(), 1);
    agendaSummaryElement.innerHTML = `
      <button class="reorg-summary-card" type="button" data-agenda-summary-date="${todayDateValue()}">
        <span>Hoje</span><strong>${summary.today}</strong><small>${summary.today === 1 ? "atendimento pendente" : "atendimentos pendentes"}</small>
      </button>
      <button class="reorg-summary-card" type="button" data-agenda-summary-date="${tomorrow}">
        <span>Amanhã</span><strong>${summary.tomorrow}</strong><small>${summary.tomorrow === 1 ? "atendimento pendente" : "atendimentos pendentes"}</small>
      </button>
      <article class="reorg-summary-card">
        <span>Próximos 7 dias</span><strong>${summary.nextSevenDays}</strong><small>Incluindo hoje</small>
      </article>
      <article class="reorg-summary-card${summary.overdue ? " is-urgent" : ""}">
        <span>Atrasadas</span><strong>${summary.overdue}</strong><small>${summary.overdue ? "Pendentes de dias anteriores" : "Nenhuma em atraso"}</small>
      </article>`;
  }
  elements.agendaMonthLabel.textContent = formatAgendaDate(firstDate, { month: "long", year: "numeric" });
  elements.agendaMonthCount.textContent = `${appointments.filter((order) => order.date >= firstDate && order.date <= lastDate).length} atendimentos`;
  elements.agendaGrid.innerHTML = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const dateString = dateToIsoString(date);
    const dayOrders = eventsByDate.get(dateString) || [];
    const isOutsideMonth = date.getMonth() !== month;
    const isToday = dateString === todayDateValue();
    const isSelected = dateString === agendaSelectedDate;
    const cellClasses = [
      "agenda-day",
      isOutsideMonth ? "is-outside-month" : "",
      isToday ? "is-today" : "",
      isSelected ? "is-selected" : "",
    ].filter(Boolean).join(" ");
    const visibleOrders = dayOrders.slice(0, 3).map((order) => {
      const status = statusClasses[order.status] ? order.status : "agendada";
      const scheduledTime = normalizeScheduledTime(order.scheduledTime);
      const label = `${scheduledTime ? `${scheduledTime} · ` : ""}${order.service} · ${order.client} · ${statusLabels[order.status] || "Agendada"}`;
      return `<div class="agenda-event-row">
        <button class="agenda-event agenda-event-${status}" type="button" data-agenda-order="${escapeHtml(order.id)}" aria-label="${escapeHtml(label)}">
          <i class="agenda-event-dot" aria-hidden="true"></i><span class="agenda-event-label">${scheduledTime ? `${escapeHtml(scheduledTime)} · ` : ""}${escapeHtml(order.service)}</span>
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
  const selectedOrders = (eventsByDate.get(agendaSelectedDate) || [])
    .filter((order) => !agendaTodayOnly || isPendingAppointment(order));
  elements.agendaDayCount.textContent = selectedOrders.length;
  renderWeatherForecast();
  elements.agendaDayList.innerHTML = selectedOrders.length
    ? selectedOrders.map((order) => {
      const status = statusClasses[order.status] ? order.status : "agendada";
      const scheduledTime = normalizeScheduledTime(order.scheduledTime);
      return `<div class="agenda-appointment-row">
        <button class="agenda-appointment status-${status}" type="button" data-agenda-order="${escapeHtml(order.id)}">
          <span class="agenda-appointment-top"><span class="agenda-appointment-time">${scheduledTime ? escapeHtml(scheduledTime) : "Sem horário"}</span><span class="agenda-appointment-status status-${status}">${escapeHtml(statusLabels[order.status] || "Agendada")}</span></span>
          <strong>${escapeHtml(order.service)}</strong>
          <span>${escapeHtml(order.client)}</span>
          <small>Ordem ${escapeHtml(order.id)} · ${escapeHtml(formatCurrency(order.value))}</small>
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
  form.elements.scheduledTime.value = normalizeScheduledTime(order.scheduledTime) || "";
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
  ["client", "clientSelector", "service", "serviceAddress", "assignedTechnician", "date", "scheduledTime", "value", "company", "status", "arrivalNotes"].forEach((field) => {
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
  const paymentState = hasPermission("finance.view")
    ? window.AceguaFinancialWorkflows.orderPaymentState(order, financialDeclarations, accountsReceivable) : null;
  const canReceive = ["pending", "partial"].includes(paymentState) && canConfirmFinancialEntries();
  elements.reportOrderFinanceButton.hidden = order.status !== "concluida"
    || (!canReceive && (!canComplete || (paymentState && paymentState !== "unreported")));
  elements.reportOrderFinanceButton.textContent = canReceive ? "Registrar pagamento" : "Informar financeiro";
  const paymentStatus = document.querySelector("#order-payment-status");
  paymentStatus.innerHTML = orderPaymentStatusMarkup(order);
  paymentStatus.hidden = !paymentStatus.innerHTML;
  renderServiceOrderItems(order);
  renderCompletionOverrideHistory(order.id);
  renderOrderPhotoGallery("arrival");
  renderOrderPhotoGallery("exit");
  resetOrderSignatureDraft(order);
  renderOrderSignature(order);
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
  resetOrderSignatureDraft(null);
  if (elements.orderSignatureSection) elements.orderSignatureSection.hidden = true;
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
    if (!item.isInternalUse) {
      totals.plannedSale += plannedQuantity * saleUnitPrice;
      totals.executedSale += executedQuantity * saleUnitPrice;
    }
    totals.itemsWithoutCost += hasCost ? 0 : 1;
    return totals;
  }, { plannedCost: 0, executedCost: 0, plannedSale: 0, executedSale: 0, itemsWithoutCost: 0 });
}

// Margem bruta da OS: receita é o valor da OS (já líquido de desconto) e o
// custo soma apenas itens executados com custo cadastrado maior que zero.
// Item executado sem custo (nulo ou zerado, ex.: mão de obra sem custo no
// catálogo) não vira custo zero silencioso: ele é contado em itemsWithoutCost
// e a margem deve ser lida como "sobre os custos cadastrados".
function orderMargin(order) {
  const revenue = Number(order && order.value) || 0;
  const items = order && Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : [];
  let materialCost = 0;
  let serviceCost = 0;
  let itemsWithoutCost = 0;
  let pendingItems = 0;
  items.forEach((item) => {
    const executedQuantity = Number(item.executedQuantity) || 0;
    if (["pending", "in_progress"].includes(item.status) && (Number(item.plannedQuantity) || 0) > 0) {
      pendingItems += 1;
    }
    if (executedQuantity <= 0) return;
    const costUnitPrice = item.costUnitPrice === null || item.costUnitPrice === undefined
      ? null
      : Number(item.costUnitPrice);
    if (!Number.isFinite(costUnitPrice) || costUnitPrice <= 0) {
      itemsWithoutCost += 1;
      return;
    }
    if (item.kind === "servico" && !item.isInternalUse) {
      serviceCost += executedQuantity * costUnitPrice;
    } else {
      materialCost += executedQuantity * costUnitPrice;
    }
  });
  const cost = materialCost + serviceCost;
  const margin = revenue - cost;
  return {
    revenue,
    materialCost,
    serviceCost,
    cost,
    margin,
    marginPercent: revenue > 0 ? (margin / revenue) * 100 : null,
    itemsWithoutCost,
    pendingItems,
    hasItems: items.length > 0,
    costIncomplete: items.length === 0 || itemsWithoutCost > 0 || pendingItems > 0,
  };
}

function marginOrdersInPeriod(orderList, from, to, company) {
  return (Array.isArray(orderList) ? orderList : []).filter((order) =>
    order.status === "concluida"
    && (!from || String(order.date) >= from)
    && (!to || String(order.date) <= to)
    && (!company || company === "todas" || normalizeCompany(order.company) === company));
}

function summarizeOrderMargins(orderList) {
  const totals = {
    orders: 0, revenue: 0, materialCost: 0, serviceCost: 0, cost: 0,
    margin: 0, marginPercent: null, ordersWithIncompleteCost: 0,
  };
  const byClient = new Map();
  const byItem = new Map();
  (Array.isArray(orderList) ? orderList : []).forEach((order) => {
    const result = orderMargin(order);
    totals.orders += 1;
    totals.revenue += result.revenue;
    totals.materialCost += result.materialCost;
    totals.serviceCost += result.serviceCost;
    totals.cost += result.cost;
    totals.margin += result.margin;
    if (result.costIncomplete) totals.ordersWithIncompleteCost += 1;

    const clientKey = `${normalizeCompany(order.company)}|${order.clientId || order.client || ""}`;
    const clientEntry = byClient.get(clientKey) || {
      client: order.client || "Cliente não informado",
      company: normalizeCompany(order.company),
      orders: 0, revenue: 0, cost: 0, margin: 0, marginPercent: null,
    };
    clientEntry.orders += 1;
    clientEntry.revenue += result.revenue;
    clientEntry.cost += result.cost;
    clientEntry.margin += result.margin;
    byClient.set(clientKey, clientEntry);

    (Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : []).forEach((item) => {
      const executedQuantity = Number(item.executedQuantity) || 0;
      if (executedQuantity <= 0 || item.isInternalUse) return;
      const itemKey = item.catalogItemId || `${item.kind || ""}|${item.name || ""}`;
      const itemEntry = byItem.get(itemKey) || {
        name: item.name || "Item sem nome",
        kind: item.kind || "",
        quantity: 0, revenue: 0, cost: 0, margin: 0, marginPercent: null, itemsWithoutCost: 0,
      };
      const costUnitPrice = item.costUnitPrice === null || item.costUnitPrice === undefined
        ? null
        : Number(item.costUnitPrice);
      itemEntry.quantity += executedQuantity;
      itemEntry.revenue += executedQuantity * (Number(item.saleUnitPrice) || 0);
      if (Number.isFinite(costUnitPrice) && costUnitPrice > 0) {
        itemEntry.cost += executedQuantity * costUnitPrice;
      } else {
        itemEntry.itemsWithoutCost += 1;
      }
      byItem.set(itemKey, itemEntry);
    });
  });
  totals.marginPercent = totals.revenue > 0 ? (totals.margin / totals.revenue) * 100 : null;
  const finish = (entry) => {
    entry.margin = entry.revenue - entry.cost;
    entry.marginPercent = entry.revenue > 0 ? (entry.margin / entry.revenue) * 100 : null;
    return entry;
  };
  return {
    totals,
    byClient: [...byClient.values()].map(finish).sort((a, b) => b.margin - a.margin),
    byItem: [...byItem.values()].map(finish).sort((a, b) => b.margin - a.margin),
  };
}

function formatMarginPercent(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value))
    ? "—"
    : `${Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function renderOrderMargins() {
  const section = document.querySelector("#order-margin-section");
  if (!section) return;
  section.hidden = !hasPermission("finance.view");
  if (section.hidden) return;
  const from = document.querySelector("#margin-from").value;
  const to = document.querySelector("#margin-to").value;
  const company = document.querySelector("#margin-company").value;
  const periodOrders = marginOrdersInPeriod(orders, from, to, company)
    .filter((order) => hasCompanyAccess(order.company))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.id).localeCompare(String(b.id)));
  const summary = summarizeOrderMargins(periodOrders);
  const totals = summary.totals;
  document.querySelector("#order-margin-notice").textContent = totals.ordersWithIncompleteCost
    ? `${totals.ordersWithIncompleteCost} de ${totals.orders} OS têm custo incompleto (sem itens, item executado sem custo cadastrado ou item pendente): a margem real pode ser menor.`
    : "Custos completos nas OS do período, conforme os custos cadastrados nos itens executados.";
  document.querySelector("#order-margin-summary").innerHTML = `
    <span>OS concluídas <strong>${totals.orders}</strong></span>
    <span>Receita <strong>${escapeHtml(formatCurrency(totals.revenue))}</strong></span>
    <span>Custo de materiais/produtos <strong>${escapeHtml(formatCurrency(totals.materialCost))}</strong></span>
    <span>Custo de serviços <strong>${escapeHtml(formatCurrency(totals.serviceCost))}</strong></span>
    <span>Margem sobre custos cadastrados <strong>${escapeHtml(formatCurrency(totals.margin))} (${escapeHtml(formatMarginPercent(totals.marginPercent))})</strong></span>`;
  document.querySelector("#order-margin-clients").innerHTML = summary.byClient.map((entry) => `
    <tr><td>${escapeHtml(entry.client)}</td><td>${escapeHtml(companyLabel(entry.company))}</td><td>${entry.orders}</td><td>${escapeHtml(formatCurrency(entry.revenue))}</td><td>${escapeHtml(formatCurrency(entry.cost))}</td><td><strong>${escapeHtml(formatCurrency(entry.margin))}</strong></td><td>${escapeHtml(formatMarginPercent(entry.marginPercent))}</td></tr>`).join("");
  document.querySelector("#order-margin-clients-empty").hidden = summary.byClient.length > 0;
  document.querySelector("#order-margin-items").innerHTML = summary.byItem.map((entry) => `
    <tr><td>${escapeHtml(entry.name)}${entry.itemsWithoutCost ? " (custo não cadastrado)" : ""}</td><td>${escapeHtml(entry.kind)}</td><td>${entry.quantity.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}</td><td>${escapeHtml(formatCurrency(entry.revenue))}</td><td>${escapeHtml(formatCurrency(entry.cost))}</td><td><strong>${escapeHtml(formatCurrency(entry.margin))}</strong></td><td>${escapeHtml(formatMarginPercent(entry.marginPercent))}</td></tr>`).join("");
  document.querySelector("#order-margin-items-empty").hidden = summary.byItem.length > 0;
  document.querySelector("#order-margin-orders").innerHTML = periodOrders.map((order) => {
    const result = orderMargin(order);
    return `<tr><td>${escapeHtml(formatDate(order.date))}</td><td>${escapeHtml(order.id)}</td><td>${escapeHtml(order.client)}</td><td>${escapeHtml(formatCurrency(result.revenue))}</td><td>${escapeHtml(formatCurrency(result.cost))}${result.costIncomplete ? " *" : ""}</td><td><strong>${escapeHtml(formatCurrency(result.margin))}</strong></td><td>${escapeHtml(formatMarginPercent(result.marginPercent))}</td></tr>`;
  }).join("");
  document.querySelector("#order-margin-orders-empty").hidden = periodOrders.length > 0;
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
  elements.orderMaterialAddPanel.hidden = !canEditItems || !hasPermission("catalog.view")
    || !hasPermission("stock.view") || !hasPermission("stock.move");
  const availableCatalogItems = [...new Map(catalogItems
    .filter((item) => item.kind !== "ferramenta" && item.company === order.company && item.isActive && hasCompanyAccess(item.company))
    .map((item) => [item.id, item])).values()];
  const renderCatalogOption = (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.unit)} · ${escapeHtml(item.id)}${item.reference ? ` · Ref.: ${escapeHtml(item.reference)}` : ""}</option>`;
  const serviceOptions = availableCatalogItems.filter((item) => item.kind === "servico").map(renderCatalogOption).join("");
  const productOptions = availableCatalogItems.filter((item) => item.kind !== "servico").map(renderCatalogOption).join("");
  elements.orderItemCatalogSelect.innerHTML = `<option value="">Selecione um item ativo da empresa</option>
    ${serviceOptions ? `<optgroup label="Serviços">${serviceOptions}</optgroup>` : ""}
    ${productOptions ? `<optgroup label="Produtos e materiais">${productOptions}</optgroup>` : ""}`;
  elements.addOrderItemButton.disabled = elements.orderItemCatalogSelect.options.length <= 1;
  const internalMaterials = availableCatalogItems.filter((item) =>
    item.kind === "material" && item.tracksStock);
  elements.orderMaterialCatalogSelect.innerHTML = '<option value="">Selecione um material de estoque</option>'
    + internalMaterials.map(renderCatalogOption).join("");
  elements.addOrderMaterialButton.disabled = internalMaterials.length === 0;

  const renderItemCard = (item) => {
    const plannedQuantity = Number(item.plannedQuantity) || 0;
    const executedQuantity = Number(item.executedQuantity) || 0;
    const saleUnitPrice = Number(item.saleUnitPrice) || 0;
    const hasCost = item.costUnitPrice !== null
      && item.costUnitPrice !== undefined
      && Number.isFinite(Number(item.costUnitPrice));
    const costUnitPrice = hasCost ? Number(item.costUnitPrice) || 0 : 0;
    const isInternalUse = item.isInternalUse === true;
    return `
      <article class="order-item-card" data-order-item="${escapeHtml(item.id)}">
        <div class="order-item-heading">
          <div><h4>${escapeHtml(item.name)}</h4><p>${escapeHtml(item.kind)} · ${escapeHtml(item.unit)} · ${escapeHtml(item.catalogItemId || "Sem vínculo de catálogo")}</p></div>
          <span class="order-item-status order-item-status-${escapeHtml(item.status)}">${escapeHtml(itemProgressLabel(item.status))}</span>
        </div>
        ${isInternalUse ? '<p class="order-item-description">Material de uso interno · não faturável</p>' : ""}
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
          ${isInternalUse ? "" : `<span>Venda/un. <strong>${escapeHtml(formatCurrency(saleUnitPrice))}</strong></span>
          <span>Venda prevista <strong>${escapeHtml(formatCurrency(plannedQuantity * saleUnitPrice))}</strong></span>
          <span>Venda realizada <strong>${escapeHtml(formatCurrency(executedQuantity * saleUnitPrice))}</strong></span>`}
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
    { title: "Serviços", items: items.filter((item) => item.kind === "servico" && !item.isInternalUse), emptyText: "Nenhum serviço registrado nesta OS." },
    { title: "Produtos e materiais faturáveis", items: items.filter((item) => item.kind !== "servico" && !item.isInternalUse), emptyText: "Nenhum produto ou material registrado nesta OS." },
    { title: "Materiais usados (não faturáveis)", items: items.filter((item) => item.isInternalUse), emptyText: "Nenhum material interno utilizado nesta OS." },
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
  const margin = order.status === "concluida" ? orderMargin(order) : null;
  const marginNote = margin
    ? `<span>Margem sobre custos cadastrados <strong>${escapeHtml(formatCurrency(margin.margin))} (${escapeHtml(formatMarginPercent(margin.marginPercent))})</strong></span>`
      + (margin.costIncomplete ? "<span>Custo incompleto: margem real pode ser menor</span>" : "")
    : "";
  elements.orderItemsSummary.innerHTML = `
    <span>Venda prevista <strong>${escapeHtml(formatCurrency(totals.plannedSale))}</strong></span>
    <span>Venda executada <strong>${escapeHtml(formatCurrency(totals.executedSale))}</strong></span>
    <span>Custo previsto <strong>${escapeHtml(formatCurrency(totals.plannedCost))}</strong></span>
    <span>Custo executado <strong>${escapeHtml(formatCurrency(totals.executedCost))}</strong></span>
    <span>Diferença previsto/realizado <strong>${escapeHtml(formatCurrency(totals.executedSale - totals.plannedSale))}</strong></span>
    ${marginNote}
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

async function changeOrderItemWithStock(order, item, changes) {
  const expectedQuantity = Number(item.executedQuantity || 0);
  const expectedStatus = item.status;
  const expectedNotes = item.notes || "";
  if (isCloudEnvironment()) {
    const { error } = await supabaseClient.rpc("change_order_item_with_stock", {
      p_id: item.id, p_expected_quantity: expectedQuantity, p_expected_status: expectedStatus,
      p_expected_notes: expectedNotes, p_quantity: changes.quantity === undefined ? null : changes.quantity,
      p_status: changes.status || null, p_notes: changes.notes || "", p_remove: changes.remove === true,
    });
    if (error) throw error;
    await loadServiceOrderItems();
  } else {
    const provider = currentDataProvider();
    const generation = demoGeneration;
    const actorId = currentProfileUserId();
    const scope = demoCompanyScope();
    const refreshed = await runDemoProviderOperation(async () => {
      await provider.changeOrderItem({
        orderId: order.id, itemId: item.id, actorId, expectedQuantity, expectedStatus, expectedNotes, ...changes,
      }, { companyScope: scope });
      return provider.readOrders({ company: order.company });
    });
    if (!isDemoEnvironment() || generation !== demoGeneration || currentProfileUserId() !== actorId) return false;
    const updated = refreshed.find((entry) => entry.id === order.id);
    if (!updated) throw new Error("A ordem atualizada não está mais disponível.");
    orders = orders.map((entry) => entry.id === order.id ? normalizeServiceOrder(updated) : entry);
  }
  return true;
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

async function recordLegacyUsedServiceOrderMaterial(order, item) {
  if (!legacySnapshot) throw new Error("Os dados locais ainda não foram carregados.");
  const movements = window.AceguaLegacyStock.parseList(
    legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
  const catalog = window.AceguaLegacyStock.parseList(
    legacySnapshot.get(CATALOG_STORAGE_KEY), "Catálogo").map(normalizeCatalogItem);
  const prepared = window.AceguaLegacyStock.prepare({
    id: createRequestUuid(), catalogItemId: item.catalogItemId, company: order.company,
    kind: "saida", quantity: item.executedQuantity, reason: "Utilização em ordem de serviço",
  }, movements, catalog);
  prepared.movement.serviceOrderId = order.id;
  prepared.movement.serviceOrderItemId = item.id;
  const updatedOrder = { ...order, serviceOrderItems: [...(order.serviceOrderItems || []), item] };
  const updatedOrders = orders.map((entry) => entry.id === order.id ? updatedOrder : entry);
  const written = await getLegacyStorage().write({
    [STORAGE_KEY]: updatedOrders,
    [STOCK_MOVEMENTS_STORAGE_KEY]: prepared.movements,
  }, new Map(legacySnapshot));
  written.forEach((value, key) => legacySnapshot.set(key, value));
  orders = updatedOrders.map(normalizeServiceOrder);
}

async function addUsedServiceOrderMaterial() {
  const orderId = elements.orderDetailsForm.elements.id.value;
  const order = orders.find((item) => item.id === orderId);
  const catalogItem = catalogItems.find((item) => item.id === elements.orderMaterialCatalogSelect.value);
  const quantity = Number(elements.orderMaterialQuantity.value);
  const notes = elements.orderMaterialNotes.value.trim();
  if (!order || order.status === "concluida" || isQuoteRecord(order) || !catalogItem
    || !hasPermission("orders.edit") || !hasPermission("catalog.view")
    || !hasPermission("stock.view") || !hasPermission("stock.move")
    || catalogItem.company !== order.company || catalogItem.kind !== "material"
    || !catalogItem.tracksStock || !catalogItem.isActive || !hasCompanyAccess(catalogItem.company)
    || !isValidItemQuantity(quantity) || notes.length > 1000) {
    announce("Selecione um material ativo de estoque e informe a quantidade utilizada.");
    return;
  }

  const itemId = isDemoEnvironment()
    ? currentDataProvider().generateId("order-item")
    : `OSI-${createRequestUuid()}`;
  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("add_used_service_order_material", {
        p_id: itemId,
        p_service_order_id: order.id,
        p_catalog_item_id: catalogItem.id,
        p_quantity: quantity,
        p_notes: notes,
      });
      if (error) throw error;
      await loadServiceOrderItems();
    } else if (isDemoEnvironment()) {
      const provider = currentDataProvider();
      if (typeof provider.addUsedServiceOrderMaterial !== "function") {
        throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
      }
      const generation = demoGeneration;
      const actorId = currentProfileUserId();
      const refreshed = await runDemoProviderOperation(() => provider.addUsedServiceOrderMaterial({
        id: itemId, orderId: order.id, catalogItemId: catalogItem.id, quantity, notes, actorId,
      }, { companyScope: demoCompanyScope() }));
      if (generation !== demoGeneration || currentProfileUserId() !== actorId) return;
      const updated = refreshed.find((entry) => entry.id === order.id);
      if (!updated) throw new Error("A ordem atualizada não está mais disponível.");
      orders = orders.map((entry) => entry.id === order.id ? normalizeServiceOrder(updated) : entry);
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
        plannedQuantity: quantity,
        executedQuantity: quantity,
        status: "completed",
        notes,
        isInternalUse: true,
        costUnitPrice: catalogItem.costPrice,
        saleUnitPrice: 0,
      };
      await recordLegacyUsedServiceOrderMaterial(order, newItem);
    }
    elements.orderMaterialCatalogSelect.value = "";
    elements.orderMaterialQuantity.value = "1";
    elements.orderMaterialNotes.value = "";
    renderServiceOrderItems(orders.find((item) => item.id === order.id));
    announce(`Material "${catalogItem.name}" registrado como uso interno.`);
  } catch (error) {
    console.error("Não foi possível registrar o material usado na ordem de serviço.", error);
    announce(error.message || "Não foi possível registrar o material usado.");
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

  if (button.disabled) return;
  button.disabled = true;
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
    if (isCloudEnvironment() || isDemoEnvironment()) {
      if (!await changeOrderItemWithStock(order, currentItem, { quantity, status, notes })) return;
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
  } finally {
    button.disabled = false;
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
  if (!window.confirm(`Remover "${item.name}" (${plannedQuantity} ${item.unit}) desta OS? Unidades baixadas pelo estoque serão devolvidas. O catálogo e o orçamento original não serão alterados.`)) return;

  if (button.disabled) return;
  button.disabled = true;
  try {
    if (isCloudEnvironment() || isDemoEnvironment()) {
      if (!await changeOrderItemWithStock(order, item, { remove: true })) return;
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
  } finally {
    button.disabled = false;
  }
}


// Fotos de OS: no banco fica a referência "storage:<empresa>/<ordem>/<tipo>/<arquivo>"
// (arquivo no bucket privado service-order-photos). Entradas "data:..." são
// fotos novas ainda não salvas, fotos do DEMO ou base64 antigo — estas últimas
// continuam exibindo e são migradas para o Storage no próximo salvamento da OS.
function isStoragePhotoRef(photo) {
  return typeof photo === "string" && photo.startsWith(ORDER_PHOTO_STORAGE_PREFIX);
}

function storagePhotoPath(photo) {
  return isStoragePhotoRef(photo) ? photo.slice(ORDER_PHOTO_STORAGE_PREFIX.length) : "";
}

function orderPhotoStoragePath(company, orderId, type, fileName) {
  return `${company}/${orderId}/${type}/${fileName}`;
}

function removedStoragePhotoPaths(beforePhotos, afterPhotos) {
  const after = new Set((afterPhotos || []).filter(isStoragePhotoRef).map(storagePhotoPath));
  return (beforePhotos || []).filter(isStoragePhotoRef).map(storagePhotoPath)
    .filter((path) => path && !after.has(path));
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl).split(",");
  const mime = (header.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

async function uploadOrderPhotos(order, photosByType) {
  const uploadedPaths = [];
  const result = {};
  for (const type of ["arrival", "exit"]) {
    result[type] = [];
    for (const photo of photosByType[type] || []) {
      if (isStoragePhotoRef(photo) || !String(photo).startsWith("data:")) {
        result[type].push(photo);
        continue;
      }
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
      const path = orderPhotoStoragePath(order.company, order.id, type, fileName);
      const { error } = await supabaseClient.storage.from(ORDER_PHOTO_BUCKET)
        .upload(path, dataUrlToBlob(photo), { contentType: "image/jpeg", upsert: false });
      if (error) {
        await deleteStoragePhotos(uploadedPaths);
        throw new Error(`Não foi possível enviar uma foto da ordem (${error.message}). Nada foi salvo; tente novamente.`);
      }
      uploadedPaths.push(path);
      result[type].push(`${ORDER_PHOTO_STORAGE_PREFIX}${path}`);
    }
  }
  return { photos: result, uploadedPaths };
}

async function deleteStoragePhotos(paths, bucket = ORDER_PHOTO_BUCKET) {
  const unique = [...new Set((paths || []).filter(Boolean))];
  if (!unique.length || !isCloudEnvironment() || !supabaseClient) return;
  const cache = bucket === CATALOG_PHOTO_BUCKET
    ? catalogPhotoSignedUrlCache
    : bucket === ORDER_SIGNATURE_BUCKET ? orderSignatureSignedUrlCache : orderPhotoSignedUrlCache;
  unique.forEach((path) => cache.delete(path));
  const { error } = await supabaseClient.storage.from(bucket).remove(unique);
  if (error) console.error("Não foi possível remover fotos do Storage.", error);
}

async function signedStoragePhotoUrl(bucket, cache, path) {
  let signedUrl = cache.get(path);
  if (!signedUrl) {
    const { data, error } = await supabaseClient.storage.from(bucket)
      .createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) {
      console.error("Não foi possível gerar o link da foto.", error);
      return "";
    }
    signedUrl = data.signedUrl;
    cache.set(path, signedUrl);
  }
  return signedUrl;
}

async function resolveOrderPhotoUrls(gallery) {
  if (!isCloudEnvironment() || !supabaseClient) return;
  const images = [...gallery.querySelectorAll("img[data-storage-path]")];
  for (const image of images) {
    const path = image.dataset.storagePath;
    const signedUrl = await signedStoragePhotoUrl(ORDER_PHOTO_BUCKET, orderPhotoSignedUrlCache, path);
    if (signedUrl && image.isConnected) image.src = signedUrl;
  }
}

function renderOrderPhotoGallery(type) {
  const photos = orderPhotoDraft[type];
  const gallery = type === "arrival" ? elements.arrivalPhotoGrid : elements.exitPhotoGrid;
  const label = type === "arrival" ? "chegada" : "saída";
  const canRemove = hasPermission("orders.edit") || (type === "exit" && hasPermission("orders.complete"));
  gallery.innerHTML = photos.map((photo, index) => `<figure class="order-photo">
    <img src="${escapeHtml(isStoragePhotoRef(photo) ? (orderPhotoSignedUrlCache.get(storagePhotoPath(photo)) || ORDER_PHOTO_PLACEHOLDER) : photo)}"${isStoragePhotoRef(photo) ? ` data-storage-path="${escapeHtml(storagePhotoPath(photo))}"` : ""} alt="Foto de ${label} ${index + 1}" />
    ${canRemove ? `<button type="button" data-remove-order-photo="${type}" data-photo-index="${index}" aria-label="Remover foto de ${label} ${index + 1}">×</button>` : ""}
  </figure>`).join("");
  gallery.hidden = photos.length === 0;
  resolveOrderPhotoUrls(gallery);
}

// Fotos do catálogo/estoque: mesmo padrão das fotos de OS — referência
// "storage:<empresa>/<item>/<arquivo>" no campo image, arquivo no bucket
// privado catalog-item-photos. Base64 antigo continua exibindo e migra
// automaticamente no primeiro acesso de quem tem catalog.edit.
function catalogPhotoStoragePath(company, itemId, fileName) {
  return `${company}/${itemId}/${fileName}`;
}

async function uploadCatalogImage(item) {
  if (!isCloudEnvironment() || !supabaseClient
    || isStoragePhotoRef(item.image) || !String(item.image || "").startsWith("data:")) {
    return { image: item.image || "", uploadedPath: "" };
  }
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  const path = catalogPhotoStoragePath(item.company, item.id, fileName);
  const { error } = await supabaseClient.storage.from(CATALOG_PHOTO_BUCKET)
    .upload(path, dataUrlToBlob(item.image), { contentType: "image/jpeg", upsert: false });
  if (error) {
    throw new Error(`Não foi possível enviar a foto do item (${error.message}). Nada foi salvo; tente novamente.`);
  }
  return { image: `${ORDER_PHOTO_STORAGE_PREFIX}${path}`, uploadedPath: path };
}

async function resolveCatalogPhotoUrls(root) {
  if (!isCloudEnvironment() || !supabaseClient || !root) return;
  const images = [...root.querySelectorAll("img[data-catalog-storage-path]")];
  for (const image of images) {
    const signedUrl = await signedStoragePhotoUrl(
      CATALOG_PHOTO_BUCKET, catalogPhotoSignedUrlCache, image.dataset.catalogStoragePath);
    if (signedUrl && image.isConnected) image.src = signedUrl;
  }
}

// Migração idempotente das fotos antigas em base64: sobe o arquivo, troca a
// referência no banco e só então a foto deixa de ser base64. Falha em um item
// não bloqueia os demais nem o uso do sistema; tenta de novo no próximo acesso.
async function migrateCatalogPhotosToStorage() {
  if (catalogPhotoMigrationStarted || !isCloudEnvironment() || !supabaseClient
    || !hasPermission("catalog.edit")) return;
  const pending = catalogItems.filter((item) => String(item.image || "").startsWith("data:")
    && hasCompanyAccess(item.company));
  if (!pending.length) return;
  catalogPhotoMigrationStarted = true;
  let migrated = 0;
  for (const item of pending) {
    try {
      const { image, uploadedPath } = await uploadCatalogImage(item);
      const updated = { ...item, image };
      const saved = await saveCollection(CATALOG_STORAGE_KEY,
        catalogItems.map((record) => record.id === item.id ? updated : record),
        "a foto do item do catálogo", { record: updated, isUpdate: true });
      if (!saved) {
        await deleteStoragePhotos([uploadedPath], CATALOG_PHOTO_BUCKET);
        continue;
      }
      catalogItems = catalogItems.map((record) => record.id === item.id ? updated : record);
      migrated += 1;
    } catch (error) {
      console.error("Não foi possível migrar a foto do item do catálogo.", error);
    }
  }
  if (migrated) renderCatalog();
}

// Assinatura do cliente: imagem no bucket privado service-order-signatures,
// referência "storage:<empresa>/<ordem>/signature/<arquivo>" na OS, com nome
// de quem assinou e data/hora. No DEMO/local a imagem fica como data URL no
// próprio registro (IndexedDB/local), sem tocar o Storage real. A assinatura
// é opcional e não bloqueia a conclusão.
function clientSignatureStoragePath(company, orderId, fileName) {
  return `${company}/${orderId}/signature/${fileName}`;
}

function canCollectClientSignature(order) {
  return Boolean(order && !isQuoteRecord(order) && !generatedOrderForQuote(order.id)
    && hasCompanyAccess(order.company)
    && (hasPermission("orders.edit") || hasPermission("orders.complete"))
    && (!order.clientSignature || hasPermission("orders.edit")));
}

function resetOrderSignatureDraft(order) {
  orderSignatureDraft = {
    image: order && order.clientSignature || "",
    signerName: order && order.clientSignerName || order && order.client || "",
    signedAt: order && order.clientSignedAt || null,
    hasDrawing: false,
    clearedSaved: false,
    drawing: false,
    lastPoint: null,
  };
  clearOrderSignatureCanvas();
  if (elements.orderSignerName) elements.orderSignerName.value = orderSignatureDraft.signerName;
}

function clearOrderSignatureCanvas() {
  const canvas = elements.orderSignaturePad;
  if (!canvas) return;
  const context = canvas.getContext("2d");
  context.save();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();
}

async function resolveOrderSignaturePreview(order) {
  const image = elements.orderSignatureImage;
  if (!image || !order || !order.clientSignature || orderSignatureDraft.clearedSaved) return;
  if (isStoragePhotoRef(order.clientSignature)) {
    if (!isCloudEnvironment() || !supabaseClient) return;
    const path = storagePhotoPath(order.clientSignature);
    const signedUrl = await signedStoragePhotoUrl(
      ORDER_SIGNATURE_BUCKET, orderSignatureSignedUrlCache, path);
    if (signedUrl && elements.orderDetailsForm.elements.id.value === order.id) {
      image.src = signedUrl;
    }
  } else {
    image.src = order.clientSignature;
  }
}

function renderOrderSignature(order) {
  const section = elements.orderSignatureSection;
  if (!section || !order) return;
  const isQuote = isQuoteRecord(order) || Boolean(generatedOrderForQuote(order.id));
  section.hidden = isQuote || !hasPermission("orders.view") || !hasCompanyAccess(order.company);
  if (section.hidden) return;

  const hasSavedSignature = Boolean(order.clientSignature) && !orderSignatureDraft.clearedSaved;
  const canCollect = canCollectClientSignature(order);
  elements.orderSignatureBadge.hidden = !hasSavedSignature;
  elements.orderSignaturePreview.hidden = !hasSavedSignature;
  if (hasSavedSignature) {
    const signedAt = order.clientSignedAt
      ? new Date(order.clientSignedAt).toLocaleString("pt-BR", {
        dateStyle: "short", timeStyle: "short",
      }) : "";
    elements.orderSignatureCaption.textContent =
      `${order.clientSignerName || order.client}${signedAt ? ` · ${signedAt}` : ""}`;
    resolveOrderSignaturePreview(order);
  }
  elements.orderSignatureStatus.textContent = hasSavedSignature
    ? canCollect
      ? "Assinatura salva. Desenhe novamente apenas se precisar substituí-la."
      : "Assinatura salva nesta ordem de serviço."
    : canCollect
      ? "Opcional. Peça para o cliente assinar na tela ao concluir o atendimento."
      : "Nenhuma assinatura registrada nesta ordem de serviço.";
  elements.orderSignaturePadWrap.hidden = !canCollect;
  elements.orderSignerName.disabled = !canCollect;
  elements.orderSignaturePad.classList.toggle("is-disabled", !canCollect);
  elements.clearOrderSignatureButton.disabled = !canCollect;
  elements.saveOrderSignatureButton.disabled = !canCollect;
  elements.removeOrderSignatureButton.hidden = !(order.clientSignature
    && hasPermission("orders.edit") && !orderSignatureDraft.clearedSaved);
  const canReceipt = hasPermission("orders.view") && hasCompanyAccess(order.company);
  elements.downloadOrderReceiptButton.disabled = !canReceipt;
  elements.shareOrderReceiptButton.disabled = !canReceipt;
}

function desiredClientSignature(order) {
  if (orderSignatureDraft.clearedSaved) {
    return { clientSignature: "", clientSignerName: "", clientSignedAt: null, isNewDrawing: false };
  }
  const signerName = String(elements.orderSignerName.value || "").trim();
  if (orderSignatureDraft.hasDrawing) {
    if (!signerName) {
      announce("Informe o nome de quem assinou antes de salvar a assinatura.");
      elements.orderSignerName.focus();
      return null;
    }
    return {
      clientSignature: elements.orderSignaturePad.toDataURL("image/jpeg", 0.88),
      clientSignerName: signerName,
      clientSignedAt: new Date().toISOString(),
      isNewDrawing: true,
    };
  }
  if (order.clientSignature) {
    if (!signerName) {
      announce("Informe o nome de quem assinou.");
      elements.orderSignerName.focus();
      return null;
    }
    return {
      clientSignature: order.clientSignature,
      clientSignerName: signerName,
      clientSignedAt: order.clientSignedAt || null,
      isNewDrawing: false,
    };
  }
  return { clientSignature: "", clientSignerName: "", clientSignedAt: null, isNewDrawing: false };
}

function clientSignatureChanged(order, desired) {
  return desired.isNewDrawing
    || desired.clientSignature !== (order.clientSignature || "")
    || desired.clientSignerName !== (order.clientSignerName || "")
    || desired.clientSignedAt !== (order.clientSignedAt || null);
}

async function uploadClientSignature(order, desired) {
  const oldPath = isStoragePhotoRef(order.clientSignature)
    ? storagePhotoPath(order.clientSignature) : "";
  let uploadedPath = "";
  let copiedPath = "";
  let clientSignature = desired.clientSignature;

  if (isCloudEnvironment() && String(clientSignature).startsWith("data:")) {
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
    const path = clientSignatureStoragePath(order.company, order.id, fileName);
    const { error } = await supabaseClient.storage.from(ORDER_SIGNATURE_BUCKET)
      .upload(path, dataUrlToBlob(clientSignature), { contentType: "image/jpeg", upsert: false });
    if (error) {
      throw new Error(`Não foi possível enviar a assinatura (${error.message}). Nada foi salvo; tente novamente.`);
    }
    uploadedPath = path;
    clientSignature = `${ORDER_PHOTO_STORAGE_PREFIX}${path}`;
  } else if (isCloudEnvironment() && oldPath
    && clientSignature === order.clientSignature
    && oldPath.split("/")[0] !== order.company) {
    const fileName = oldPath.split("/").pop();
    const path = clientSignatureStoragePath(order.company, order.id, fileName);
    const { error } = await supabaseClient.storage.from(ORDER_SIGNATURE_BUCKET)
      .copy(oldPath, path);
    if (error) {
      throw new Error(`Não foi possível mover a assinatura para a nova empresa (${error.message}). Nada foi salvo.`);
    }
    copiedPath = path;
    clientSignature = `${ORDER_PHOTO_STORAGE_PREFIX}${path}`;
  }

  const newPath = isStoragePhotoRef(clientSignature) ? storagePhotoPath(clientSignature) : "";
  return {
    fields: {
      clientSignature,
      clientSignerName: desired.clientSignerName,
      clientSignedAt: desired.clientSignedAt,
    },
    uploadedPath,
    copiedPath,
    oldPathToDelete: oldPath && oldPath !== newPath ? oldPath : "",
  };
}

async function deleteClientSignatureFile(path) {
  if (!path || !isCloudEnvironment() || !supabaseClient) return;
  orderSignatureSignedUrlCache.delete(path);
  const { error } = await supabaseClient.storage.from(ORDER_SIGNATURE_BUCKET).remove([path]);
  if (error) console.error("Não foi possível remover a assinatura do Storage.", error);
}

async function saveClientSignatureFromDraft() {
  const orderId = elements.orderDetailsForm.elements.id.value;
  const order = orders.find((entry) => entry.id === orderId);
  if (!order || !canCollectClientSignature(order)) {
    announce("Seu cargo não permite coletar ou alterar a assinatura desta ordem.");
    return false;
  }
  const desired = desiredClientSignature(order);
  if (!desired) return false;
  if (!clientSignatureChanged(order, desired)) {
    announce(order.clientSignature
      ? "A assinatura já está salva nesta ordem."
      : "Peça para o cliente assinar na área indicada antes de salvar.");
    return false;
  }

  elements.saveOrderSignatureButton.disabled = true;
  elements.removeOrderSignatureButton.disabled = true;
  let uploaded = null;
  try {
    uploaded = await uploadClientSignature(order, desired);
    const updatedOrder = { ...order, ...uploaded.fields };
    const previousOrders = orders;
    orders = orders.map((entry) => entry.id === order.id ? updatedOrder : entry);
    if (!await saveOrders(updatedOrder)) {
      orders = previousOrders;
      await deleteClientSignatureFile(uploaded.uploadedPath || uploaded.copiedPath);
      return false;
    }
    await deleteClientSignatureFile(uploaded.oldPathToDelete);
    resetOrderSignatureDraft(updatedOrder);
    renderOrderSignature(updatedOrder);
    renderOrders();
    announce(updatedOrder.clientSignature
      ? `Assinatura de ${updatedOrder.clientSignerName} salva na ordem ${order.id}.`
      : `Assinatura removida da ordem ${order.id}.`);
    return true;
  } catch (error) {
    console.error("Não foi possível salvar a assinatura do cliente.", error);
    if (uploaded) await deleteClientSignatureFile(uploaded.uploadedPath || uploaded.copiedPath);
    announce(error.message || "Não foi possível salvar a assinatura. Nada foi salvo.");
    return false;
  } finally {
    elements.saveOrderSignatureButton.disabled = false;
    elements.removeOrderSignatureButton.disabled = false;
    const current = orders.find((entry) => entry.id === orderId);
    if (current && !elements.orderDetailsModal.hidden) renderOrderSignature(current);
  }
}

function orderSignaturePoint(event) {
  const canvas = elements.orderSignaturePad;
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

function initOrderSignaturePad() {
  const canvas = elements.orderSignaturePad;
  if (!canvas) return;
  clearOrderSignatureCanvas();
  canvas.addEventListener("pointerdown", (event) => {
    const order = orders.find((entry) => entry.id === elements.orderDetailsForm.elements.id.value);
    if (!order || !canCollectClientSignature(order)) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    orderSignatureDraft.drawing = true;
    orderSignatureDraft.clearedSaved = false;
    orderSignatureDraft.lastPoint = orderSignaturePoint(event);
    const context = canvas.getContext("2d");
    context.fillStyle = "#17212b";
    context.beginPath();
    context.arc(orderSignatureDraft.lastPoint.x, orderSignatureDraft.lastPoint.y, 2.6, 0, Math.PI * 2);
    context.fill();
    orderSignatureDraft.hasDrawing = true;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!orderSignatureDraft.drawing || !orderSignatureDraft.lastPoint) return;
    event.preventDefault();
    const point = orderSignaturePoint(event);
    const context = canvas.getContext("2d");
    context.strokeStyle = "#17212b";
    context.lineWidth = 5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(orderSignatureDraft.lastPoint.x, orderSignatureDraft.lastPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    orderSignatureDraft.lastPoint = point;
    orderSignatureDraft.hasDrawing = true;
  });
  const stop = () => {
    orderSignatureDraft.drawing = false;
    orderSignatureDraft.lastPoint = null;
  };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  elements.clearOrderSignatureButton.addEventListener("click", () => {
    clearOrderSignatureCanvas();
    orderSignatureDraft.hasDrawing = false;
    orderSignatureDraft.drawing = false;
    orderSignatureDraft.lastPoint = null;
  });
  elements.saveOrderSignatureButton.addEventListener("click", saveClientSignatureFromDraft);
  elements.removeOrderSignatureButton.addEventListener("click", async () => {
    if (!window.confirm("Remover a assinatura salva desta ordem de serviço?")) return;
    orderSignatureDraft.clearedSaved = true;
    orderSignatureDraft.hasDrawing = false;
    clearOrderSignatureCanvas();
    await saveClientSignatureFromDraft();
  });
  elements.downloadOrderReceiptButton.addEventListener("click", () => generateOrderReceipt("download"));
  elements.shareOrderReceiptButton.addEventListener("click", () => generateOrderReceipt("share"));
}

function buildOrderReceiptPayment(order) {
  if (!hasPermission("finance.view") || order.status !== "concluida") return null;
  const status = orderPaymentStatus(order);
  const declaration = financialDeclarations.find((entry) => entry.serviceOrderId === order.id
    && entry.company === order.company && ["pending", "approved"].includes(entry.status));
  const receivable = declaration && accountsReceivable.find((entry) =>
    entry.serviceOrderId === order.id && entry.company === order.company
    && String(entry.declarationId) === String(declaration.id));
  const payments = receivable
    ? receivablePayments.filter((entry) => String(entry.receivableId) === String(receivable.id))
    : [];
  const latestPayment = [...payments].sort((a, b) =>
    String(b.paymentDate).localeCompare(String(a.paymentDate)))[0];
  if (receivable) {
    return {
      label: status ? status.label : "Situação do pagamento",
      received: Number(receivable.initialReceivedAmount) + Number(receivable.amountPaid),
      balance: Number(receivable.balanceDue),
      method: latestPayment ? latestPayment.paymentMethod
        : declaration.confirmedPaymentMethod || declaration.declaredPaymentMethod || "",
      dueDate: receivable.dueDate || "",
      terms: receivable.terms || declaration.declaredTerms || "",
    };
  }
  if (declaration && declaration.status === "approved") {
    return {
      label: status ? status.label : "Situação do pagamento",
      received: declaration.confirmedReceivedAmount,
      balance: declaration.confirmedBalanceAmount,
      method: declaration.confirmedPaymentMethod || declaration.declaredPaymentMethod || "",
      dueDate: declaration.confirmedDueDate || declaration.declaredDueDate || "",
      terms: declaration.declaredTerms || "",
    };
  }
  return {
    label: status ? status.label : "Pagamento não informado",
    received: null,
    balance: null,
    method: declaration ? declaration.declaredPaymentMethod || "" : "",
    dueDate: declaration ? declaration.declaredDueDate || "" : "",
    terms: declaration ? declaration.declaredTerms || "" : "",
  };
}

async function receiptImageAsset(source, maxWidth, maxHeight, label = "") {
  if (!source) return null;
  try {
    const response = await fetch(source);
    if (!response.ok) return null;
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = reject;
        element.src = objectUrl;
      });
      const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
      if (!jpeg) return null;
      return {
        bytes: new Uint8Array(await jpeg.arrayBuffer()),
        width,
        height,
        label,
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch (error) {
    console.warn("Não foi possível incluir uma imagem no comprovante em PDF.", error);
    return null;
  }
}

async function receiptStorageSource(reference, bucket, cache) {
  if (!reference) return "";
  if (!isStoragePhotoRef(reference)) return reference;
  if (!isCloudEnvironment() || !supabaseClient) return "";
  return signedStoragePhotoUrl(bucket, cache, storagePhotoPath(reference));
}

async function generateOrderReceipt(action) {
  const orderId = elements.orderDetailsForm.elements.id.value;
  const order = orders.find((entry) => entry.id === orderId);
  if (!order || isQuoteRecord(order) || generatedOrderForQuote(order.id)
    || !hasPermission("orders.view") || !hasCompanyAccess(order.company)) {
    announce("Seu cargo não permite gerar o comprovante desta ordem.");
    return;
  }
  if (orderSignatureDraft.hasDrawing || orderSignatureDraft.clearedSaved) {
    announce("Salve a assinatura antes de gerar o comprovante, para ela entrar no PDF.");
    return;
  }

  const buttons = [elements.downloadOrderReceiptButton, elements.shareOrderReceiptButton];
  buttons.forEach((button) => { button.disabled = true; });
  try {
    const client = hasPermission("clients.view") && order.clientId
      ? clients.find((entry) => entry.id === order.clientId && hasCompanyAccess(entry.company))
      : null;
    const data = window.AceguaOrderReceipt.buildReceiptData(order, {
      client: client || {},
      includeValues: hasPermission("finance.view"),
      payment: buildOrderReceiptPayment(order),
      statusLabel: statusLabels[order.status] || order.status,
      issuedAt: new Date().toISOString(),
    });
    const [logo, signatureSource] = await Promise.all([
      order.company === COMPANY_ACEGUA_SECURITY
        ? receiptImageAsset("assets/images/acegua-logo-light.svg", 600, 400)
        : Promise.resolve(null),
      receiptStorageSource(order.clientSignature, ORDER_SIGNATURE_BUCKET, orderSignatureSignedUrlCache),
    ]);
    const signature = await receiptImageAsset(signatureSource, 900, 300);
    const photoRefs = [
      ...(order.arrivalPhotos || []).slice(0, 2).map((photo, index) => ({
        photo, label: `Foto de chegada ${index + 1}`,
      })),
      ...(order.exitPhotos || []).slice(0, 2).map((photo, index) => ({
        photo, label: `Foto de saída ${index + 1}`,
      })),
    ];
    const photos = [];
    for (const entry of photoRefs) {
      const source = await receiptStorageSource(
        entry.photo, ORDER_PHOTO_BUCKET, orderPhotoSignedUrlCache);
      const asset = await receiptImageAsset(source, 640, 480, entry.label);
      if (asset) photos.push(asset);
    }
    const blob = window.AceguaOrderReceipt.createPdfBlob(data, { logo, signature, photos });
    const fileName = `comprovante-${order.id.replace(/[^A-Za-z0-9_-]+/g, "-")}.pdf`;
    const file = new File([blob], fileName, { type: "application/pdf" });
    const download = () => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    if (action === "share" && navigator.share
      && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({
          title: `Comprovante da ordem ${order.id}`,
          text: `Comprovante da ordem de serviço ${order.id} — ${companyLabel(order.company)}.`,
          files: [file],
        });
        announce(`Comprovante da ordem ${order.id} compartilhado.`);
        return;
      } catch (error) {
        if (error && error.name === "AbortError") return;
        console.warn("Compartilhamento do PDF indisponível; baixando o arquivo.", error);
      }
    }
    download();
    announce(action === "share"
      ? "Compartilhamento de arquivo indisponível neste aparelho; o PDF foi baixado."
      : `Comprovante da ordem ${order.id} baixado em PDF.`);
  } catch (error) {
    console.error("Não foi possível gerar o comprovante em PDF.", error);
    announce("Não foi possível gerar o comprovante em PDF. Tente novamente.");
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
    const current = orders.find((entry) => entry.id === orderId);
    if (current && !elements.orderDetailsModal.hidden) renderOrderSignature(current);
  }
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

// Editar uma OS já concluída mantendo o status não persiste (proteção do
// encerramento financeiro). Reabrir (concluída -> outro status) precisa
// persistir, senão o banco continua "concluida" e a guarda de itens
// (add_service_order_item) recusa itens numa OS que a tela mostra reaberta.
function shouldPersistOrderDetails(currentOrder, updatedOrder) {
  return currentOrder.status !== "concluida" || updatedOrder.status !== "concluida";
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

  const signatureDesired = desiredClientSignature(currentOrder);
  if (!signatureDesired) return false;
  const signatureChanged = clientSignatureChanged(currentOrder, signatureDesired);
  const selectedCompany = hasPermission("orders.edit")
    ? normalizeCompany(formData.get("company")) : normalizeCompany(currentOrder.company);
  const signatureNeedsMove = isStoragePhotoRef(currentOrder.clientSignature)
    && storagePhotoPath(currentOrder.clientSignature).split("/")[0] !== selectedCompany
    && signatureDesired.clientSignature === currentOrder.clientSignature;
  if ((signatureChanged || signatureNeedsMove) && !canCollectClientSignature(currentOrder)) {
    announce("Seu cargo não permite coletar ou alterar a assinatura desta ordem.");
    return false;
  }

  const updatedOrder = {
    ...currentOrder,
    clientSignature: signatureDesired.clientSignature,
    clientSignerName: signatureDesired.clientSignerName,
    clientSignedAt: signatureDesired.clientSignedAt,
    client: hasPermission("orders.edit") ? String(formData.get("client")).trim() : currentOrder.client,
    clientId: hasPermission("orders.edit") ? clientIdFromForm(form, currentOrder.clientId) : currentOrder.clientId || null,
    service: hasPermission("orders.edit") ? String(formData.get("service")).trim() : currentOrder.service,
    serviceAddress: hasPermission("orders.edit") ? String(formData.get("serviceAddress") || "").trim() : currentOrder.serviceAddress || "",
    assignedTechnician: hasPermission("orders.edit") ? String(formData.get("assignedTechnician") || "").trim() : currentOrder.assignedTechnician || "",
    date: hasPermission("orders.edit") ? String(formData.get("date")) : currentOrder.date,
    scheduledTime: hasPermission("orders.edit")
      ? normalizeScheduledTime(formData.get("scheduledTime"))
      : normalizeScheduledTime(currentOrder.scheduledTime),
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
  if (!shouldPersistOrderDetails(currentOrder, updatedOrder) && signatureChanged) {
    // OS já concluída: só a assinatura é persistida aqui, sem reabrir nem
    // gravar as demais alterações do formulário (proteção do encerramento).
    return saveClientSignatureFromDraft();
  }
  let uploadedPhotoPaths = [];
  let uploadedSignature = null;
  if (isCloudEnvironment() && shouldPersistOrderDetails(currentOrder, updatedOrder)
    && (signatureChanged || signatureNeedsMove)) {
    try {
      uploadedSignature = await uploadClientSignature(
        { ...currentOrder, company: updatedOrder.company }, signatureDesired);
      Object.assign(updatedOrder, uploadedSignature.fields);
    } catch (error) {
      console.error("Não foi possível enviar a assinatura do cliente.", error);
      announce(error.message || "Não foi possível enviar a assinatura. Nada foi salvo.");
      return false;
    }
  }
  if (isCloudEnvironment() && shouldPersistOrderDetails(currentOrder, updatedOrder)) {
    try {
      const uploaded = await uploadOrderPhotos(updatedOrder, {
        arrival: updatedOrder.arrivalPhotos,
        exit: updatedOrder.exitPhotos,
      });
      updatedOrder.arrivalPhotos = uploaded.photos.arrival;
      updatedOrder.exitPhotos = uploaded.photos.exit;
      uploadedPhotoPaths = uploaded.uploadedPaths;
    } catch (error) {
      console.error("Não foi possível enviar as fotos da ordem de serviço.", error);
      if (uploadedSignature) {
        await deleteClientSignatureFile(uploadedSignature.uploadedPath || uploadedSignature.copiedPath);
      }
      announce(error.message || "Não foi possível enviar as fotos da ordem. Nada foi salvo.");
      return false;
    }
  }
  const removedPhotoPaths = removedStoragePhotoPaths(
    [...(currentOrder.arrivalPhotos || []), ...(currentOrder.exitPhotos || [])],
    [...updatedOrder.arrivalPhotos, ...updatedOrder.exitPhotos],
  );
  const previousOrders = orders;
  orders = orders.map((order) => order.id === id ? updatedOrder : order);
  const alreadyCompleted = currentOrder.status === "concluida";
  if (shouldPersistOrderDetails(currentOrder, updatedOrder) && !await saveOrders(updatedOrder)) {
    orders = previousOrders;
    await deleteStoragePhotos(uploadedPhotoPaths);
    if (uploadedSignature) {
      await deleteClientSignatureFile(uploadedSignature.uploadedPath || uploadedSignature.copiedPath);
    }
    return false;
  }
  if (shouldPersistOrderDetails(currentOrder, updatedOrder)) {
    await deleteStoragePhotos(removedPhotoPaths);
    if (uploadedSignature) await deleteClientSignatureFile(uploadedSignature.oldPathToDelete);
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
  const financeStatusMessage = declarationResult.existing
    ? " A declaração já existia; nenhum novo pagamento foi registrado. Consulte Contas a receber ou a conferência financeira."
    : declarationResult.status === "pending"
      ? " A declaração financeira aguarda conferência; nenhum recebimento foi contabilizado."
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
  const selectable = clients.filter((client) => client.isActive && hasCompanyAccess(client.company));
  const nameCounts = new Map();
  selectable.forEach((client) => {
    const key = client.name.toLocaleLowerCase("pt-BR");
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  document.querySelectorAll("[data-client-link-field]").forEach((field) => {
    field.hidden = !canViewClients;
  });
  document.querySelectorAll("[data-client-selector]").forEach((select) => {
    const selectedId = select.value;
    const form = select.form;
    const company = form && form.elements.company ? form.elements.company.value : "";
    const options = selectable.filter((client) => !company || client.company === company);
    const historical = clients.find((client) => client.id === selectedId);
    if (historical && !options.some((client) => client.id === selectedId) && hasCompanyAccess(historical.company)) options.push(historical);
    select.replaceChildren(new Option("Não vincular um cadastro", ""));
    if (canViewClients) {
      options.forEach((client) => {
        const option = new Option(
          nameCounts.get(client.name.toLocaleLowerCase("pt-BR")) > 1
            ? `${client.name} — ${client.id}`
            : client.name,
          client.id,
        );
        if (!client.isActive) option.textContent += " (inativo, vínculo existente)";
        select.add(option);
      });
    }
    select.value = canViewClients && options.some((client) => client.id === selectedId) ? selectedId : "";
  });
}

function syncClientRecoveryFields() {
  const inactive = elements.clientForm.elements.isActive.value === "false";
  elements.clientForm.querySelectorAll(".client-recovery-field").forEach((field) => { field.hidden = !inactive; });
}

function clientWithAudit(client, previous) {
  const event = !previous ? (!client.isActive ? "inativado" : "")
    : previous.isActive !== client.isActive ? (client.isActive ? "reativado" : "inativado")
      : previous.recoveryStatus !== client.recoveryStatus || previous.recoveryNotes !== client.recoveryNotes ? "recuperacao" : "";
  if (!event || isCloudEnvironment()) return client;
  const at = new Date().toISOString();
  return { ...client, recoveryUpdatedAt: at, recoveryHistory: [...client.recoveryHistory, {
    event, status: client.recoveryStatus, notes: client.recoveryNotes, at,
    actor: currentProfile && (currentProfile.full_name || currentProfile.email) || "Usuário local",
    actorId: currentProfileUserId(),
  }] };
}

async function refreshCloudClients() {
  const { data, error } = await supabaseClient.from("clients").select("*").order("name", { ascending: true });
  if (error) throw error;
  clients = data.map((record) => normalizeClient(collectionFromCloud(CLIENT_STORAGE_KEY, record)));
}

function getDefaultPage() {
  return hasPermission("dashboard.view") ? "inicio"
    : hasPermission("orders.view") ? "ordens"
      : hasPermission("clients.view") ? "clientes"
        : hasPermission("catalog.view") ? "catalogo"
          : hasPermission("stock.view") ? "estoque"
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
    estoque: "stock.view",
    financeiro: "finance.view",
  };
  if (page === "equipe") {
    return ["team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission);
  }
  return Boolean(permissions[page] && hasPermission(permissions[page]));
}

function navRouteForHash(hash) {
  const requestedPage = String(hash || "").replace(/^#/, "");
  const routes = {
    "ordens/andamento": { page: "ordens", filter: "andamento" },
    "ordens/agendada": { page: "ordens", filter: "agendada" },
    "ordens/concluida": { page: "ordens", filter: "concluida" },
    "ordens/atrasadas": { page: "ordens", filter: "atrasadas" },
    "orcamentos/pendentes": { page: "orcamentos", filter: "orcamento_pendente" },
    "agenda/hoje": { page: "agenda", todayOnly: true },
  };
  if (routes[requestedPage]) return routes[requestedPage];
  const knownPages = ["inicio", "ordens", "agenda", "orcamentos", "clientes", "catalogo", "estoque", "equipe", "financeiro"];
  return knownPages.includes(requestedPage) ? { page: requestedPage } : null;
}

function navigateToInitialRoute() {
  if (routeClientProfileHash()) return;

  const knownPages = ["inicio", "ordens", "agenda", "orcamentos", "clientes", "catalogo", "estoque", "equipe", "financeiro"];
  const requestedPage = window.location.hash.slice(1);
  const route = navRouteForHash(window.location.hash) || { page: requestedPage };
  const page = knownPages.includes(route.page) && canAccessPage(route.page)
    ? route.page
    : getDefaultPage();
  const link = document.querySelector(`.nav-link[data-page="${page}"]`);

  if (route.page !== page || (!navRouteForHash(window.location.hash) && requestedPage !== page)) replaceLocationHash(page);
  if (!navigateToPage(page, link, null, route.page === page ? route : {})) {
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
    hash: window.location.hash || `#${activeLink ? activeLink.dataset.page : "clientes"}`,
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
    agendaTodayOnly,
    activeTeamTab,
    activeFinanceTab,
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
  if (!navigateToPage(page, link, null, { todayOnly: state.agendaTodayOnly })) {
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
  activeFinanceTab = state.activeFinanceTab;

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
  const route = navRouteForHash(window.location.hash);
  if (!route) return;
  const alreadyThere = route.page === currentPage
    && (!route.filter || route.filter === activeFilter)
    && (!route.todayOnly || agendaTodayOnly);
  if (alreadyThere) return;
  const link = document.querySelector(`.nav-link[data-page="${route.page}"]`);
  if (!navigateToPage(route.page, link, null, route)) {
    if (currentPage) replaceLocationHash(currentPage);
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
  if (linkedClient && !Array.from(form.elements.clientSelector.options).some((option) => option.value === clientId)) {
    form.elements.clientSelector.add(new Option(`${linkedClient.name} (vínculo existente)`, clientId));
  }
  form.elements.clientSelector.value = clientId;
}

function clientIdFromForm(form, existingClientId = null) {
  if (!hasPermission("clients.view")) {
    const submittedClientId = form.elements.clientId.value || null;
    return submittedClientId === (existingClientId || null) ? submittedClientId : null;
  }
  const selectedId = form.elements.clientSelector.value;
  return clients.some((client) => client.id === selectedId
    && (client.id === existingClientId || client.isActive && client.company === form.elements.company.value)) ? selectedId : null;
}

function renderClients() {
  const query = elements.clientSearch.value.trim().toLocaleLowerCase("pt-BR");
  const companyFilter = document.querySelector("#client-company-filter");
  const allowed = isDemoEnvironment() && demoViewCompany ? [demoViewCompany] : accessibleCompanies();
  const selectedCompany = companyFilter.value;
  companyFilter.innerHTML = (allowed.length > 1 ? '<option value="all">Todas as empresas</option>' : "")
    + allowed.map((company) => `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`).join("");
  companyFilter.value = allowed.includes(selectedCompany) || selectedCompany === "all" && allowed.length > 1
    ? selectedCompany
    : allowed.length > 1 ? "all" : allowed[0] || "";
  const recoveryFilter = document.querySelector("#client-recovery-filter");
  document.querySelector("#client-recovery-filter-label").hidden = activeClientStatus !== "inactive";
  const scopedClients = clients.filter((client) => allowed.includes(client.company) && (companyFilter.value === "all" || client.company === companyFilter.value)
    && client.isActive === (activeClientStatus === "active"));
  const visibleClients = scopedClients.filter((client) => (!recoveryFilter.value || activeClientStatus === "active" || client.recoveryStatus === recoveryFilter.value)
    && `${client.name} ${client.phone} ${client.email} ${client.address} ${client.documentNumber} ${client.city}`.toLocaleLowerCase("pt-BR").includes(query));

  const clientRow = (client, index) => {
    const actions = [
      hasPermission("clients.edit") ? `<button class="row-action-text" type="button" data-edit-client="${escapeHtml(client.id)}">Editar</button>` : "",
      hasPermission("clients.edit") && !client.isActive ? `<button class="row-action-text reorg-primary-action" type="button" data-reactivate-client="${escapeHtml(client.id)}">Reativar cliente</button>` : "",
      hasPermission("clients.delete") ? `<button class="row-action-text" type="button" data-delete-client="${escapeHtml(client.id)}">Excluir</button>` : "",
    ].filter(Boolean).join("");
    return `<tr>
    <td data-label="Cliente"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(client.name))}</span><span class="client-info"><strong>${clientProfileLinkMarkup(client.id, client.name)}</strong><small>${escapeHtml(client.id)}</small></span></div></td>
    <td data-label="Tipo"><span class="client-type ${client.kind === "pj" ? "type-pj" : "type-pf"}">${client.kind === "pj" ? "Pessoa jurídica" : "Pessoa física"}</span></td>
    <td data-label="Telefone">${client.phone ? escapeHtml(client.phone) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="E-mail">${client.email ? escapeHtml(client.email) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="Situação">${client.isActive ? "Ativo" : escapeHtml(recoveryLabels[client.recoveryStatus] || client.recoveryStatus)}<br><small>${escapeHtml(companyLabels[client.company] || client.company)}</small></td>
    <td data-label="Ações">${actions ? `<div class="module-row-actions">${actions}</div>` : '<span class="module-muted">Sem ações</span>'}</td>
  </tr>`;
  };
  const groupedClients = groupClientsForList(visibleClients, activeClientStatus, {
    companies: companyLabels, recovery: recoveryLabels,
  });
  let clientRowIndex = 0;
  elements.clientTable.innerHTML = groupedClients.map((group) => `
    <tr class="reorg-group-row"><td colspan="6">
      <div class="reorg-group-heading"><h3>${escapeHtml(group.label)}</h3>
      <span>${group.count} ${group.count === 1 ? "cliente" : "clientes"}</span></div>
    </td></tr>`
    + group.items.map((client) => clientRow(client, clientRowIndex++)).join("")).join("");

  elements.clientsEmpty.hidden = visibleClients.length > 0;
  elements.clientTable.closest("table").hidden = visibleClients.length === 0;
  document.querySelector("#clients-summary").textContent = `Mostrando ${visibleClients.length} ${visibleClients.length === 1 ? "cliente" : "clientes"}`;
  const companyClients = clients.filter((client) => allowed.includes(client.company)
    && (companyFilter.value === "all" || client.company === companyFilter.value));
  document.querySelector("#client-active-total").textContent = companyClients.filter((client) => client.isActive).length;
  document.querySelector("#client-inactive-total").textContent = companyClients.filter((client) => !client.isActive).length;
  document.querySelector("#client-recovery-total").textContent = clientsRecoveryCount(companyClients);
  document.querySelector("#client-total").textContent = companyClients.length;
  document.querySelector("#client-individual-total").textContent = companyClients.filter((client) => client.kind === "pf").length;
  document.querySelector("#client-business-total").textContent = companyClients.filter((client) => client.kind === "pj").length;
  document.querySelector("#client-options").innerHTML = clients.filter((client) => client.isActive && allowed.includes(client.company)).map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("");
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
  elements.clientProfileNewQuote.hidden = !hasPermission("orders.create") || !client.isActive;
  elements.clientProfileNewOrder.hidden = !hasPermission("orders.create") || !client.isActive;
  const history = client.recoveryHistory || [];
  document.querySelector("#client-recovery-history-section").hidden = false;
  document.querySelector("#client-recovery-history-empty").hidden = history.length > 0;
  document.querySelector("#client-recovery-history").innerHTML = history.slice().reverse().map((entry) =>
    `<li class="client-profile-record"><span>${escapeHtml(formatDateTime(entry.at))} · ${escapeHtml(entry.actor || "Sistema")} · ${escapeHtml(entry.event)} · ${escapeHtml(recoveryLabels[entry.status] || entry.status || "")}${entry.notes ? ` · ${escapeHtml(entry.notes)}` : ""}</span></li>`).join("");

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
        <span><strong>${escapeHtml(order.service || "Orçamento")}</strong><small>${escapeHtml(order.id)} · ${escapeHtml(formatOrderDateTime(order))}${isApprovedQuote(order) ? " · Aprovado" : ""}</small></span>
        <strong>${formatCurrency(Number(order.value) || 0)}</strong>
      </button>
      ${editAction ? `<div class="module-row-actions">${editAction}</div>` : ""}
    </li>`;
  }).join("");
  elements.clientProfileOrdersList.innerHTML = serviceOrders.map((order) => `<li class="client-profile-record">
    <button class="client-profile-record-main" type="button" data-client-open-order="${escapeHtml(order.id)}" aria-label="Abrir ordem de serviço ${escapeHtml(order.id)}">
      <span><strong>${escapeHtml(order.service || "Ordem de serviço")}</strong><small>${escapeHtml(order.id)} · ${escapeHtml(formatOrderDateTime(order))} · ${escapeHtml(statusLabels[order.status] || "Atendimento")}</small></span>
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
  const companyItems = catalogItems.filter((item) => !item.deletedAt
    && (activeCatalogCompany === "all" || item.company === activeCatalogCompany) && hasCompanyAccess(item.company));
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

  const catalogKindLabels = {
    servico: "Serviços", produto: "Produtos e equipamentos",
    material: "Materiais de instalação", ferramenta: "Ferramentas",
  };
  const catalogCard = (item) => {
    const itemType = {
      produto: "Produto / equipamento",
      material: "Material de instalação",
      ferramenta: "Ferramenta",
      servico: "Serviço",
    }[item.kind] || "Item";
    const thumbnail = item.image
      ? `<img class="catalog-thumbnail-image" src="${escapeHtml(isStoragePhotoRef(item.image) ? (catalogPhotoSignedUrlCache.get(storagePhotoPath(item.image)) || ORDER_PHOTO_PLACEHOLDER) : item.image)}"${isStoragePhotoRef(item.image) ? ` data-catalog-storage-path="${escapeHtml(storagePhotoPath(item.image))}"` : ""} alt="" loading="lazy" />`
      : `<span class="catalog-placeholder-icon">${catalogIcon(item)}</span>`;
    const actions = [
      hasPermission("catalog.edit") ? `<button class="row-action-text reorg-primary-action" type="button" data-edit-item="${escapeHtml(item.id)}">Editar</button>` : "",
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
  };
  elements.catalogGrid.innerHTML = groupCatalogForList(visibleItems, catalogKindLabels)
    .map((group) => `
      <div class="reorg-group-heading catalog-group-heading"><h3>${escapeHtml(group.label)}</h3>
      <span>${group.count} ${group.count === 1 ? "item" : "itens"}</span></div>`
      + group.items.map(catalogCard).join("")).join("");

  elements.catalogEmpty.hidden = visibleItems.length > 0;
  elements.catalogGrid.hidden = visibleItems.length === 0;
  document.querySelector("#catalog-summary").textContent = `Mostrando ${visibleItems.length} ${visibleItems.length === 1 ? "item" : "itens"}`;
  document.querySelector("#catalog-total").textContent = statisticItems.length;
  document.querySelector("#catalog-inactive-total").textContent = companyItems.filter((item) => !item.isActive).length;
  document.querySelector("#catalog-service-total").textContent = statisticItems.filter((item) => item.kind === "servico").length;
  document.querySelector("#catalog-product-total").textContent = statisticItems.filter((item) => item.kind === "produto").length;
  document.querySelector("#catalog-material-total").textContent = statisticItems.filter((item) => item.kind === "material").length;
  resolveCatalogPhotoUrls(elements.catalogGrid);
  renderCatalogOptions(activeCatalogCompany === "all" ? defaultCompany() : activeCatalogCompany);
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
  document.querySelectorAll("[data-catalog-summary-filter]").forEach((card) => {
  card.addEventListener("click", () => {
    document.querySelector(`[data-catalog-filter="${card.dataset.catalogSummaryFilter}"]`)?.click();
  });
});
document.querySelectorAll("[data-reorg-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.reorgScroll)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
document.querySelectorAll("[data-catalog-filter]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.catalogFilter === activeCatalogFilter);
  });
  document.querySelectorAll("[data-catalog-status]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.catalogStatus === activeCatalogStatus);
  });
}

function renderCatalogOptions(company) {
  const companyItems = catalogItems.filter((item) => item.kind !== "ferramenta" && item.company === company && item.isActive && hasCompanyAccess(item.company));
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
  const items = catalogItems.filter((item) => item.kind !== "ferramenta" && item.company === company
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
  const receivableCard = (entry) => {
    const paymentAction = Number(entry.balanceDue) > 0 && canReview
      ? `<button class="button button-primary finance-account-primary" type="button" data-pay-receivable="${escapeHtml(entry.id)}">Receber</button>`
      : "";
    const status = Number(entry.balanceDue) === 0 ? "Quitada" : Number(entry.amountPaid) > 0 ? "Parcial" : "Em aberto";
    const dueBadge = entry.dueDate && Number(entry.balanceDue) > 0
      ? financeDueBadge(entry.dueDate, todayDateValue()) : null;
    return `<article class="finance-account-card">
      <div class="finance-account-main">
        <strong>OS ${escapeHtml(entry.serviceOrderReference)}</strong>
        <small>Valor total ${escapeHtml(formatCurrency(entry.totalAmount))}${entry.dueDate ? ` · vence ${escapeHtml(formatDate(entry.dueDate))}` : ""}</small>
        <span class="finance-company-badge">${escapeHtml(companyLabel(entry.company))}</span>
      </div>
      <div class="finance-account-side">
        ${dueBadge ? `<span class="finance-hero-due-badge is-${dueBadge.tone}">${escapeHtml(dueBadge.label)}</span>` : ""}
        <strong class="finance-account-amount is-income">${escapeHtml(formatCurrency(entry.balanceDue))}</strong>
        <small>Saldo a receber</small>
        <span class="finance-review-status${entry.balanceDue > 0 ? " is-pending" : " is-approved"}">${status}</span>
      </div>
      <div class="finance-account-actions">${paymentAction}</div>
    </article>`;
  };
  const receivableGroups = groupFinanceAccountsByDue(visibleReceivables.map((entry) => ({
    dueDate: entry.dueDate,
    open: Number(entry.balanceDue) > 0,
    balanceCents: Math.round(Number(entry.balanceDue) * 100),
    entry,
  })), todayDateValue());
  elements.receivablesList.innerHTML = receivableGroups.map((group) => `
    <section class="finance-account-group" aria-label="${escapeHtml(group.label)}">
      <header class="finance-group-heading">
        <h3>${escapeHtml(group.label)}</h3>
        <span>${group.count} ${group.count === 1 ? "conta" : "contas"} · <strong>${escapeHtml(formatCurrency(group.totalCents / 100))}</strong></span>
      </header>
      <div class="finance-account-cards">${group.items.map((item) => receivableCard(item.entry)).join("")}</div>
    </section>`).join("");
  elements.receivablesTable.hidden = visibleReceivables.length === 0;
  elements.receivablesEmpty.hidden = visibleReceivables.length > 0;
  const outstanding = visibleReceivables.filter((entry) => Number(entry.balanceDue) > 0);
  const outstandingCents = outstanding.reduce((total, entry) => total + Math.round(Number(entry.balanceDue) * 100), 0);
  elements.receivablesSummary.textContent = `${outstanding.length} ${outstanding.length === 1 ? "saldo pendente" : "saldos pendentes"} · ${formatCurrency(outstandingCents / 100)}`;
  const highlight = document.querySelector("#receivables-highlight");
  highlight.hidden = !hasPermission("finance.view");
  const companies = accessibleCompanies().filter((company) => !isDemoEnvironment() || !demoViewCompany || company === demoViewCompany);
  document.querySelector("#receivables-highlight-summary").innerHTML = companies.map((company) => {
    const companyReceivables = outstanding.filter((entry) => entry.company === company);
    const amount = companyReceivables.reduce((total, entry) => total + Math.round(Number(entry.balanceDue) * 100), 0);
    return `<span>${escapeHtml(companyLabel(company))} · ${companyReceivables.length} ${companyReceivables.length === 1 ? "conta pendente" : "contas pendentes"} · ${escapeHtml(formatCurrency(amount / 100))}</span>`;
  }).join("");

  const receivablesById = new Map(visibleReceivables.map((entry) => [entry.id, entry]));
  const visiblePayments = receivablePayments.filter((payment) => receivablesById.has(payment.receivableId));
  elements.receivablePaymentsList.innerHTML = visiblePayments.map((payment) => {
    const receivable = receivablesById.get(payment.receivableId);
    return `<tr>
      <td data-label="Data">${escapeHtml(formatDate(payment.paymentDate))}</td>
      <td data-label="Ordem">${escapeHtml(receivable.serviceOrderReference)}</td>
      <td data-label="Empresa">${escapeHtml(companyLabel(receivable.company))}</td>
      <td data-label="Carteira">${escapeHtml(financialWallets.find((wallet) => wallet.id === payment.walletId)?.name || "Sem carteira (registro antigo)")}</td>
      <td data-label="Forma">${escapeHtml(payment.paymentMethod)}</td>
      <td data-label="Responsável">${escapeHtml(payment.reportedByName)}</td>
      <td data-label="Valor" class="finance-amount is-income">${escapeHtml(formatCurrency(payment.amount))}</td>
    </tr>`;
  }).join("");
  elements.receivablePaymentsTable.hidden = visiblePayments.length === 0;
  elements.receivablePaymentsEmpty.hidden = visiblePayments.length > 0;
}

function accessibleFinancialCompanies() {
  return ALL_COMPANIES.filter((company) => hasCompanyAccess(company)
    && (!isDemoEnvironment() || !demoViewCompany || company === demoViewCompany));
}

function populateFinancialCompanyFilter(select, includeAll = false) {
  const previous = select.value;
  const companies = accessibleFinancialCompanies();
  select.innerHTML = (includeAll ? '<option value="todas">Todas as empresas</option>'
    : '<option value="">Selecione a empresa</option>')
    + companies.map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabel(company))}</option>`,
    ).join("");
  select.value = companies.includes(previous) || (includeAll && previous === "todas")
    ? previous
    : includeAll ? "todas" : "";
}

function financialWalletBalanceCentsAt(wallet, date) {
  return window.AceguaFinancialWorkflows.walletBalanceAt(wallet, date, {
    transactions: financialTransactions,
    transfers: financialTransfers,
  });
}

function renderFinancialReconciliation() {
  const section = document.querySelector("#financial-reconciliation-section");
  section.hidden = !hasPermission("finance.view");
  if (section.hidden) return;
  const companySelect = document.querySelector("#reconciliation-company");
  const walletSelect = document.querySelector("#reconciliation-wallet");
  populateFinancialCompanyFilter(companySelect);
  const company = companySelect.value;
  const wallets = financialWallets.filter((wallet) => wallet.company === company)
    .sort((left, right) => left.name.localeCompare(right.name));
  const previousWallet = walletSelect.value;
  walletSelect.innerHTML = wallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`,
  ).join("");
  walletSelect.value = wallets.some((wallet) => wallet.id === previousWallet) ? previousWallet : wallets[0]?.id || "";
  const start = document.querySelector("#reconciliation-from").value;
  const end = document.querySelector("#reconciliation-to").value;
  const wallet = wallets.find((entry) => entry.id === walletSelect.value);
  const existing = financialReconciliations.find((entry) => entry.walletId === walletSelect.value
    && entry.periodStart === start && entry.periodEnd === end);
  selectedFinancialReconciliationId = existing ? existing.id : "";
  const canEdit = hasPermission("finance.edit") && Boolean(wallet);
  const canReopen = hasPermission("finance.delete");
  const openingField = document.querySelector("#reconciliation-opening");
  const closingField = document.querySelector("#reconciliation-closing");
  const selectionKey = `${walletSelect.value}|${start}|${end}`;
  if (selectionKey !== reconciliationDraftKey) {
    reconciliationDraftKey = selectionKey;
    reconciliationDraftMatches = existing && Array.isArray(existing.matchedMovementIds)
      ? [...existing.matchedMovementIds] : [];
  }
  const matchedIds = reconciliationDraftMatches;
  const summaryElement = document.querySelector("#reconciliation-summary");
  const movementBody = document.querySelector("#reconciliation-movements");
  const statusNote = document.querySelector("#reconciliation-status-note");
  const saveButton = document.querySelector("#save-reconciliation");
  const finalizeButton = document.querySelector("#finalize-reconciliation");
  const reopenButton = document.querySelector("#reopen-reconciliation");
  const reasonField = document.querySelector("#reconciliation-adjustment-reason");
  const amountField = document.querySelector("#reconciliation-adjustment-amount");
  const historyElement = document.querySelector("#reconciliation-history");
  const validPeriod = wallet && window.AceguaFinancialWorkflows.validDate(start)
    && window.AceguaFinancialWorkflows.validDate(end) && start <= end;
  if (!validPeriod) {
    movementBody.innerHTML = "";
    document.querySelector("#reconciliation-empty").hidden = false;
    summaryElement.textContent = wallet ? "Informe um período válido." : "Cadastre uma carteira para iniciar a conciliação.";
    statusNote.textContent = "";
    saveButton.disabled = true;
    finalizeButton.disabled = true;
    reopenButton.hidden = true;
    historyElement.innerHTML = "";
    return;
  }
  if (document.activeElement !== openingField) openingField.value = existing ? Number(existing.statementOpening).toFixed(2) : "";
  if (document.activeElement !== closingField) closingField.value = existing ? Number(existing.statementClosing).toFixed(2) : "";
  if (document.activeElement !== amountField) amountField.value = existing ? Number(existing.adjustmentAmount || 0).toFixed(2) : "0.00";
  if (document.activeElement !== reasonField) reasonField.value = existing ? existing.adjustmentReason || "" : "";
  const result = window.AceguaFinancialWorkflows.reconcile(wallet, {
    periodStart: start,
    periodEnd: end,
    statementOpening: Number(openingField.value || 0),
    statementClosing: Number(closingField.value || 0),
    matchedMovementIds: matchedIds,
  }, { transactions: financialTransactions, transfers: financialTransfers });
  const currency = wallet.currency;
  const openingDiff = result.openingDifference / 100;
  const closingDiff = result.closingDifference / 100;
  summaryElement.innerHTML = `<p>Moeda: <strong>${escapeHtml(currency)}</strong> · Saldo inicial calculado: <strong>${escapeHtml(formatCurrency(result.calculatedOpening / 100, currency))}</strong> · Saldo final calculado: <strong>${escapeHtml(formatCurrency(result.calculatedClosing / 100, currency))}</strong></p><p>Diferença inicial: <strong>${escapeHtml(formatCurrency(openingDiff, currency))}</strong> · Diferença final: <strong>${escapeHtml(formatCurrency(closingDiff, currency))}</strong> · Conciliadas: ${result.matchedCount} · Pendentes: ${result.pendingCount}</p>`;
  const locked = Boolean(existing && existing.status === "reconciled");
  openingField.disabled = !canEdit || locked;
  closingField.disabled = !canEdit || locked;
  amountField.disabled = !canEdit || locked;
  reasonField.disabled = !canEdit || locked;
  movementBody.innerHTML = result.movements.map((movement) => {
    const checked = matchedIds.includes(movement.id);
    return `<tr><td data-label="Conciliada"><input type="checkbox" data-reconciliation-match="${escapeHtml(movement.id)}" ${checked ? "checked" : ""} ${!canEdit || locked ? "disabled" : ""} aria-label="Marcar ${escapeHtml(movement.description)} como conciliada" /></td><td data-label="Data">${escapeHtml(formatDate(movement.date))}</td><td data-label="Tipo">${escapeHtml(movement.type)}</td><td data-label="Descrição">${escapeHtml(movement.description)}</td><td data-label="Valor">${movement.amount >= 0 ? "+" : "−"}${escapeHtml(formatCurrency(Math.abs(movement.amount) / 100, movement.currency))}</td></tr>`;
  }).join("");
  document.querySelector("#reconciliation-empty").hidden = result.movements.length > 0;
  saveButton.disabled = !canEdit || locked;
  finalizeButton.disabled = !canEdit || locked || result.pendingCount > 0;
  reopenButton.hidden = !locked || !canReopen;
  statusNote.textContent = locked
    ? `Conciliação concluída em ${formatDateTime(existing.updatedAt)} por ${existing.updatedByName || "usuário"}.`
    : !canEdit ? "Seu cargo permite consultar, mas não alterar conciliações."
      : result.pendingCount > 0 ? "Marque todas as movimentações antes de concluir."
        : openingDiff !== 0 || closingDiff !== 0
          ? "Diferenças não geram lançamentos. Para concluir, informe o ajuste documentado e uma justificativa."
          : "Conciliação pronta para salvar ou concluir.";
  historyElement.innerHTML = financialReconciliations
    .filter((entry) => entry.company === company && entry.walletId === walletSelect.value)
    .sort((left, right) => right.periodStart.localeCompare(left.periodStart))
    .map((entry) => `<article class="finance-history-entry"><strong>${escapeHtml(formatDate(entry.periodStart))} a ${escapeHtml(formatDate(entry.periodEnd))}</strong> · ${entry.status === "reconciled" ? "Concluída" : "Em andamento"} · diferença final ${escapeHtml(formatCurrency(Number(entry.statementClosing) - Number(entry.calculatedClosing), entry.currency))}<button type="button" class="row-action-text" data-load-reconciliation="${escapeHtml(entry.id)}">Consultar</button>${(entry.history || []).map((item) => `<small>${escapeHtml(formatDateTime(item.at))} · ${escapeHtml(item.by || item.byName || "usuário")}${item.reason ? ` · ${escapeHtml(item.reason)}` : ""}</small>`).join("")}</article>`)
    .join("") || '<p class="module-muted">Nenhuma conciliação anterior para esta carteira.</p>';
}

function financialPeriodSnapshot(company, month) {
  const firstDay = `${month}-01`;
  if (!/^\d{4}-\d{2}$/.test(month) || !window.AceguaFinancialWorkflows.validDate(firstDay)) {
    throw new TypeError("Competência mensal inválida.");
  }
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
    .toISOString().slice(0, 10);
  const previousDate = new Date(`${firstDay}T00:00:00.000Z`);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  const periodOpeningDate = previousDate.toISOString().slice(0, 10);
  const companyWallets = financialWallets.filter((wallet) => wallet.company === company);
  const walletBalances = companyWallets.map((wallet) => ({
    walletId: wallet.id,
    name: wallet.name,
    currency: wallet.currency,
    openingBalance: financialPeriodSnapshotBalance(wallet, periodOpeningDate),
    openingDate: wallet.openingDate,
    closingBalance: financialPeriodSnapshotBalance(wallet, lastDay),
  }));
  const transactions = financialTransactions.filter((entry) => financeTransactionCompany(entry) === company
    && entry.date >= firstDay && entry.date <= lastDay);
  const totals = new Map();
  transactions.forEach((entry) => {
    const currency = entry.currency || "BRL";
    if (!totals.has(currency)) totals.set(currency, { currency, income: 0, expenses: 0, fees: 0, reversals: 0 });
    const row = totals.get(currency);
    const amount = Math.round(Number(entry.amount) * 100);
    if (entry.payableReversalOf) {
      row.reversals += amount;
      row.expenses -= amount;
    } else if (entry.kind === "receita") row.income += amount;
    else {
      row.expenses += amount;
      if (entry.financialTransferId || entry.payableFee) row.fees += amount;
    }
  });
  const companyTransfers = financialTransfers.filter((entry) => entry.company === company
    && ["completed", "reversed"].includes(entry.status) && entry.transferDate >= firstDay
    && entry.transferDate <= lastDay);
  const activePayments = demoPayablePayments.filter((payment) => payment.company === company
    && payment.paymentDate <= lastDay && !financialTransactions.some((entry) =>
      entry.payableReversalOf === payment.id && entry.date <= lastDay));
  const pendingPayables = demoAccountsPayable.filter((entry) => entry.company === company
    && entry.dueDate <= lastDay && entry.status !== "cancelled" && !entry.cancelled)
    .map((entry) => {
      const paid = activePayments.filter((payment) => payment.payableId === entry.id)
        .reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0);
      return { id: entry.id, description: entry.description, currency: entry.currency,
        dueDate: entry.dueDate, balance: Math.max(0, Math.round(Number(entry.amount) * 100) - paid) / 100 };
    }).filter((entry) => entry.balance > 0);
  const pendingReceivables = accountsReceivable.filter((entry) => entry.company === company
    && entry.dueDate && entry.dueDate <= lastDay)
    .map((entry) => {
      const receivedByDate = receivablePayments.filter((payment) => payment.receivableId === entry.id
        && payment.paymentDate <= lastDay)
        .reduce((sum, payment) => sum + Math.round(Number(payment.amount) * 100), 0);
      const balance = Math.max(0, Math.round(Number(entry.totalAmount) * 100)
        - Math.round(Number(entry.initialReceivedAmount) * 100) - receivedByDate) / 100;
      return { id: entry.id, reference: entry.serviceOrderReference,
        dueDate: entry.dueDate, currency: "BRL", balance };
    }).filter((entry) => entry.balance > 0);
  const rates = financialExchangeRates.filter((rate) => rate.company === company
    && rate.effectiveAt <= lastDay).sort((left, right) => right.effectiveAt.localeCompare(left.effectiveAt));
  const usedRates = Array.from(new Map(rates.map((rate) =>
    [`${rate.effectiveAt}|${rate.rate}`, { rate: Number(rate.rate), effectiveAt: rate.effectiveAt }])).values());
  const consolidated = walletBalances.reduce((result, wallet) => {
    const value = window.AceguaFinancialWorkflows.cents(wallet.closingBalance);
    if (wallet.currency === "BRL") result.amount += value;
    else {
      const rate = rates.find((entry) => entry.effectiveAt <= lastDay);
      if (!rate) result.available = false;
      else result.amount += Math.round(value / Number(rate.rate));
    }
    return result;
  }, { amount: 0, available: true });
  return {
    company,
    periodStart: firstDay,
    periodEnd: lastDay,
    walletBalances,
    totalsByCurrency: Array.from(totals.values()).map((entry) => ({
      currency: entry.currency,
      income: entry.income / 100,
      expenses: entry.expenses / 100,
      fees: entry.fees / 100,
      reversals: entry.reversals / 100,
      result: (entry.income + entry.expenses) / 100,
    })),
    transfers: companyTransfers.map((entry) => ({
      id: entry.id, type: entry.transferType, status: entry.status,
      sourceAmount: Number(entry.sourceAmount), sourceCurrency: entry.sourceCurrency,
      destinationAmount: Number(entry.destinationAmount), destinationCurrency: entry.destinationCurrency,
      date: entry.transferDate,
    })),
    pendingPayables,
    pendingReceivables,
    rates: usedRates,
    consolidatedBRL: { amount: consolidated.amount / 100, available: consolidated.available },
  };
}

function financialPeriodSnapshotBalance(wallet, date) {
  return financialPeriodSnapshotBalanceCents(wallet, date) / 100;
}

function financialPeriodSnapshotBalanceCents(wallet, date) {
  if (date < wallet.openingDate) return 0;
  const opening = window.AceguaFinancialWorkflows.cents(wallet.openingBalance || 0);
  const tx = financialTransactions.filter((entry) => financeTransactionCompany(entry) === wallet.company
    && entry.walletId === wallet.id && entry.date >= wallet.openingDate && entry.date <= date);
  const transactionCents = tx.reduce((sum, entry) => {
    const amount = window.AceguaFinancialWorkflows.cents(entry.amount);
    return sum + (entry.kind === "receita" ? amount : -amount);
  }, 0);
  const transferCents = financialTransfers.filter((entry) => entry.company === wallet.company
    && ["completed", "reversed"].includes(entry.status) && entry.transferDate >= wallet.openingDate
    && entry.transferDate <= date).reduce((sum, entry) => {
    if (entry.sourceWalletId === wallet.id) return sum - window.AceguaFinancialWorkflows.cents(entry.sourceAmount);
    if (entry.destinationWalletId === wallet.id) return sum + window.AceguaFinancialWorkflows.cents(entry.destinationAmount);
    return sum;
  }, 0);
  return opening + transactionCents + transferCents;
}

function renderFinancialPeriodClosures() {
  const section = document.querySelector("#financial-period-closing-section");
  section.hidden = !hasPermission("finance.view");
  if (section.hidden) return;
  const companySelect = document.querySelector("#period-close-company");
  populateFinancialCompanyFilter(companySelect);
  const company = companySelect.value;
  const monthInput = document.querySelector("#period-close-month");
  const month = monthInput.value || currentMonthValue();
  if (!monthInput.value) monthInput.value = month;
  const preview = document.querySelector("#period-close-preview");
  const closeButton = document.querySelector("#close-financial-period");
  const reasonInput = document.querySelector("#period-reopen-reason");
  if (!company) {
    preview.textContent = "Selecione uma empresa para consultar o fechamento.";
    closeButton.disabled = true;
    document.querySelector("#period-closures-history").textContent = "";
    reasonInput.disabled = true;
    return;
  }
  const current = financialPeriodClosures.find((entry) => entry.company === company
    && entry.periodStart === `${month}-01`);
  const canClose = hasPermission("finance.edit") && Boolean(company);
  const canReopen = hasPermission("finance.delete");
  const snapshot = financialPeriodSnapshot(company, month);
  preview.innerHTML = `<p>Período: <strong>${escapeHtml(formatDate(snapshot.periodStart))} a ${escapeHtml(formatDate(snapshot.periodEnd))}</strong> · Consolidado BRL: <strong>${snapshot.consolidatedBRL.available ? escapeHtml(formatCurrency(snapshot.consolidatedBRL.amount)) : "indisponível — cotação ausente"}</strong></p><p>${snapshot.walletBalances.map((wallet) => `${escapeHtml(wallet.name)}: ${escapeHtml(formatCurrency(wallet.closingBalance, wallet.currency))}`).join(" · ") || "Nenhuma carteira"} </p><p>Receitas/despesas: ${snapshot.totalsByCurrency.map((entry) => `${escapeHtml(entry.currency)} ${escapeHtml(formatCurrency(entry.income, entry.currency))} / ${escapeHtml(formatCurrency(entry.expenses, entry.currency))}`).join(" · ") || "sem movimentações"} · Tarifas: ${snapshot.totalsByCurrency.map((entry) => `${escapeHtml(formatCurrency(entry.fees, entry.currency))} ${escapeHtml(entry.currency)}`).join(", ") || "—"}</p><p>Contas pendentes até o fechamento: ${snapshot.pendingPayables.length} a pagar · ${snapshot.pendingReceivables.length} a receber · ${snapshot.transfers.length} transferências/estornos</p><p>Cotações: ${snapshot.rates.map((rate) => `1 BRL = ${rate.rate.toFixed(6)} UYU (${escapeHtml(formatDate(rate.effectiveAt))})`).join(" · ") || "nenhuma cotação histórica"}</p>`;
  closeButton.disabled = !canClose || Boolean(current && current.status === "closed");
  closeButton.textContent = current && current.status === "reopened" ? "Fechar novamente" : "Fechar competência";
  document.querySelector("#period-closures-history").innerHTML = financialPeriodClosures
    .filter((entry) => entry.company === company)
    .sort((left, right) => right.periodStart.localeCompare(left.periodStart))
    .map((entry) => `<article class="finance-history-entry"><strong>${escapeHtml(entry.periodStart.slice(0, 7))}</strong> · ${entry.status === "closed" ? "Fechado" : "Reaberto"} · ${escapeHtml(formatDateTime(entry.updatedAt || entry.createdAt))}<button type="button" class="row-action-text" data-view-period-closure="${escapeHtml(entry.id)}">Detalhes</button>${entry.status === "closed" && canReopen ? `<button type="button" class="row-action-text" data-reopen-period="${escapeHtml(entry.id)}">Reabrir</button>` : ""}${(entry.history || []).map((item) => `<small>${escapeHtml(formatDateTime(item.at))} · ${escapeHtml(item.by || item.byName || "usuário")}${item.reason ? ` · ${escapeHtml(item.reason)}` : ""}</small>`).join("")}</article>`)
    .join("") || '<p class="module-muted">Nenhum fechamento anterior para esta empresa.</p>';
  reasonInput.disabled = !canReopen;
}

function reportRowsTable(headers, rows, emptyText) {
  if (!rows.length) return `<p class="module-muted">${emptyText}</p>`;
  return `<div class="module-table-wrap finance-table-wrap"><table class="module-table finance-table"><thead><tr>${headers.map((value) => `<th>${escapeHtml(value)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

function getFinancialReportData(from, to, company, walletId = "todas", currency = "todas") {
  const dateAllowed = (date) => (!from || date >= from) && (!to || date <= to);
  const companyAllowed = (entryCompany) => (!company || company === "todas" || entryCompany === company);
  const scopedTransactions = financialTransactions.filter((entry) =>
    companyAllowed(financeTransactionCompany(entry)) && dateAllowed(entry.date)
    && (walletId === "todas" || entry.walletId === walletId)
    && (currency === "todas" || (entry.currency || "BRL") === currency));
  const scopedTransfers = financialTransfers.filter((entry) => companyAllowed(entry.company)
    && dateAllowed(entry.transferDate)
    && (walletId === "todas" || entry.sourceWalletId === walletId || entry.destinationWalletId === walletId)
    && (currency === "todas" || entry.sourceCurrency === currency || entry.destinationCurrency === currency));
  return window.AceguaFinancialWorkflows.summarize({
    from, to, company,
    transactions: scopedTransactions,
    transfers: scopedTransfers,
    payables: demoAccountsPayable.filter((entry) => companyAllowed(entry.company)
      && dateAllowed(entry.dueDate) && (currency === "todas" || entry.currency === currency)),
    payablePayments: demoPayablePayments,
    receivables: accountsReceivable.filter((entry) => companyAllowed(entry.company)
      && dateAllowed(entry.dueDate) && (currency === "todas" || currency === "BRL")),
  });
}

function financialReportSummaryLines(summary) {
  const money = (cents) => formatCurrency(cents / 100, summary.currency);
  const signed = (cents) => `${cents < 0 ? "−" : ""}${money(Math.abs(cents))}`;
  return [
    {
      title: "Caixa do período",
      rows: [
        ["Saldo inicial", money(summary.openingBalance), ""],
        ["Entrou", money(summary.income), "is-positive"],
        ["Saiu", signed(-summary.expense), "is-negative"],
        ["Resultado do caixa", signed(summary.cashResult), summary.cashResult < 0 ? "is-negative" : "is-positive"],
        ["Saldo ao fim do período", signed(summary.closingBalance), ""],
      ],
      totalIndex: 3,
    },
    {
      title: "Competência do período",
      rows: [
        ["Entrou", money(summary.income), "is-positive"],
        ["Saiu do caixa", signed(-summary.expense), "is-negative"],
        ["Contas geradas no período, ainda a pagar", signed(-summary.generatedPayables), "is-negative"],
        ["Resultado real do período", signed(summary.realResult), summary.realResult < 0 ? "is-negative" : "is-positive"],
      ],
      totalIndex: 3,
    },
    {
      title: "Saldo hoje",
      rows: [
        ["Saldo nas carteiras", signed(summary.balanceToday), ""],
        ["Comprometido (vence em até 30 dias)", signed(-summary.committed), "is-negative"],
        ["Livre de verdade", signed(summary.freeBalance), summary.freeBalance < 0 ? "is-negative" : "is-positive"],
      ],
      totalIndex: 2,
    },
  ];
}

function renderFinancialReportSummary(summaries) {
  const container = document.querySelector("#financial-report-summary");
  if (!summaries.length) {
    container.innerHTML = "";
    return;
  }
  container.innerHTML = summaries.map((summary) => `
    <section class="financial-report-summary-group" aria-label="Resumo ${escapeHtml(companyLabel(summary.company))}">
      <h3>Resumo do período · ${escapeHtml(companyLabel(summary.company))} · ${escapeHtml(summary.currency)}</h3>
      <div class="financial-report-summary-cards">
        ${financialReportSummaryLines(summary).map((card) => `
          <article class="financial-report-summary-card">
            <h4>${escapeHtml(card.title)}</h4>
            <dl>${card.rows.map(([label, value, tone], index) => `
              <div class="${index === card.totalIndex ? "is-total" : ""}"><dt>${escapeHtml(label)}</dt><dd class="${tone}">${escapeHtml(value)}</dd></div>`).join("")}
            </dl>
          </article>`).join("")}
      </div>
    </section>`).join("");
}

function financialReportExportData() {
  const section = document.querySelector("#financial-reports-section");
  const summaries = JSON.parse(section.dataset.summaryRows || "[]");
  const from = document.querySelector("#report-from").value;
  const to = document.querySelector("#report-to").value;
  const period = from || to
    ? `${from ? formatDate(from) : "início"} a ${to ? formatDate(to) : "hoje"}`
    : "todo o período";
  return { summaries, period };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function financialReportImageCardHeight(rowCount) {
  const firstRowY = 95;
  const rowHeight = 62;
  const valueOffset = 34;
  const bottomPadding = 36;
  return firstRowY + (Math.max(1, rowCount) - 1) * rowHeight + valueOffset + bottomPadding;
}

function exportFinancialReportImage() {
  const { summaries, period } = financialReportExportData();
  if (!summaries.length) {
    announce("Selecione um período com dados para exportar a imagem do relatório.");
    return;
  }
  const width = 1080;
  const groups = summaries.map((summary) => {
    const cards = financialReportSummaryLines(summary);
    const cardHeight = Math.max(...cards.map((card) => financialReportImageCardHeight(card.rows.length)));
    return { summary, cards, cardHeight };
  });
  const height = 190 + groups.reduce((total, group) => total + 40 + group.cardHeight + 50, 0) + 70;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#131b26";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#c40001";
  ctx.fillRect(0, 0, width, 14);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 44px Manrope, sans-serif";
  ctx.fillText("Relatório financeiro", 60, 85);
  ctx.fillStyle = "#b4becd";
  ctx.font = "400 30px 'DM Sans', sans-serif";
  ctx.fillText(period, 60, 135);
  let y = 190;
  groups.forEach(({ summary, cards, cardHeight }) => {
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 34px Manrope, sans-serif";
    ctx.fillText(`${companyLabel(summary.company)} · ${summary.currency}`, 60, y + 10);
    y += 40;
    const cardWidth = (width - 120 - 24) / 3;
    cards.forEach((card, cardIndex) => {
      const x = 60 + cardIndex * (cardWidth + 12);
      ctx.fillStyle = "#1c2634";
      ctx.beginPath();
      ctx.roundRect(x, y, cardWidth, cardHeight, 18);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 25px Manrope, sans-serif";
      ctx.fillText(card.title, x + 24, y + 45, cardWidth - 48);
      let rowY = y + 95;
      card.rows.forEach(([label, value, tone], rowIndex) => {
        const total = rowIndex === card.totalIndex;
        ctx.fillStyle = "#b4becd";
        ctx.font = `${total ? "700" : "400"} 21px 'DM Sans', sans-serif`;
        ctx.fillText(label, x + 24, rowY, cardWidth - 48);
        ctx.fillStyle = tone === "is-positive" ? "#4ade80" : tone === "is-negative" ? "#f87171" : "#ffffff";
        ctx.font = `${total ? "800 30px" : "600 26px"} 'DM Sans', sans-serif`;
        ctx.fillText(value, x + 24, rowY + 34, cardWidth - 48);
        rowY += 62;
      });
    });
    y += cardHeight + 50;
  });
  ctx.fillStyle = "#96a0af";
  ctx.font = "400 24px 'DM Sans', sans-serif";
  ctx.fillText(`Gerado em ${formatDate(todayDateValue())} · relatórios do sistema`, 60, height - 35);
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `relatorio-financeiro-${todayDateValue()}.png`);
  }, "image/png");
}

function exportFinancialReportPdf() {
  const { summaries, period } = financialReportExportData();
  if (!summaries.length) {
    announce("Selecione um período com dados para exportar o PDF do relatório.");
    return;
  }
  const lines = [
    { text: "Relatório financeiro", size: 18, bold: true },
    { text: period, size: 11 },
    { text: "" },
  ];
  summaries.forEach((summary) => {
    lines.push({ text: `${companyLabel(summary.company)} · ${summary.currency}`, size: 14, bold: true });
    financialReportSummaryLines(summary).forEach((card) => {
      lines.push({ text: card.title, size: 12, bold: true });
      card.rows.forEach(([label, value], index) => {
        lines.push({ text: `  ${label}: ${value}`, size: 11, bold: index === card.totalIndex });
      });
      lines.push({ text: "" });
    });
  });
  lines.push({ text: `Gerado em ${formatDate(todayDateValue())} · relatórios do sistema`, size: 9 });
  const escapePdf = (value) => String(value)
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "-")
    .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const latin1 = (value) => Uint8Array.from(String(value), (char) => char.charCodeAt(0) & 0xff);
  const pageLines = [];
  let current = [];
  let cursor = 790;
  lines.forEach((line) => {
    const step = (line.size || 11) + 7;
    if (cursor - step < 50) {
      pageLines.push(current);
      current = [];
      cursor = 790;
    }
    current.push({ ...line, y: cursor });
    cursor -= step;
  });
  pageLines.push(current);
  const objects = [];
  const addObject = (content) => {
    objects.push(content);
    return objects.length;
  };
  const fontRegular = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds = pageLines.map((page) => {
    const stream = page.map((line) =>
      `BT /${line.bold ? "F2" : "F1"} ${line.size || 11} Tf 50 ${line.y} Td (${escapePdf(line.text)}) Tj ET`,
    ).join("\n");
    const contentId = addObject(`<< /Length ${latin1(stream).length} >>\nstream\n${stream}\nendstream`);
    return addObject(`<< /Type /Page /Parent PAGES /MediaBox [0 0 595 842] `
      + `/Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  const pagesId = addObject(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  const parts = [latin1("%PDF-1.4\n")];
  const offsets = [0];
  let length = parts[0].length;
  objects.forEach((content, index) => {
    const body = latin1(`${index + 1} 0 obj\n${String(content).replace("PAGES", `${pagesId} 0 R`)}\nendobj\n`);
    offsets.push(length);
    parts.push(body);
    length += body.length;
  });
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
    + offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")
    + `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${length}\n%%EOF`;
  parts.push(latin1(xref));
  downloadBlob(new Blob(parts, { type: "application/pdf" }), `relatorio-financeiro-${todayDateValue()}.pdf`);
}

function renderFinancialReports() {
  const section = document.querySelector("#financial-reports-section");
  section.hidden = !hasPermission("finance.view");
  if (section.hidden) return;
  const companySelect = document.querySelector("#report-company");
  populateFinancialCompanyFilter(companySelect, true);
  const walletSelect = document.querySelector("#report-wallet");
  const selectedWallet = walletSelect.value;
  const company = companySelect.value;
  const allowedWallets = financialWallets.filter((wallet) => hasCompanyAccess(wallet.company)
    && (!isDemoEnvironment() || !demoViewCompany || wallet.company === demoViewCompany)
    && (company === "todas" || wallet.company === company));
  walletSelect.innerHTML = '<option value="todas">Todas as carteiras</option>' + allowedWallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)} · ${escapeHtml(companyLabel(wallet.company))}</option>`,
  ).join("");
  walletSelect.value = allowedWallets.some((wallet) => wallet.id === selectedWallet) ? selectedWallet : "todas";
  const from = document.querySelector("#report-from").value;
  const to = document.querySelector("#report-to").value;
  const currency = document.querySelector("#report-currency").value;
  const walletId = walletSelect.value;
  const notice = document.querySelector("#financial-report-notice");
  const invalid = from && to && from > to;
  const result = invalid ? { totals: [], categories: [], walletTotals: [], consolidatedBRL: [], missingRateCompanies: [], transfers: [], forecasts: [] }
    : getFinancialReportData(from, to, company, walletId, currency);
  const currencyAllowed = (value) => currency === "todas" || value === currency;
  const companyAllowed = (value) => hasCompanyAccess(value)
    && (!isDemoEnvironment() || !demoViewCompany || value === demoViewCompany);
  const summaries = invalid ? [] : window.AceguaFinancialWorkflows.reportSummary({
    from, to, today: todayDateValue(), company, walletId, currency,
    wallets: allowedWallets,
    transactions: financialTransactions.map((entry) => ({
      ...entry, company: financeTransactionCompany(entry),
    })),
    transfers: financialTransfers,
    payables: demoAccountsPayable.filter((entry) => companyAllowed(entry.company)),
    payablePayments: demoPayablePayments,
  }).filter((entry) => companyAllowed(entry.company));
  renderFinancialReportSummary(summaries);
  section.dataset.summaryRows = JSON.stringify(summaries);
  const totals = result.totals.filter((entry) => companyAllowed(entry.company) && currencyAllowed(entry.currency));
  const categories = result.categories.filter((entry) => companyAllowed(entry.company) && currencyAllowed(entry.currency)
    && (walletId === "todas" || financialTransactions.some((transaction) =>
      transaction.walletId === walletId && transaction.company === entry.company
      && (transaction.category || "Sem categoria") === entry.category)));
  const wallets = allowedWallets.filter((wallet) => (walletId === "todas" || wallet.id === walletId)
    && currencyAllowed(wallet.currency)).map((wallet) => {
    const balance = financialPeriodSnapshotBalance(wallet, todayDateValue());
    const rate = wallet.currency === "BRL" ? null : currentExchangeRate(wallet.company, todayDateValue());
    const converted = wallet.currency === "BRL" ? balance : rate ? balance / Number(rate.rate) : null;
    return `<tr><td>${escapeHtml(companyLabel(wallet.company))}</td><td>${escapeHtml(wallet.name)}</td><td>${escapeHtml(formatCurrency(balance, wallet.currency))}</td><td>${converted === null ? "— sem cotação atual" : escapeHtml(formatCurrency(converted))}</td></tr>`;
  });
  document.querySelector("#financial-report-totals").innerHTML = reportRowsTable(
    ["Empresa", "Moeda", "Receitas", "Despesas", "Resultado"],
    totals.map((entry) => `<tr><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(entry.currency)}</td><td>${escapeHtml(formatCurrency(entry.income / 100, entry.currency))}</td><td>${escapeHtml(formatCurrency(entry.expense / 100, entry.currency))}</td><td>${escapeHtml(formatCurrency(entry.result / 100, entry.currency))}</td></tr>`),
    "Sem movimentações para os filtros selecionados.",
  );
  document.querySelector("#financial-report-categories").innerHTML = reportRowsTable(
    ["Empresa", "Categoria", "Moeda", "Saldo"],
    categories.map((entry) => `<tr><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(entry.category)}</td><td>${escapeHtml(entry.currency)}</td><td>${escapeHtml(formatCurrency(entry.amount / 100, entry.currency))}</td></tr>`),
    "Sem receitas ou despesas por categoria.",
  );
  const reportTransactions = financialTransactions.filter((entry) =>
    companyAllowed(financeTransactionCompany(entry)) && (!from || entry.date >= from)
    && (!to || entry.date <= to) && (walletId === "todas" || entry.walletId === walletId)
    && (currency === "todas" || (entry.currency || "BRL") === currency));
  const reportChartGroups = new Map();
  reportTransactions.filter((entry) => entry.payableReversalOf || entry.kind !== "receita")
    .forEach((entry) => {
      const company = financeTransactionCompany(entry);
      const entryCurrency = entry.currency || "BRL";
      const typeLabel = entry.payableReversalOf ? "Estornos" : "Despesas";
      const key = `${company}|${entryCurrency}|${typeLabel}`;
      if (!reportChartGroups.has(key)) {
        reportChartGroups.set(key, {
          title: companyLabel(company), currency: entryCurrency, subtitle: `${typeLabel} por categoria`,
          totalLabel: `Total de ${typeLabel.toLocaleLowerCase("pt-BR")}`, segments: [],
        });
      }
      const label = entry.category || "Sem categoria";
      const segments = reportChartGroups.get(key).segments;
      const segment = segments.find((item) => item.label === label);
      const amountCents = Math.round(Number(entry.amount) * 100);
      if (segment) segment.valueCents += amountCents;
      else segments.push({ label, valueCents: amountCents });
    });
  renderFinancePieCharts(
    document.querySelector("#financial-report-charts"),
    Array.from(reportChartGroups.values()),
    "Não há despesas para os filtros selecionados.",
  );
  const transferMovements = financialTransfers.filter((entry) => companyAllowed(entry.company)
    && ["completed", "reversed"].includes(entry.status) && (!from || entry.transferDate >= from)
    && (!to || entry.transferDate <= to)
    && (walletId === "todas" || entry.sourceWalletId === walletId || entry.destinationWalletId === walletId)
    && (currency === "todas" || entry.sourceCurrency === currency || entry.destinationCurrency === currency))
    .flatMap((entry) => {
      const source = financialWallets.find((wallet) => wallet.id === entry.sourceWalletId);
      const destination = financialWallets.find((wallet) => wallet.id === entry.destinationWalletId);
      return [
        { date: entry.transferDate, company: entry.company, walletId: entry.sourceWalletId, wallet: source?.name || "Origem",
          description: entry.transferType === "reversal" ? "Estorno de transferência enviado" : "Transferência enviada",
          currency: entry.sourceCurrency, amount: -Number(entry.sourceAmount) },
        { date: entry.transferDate, company: entry.company, walletId: entry.destinationWalletId, wallet: destination?.name || "Destino",
          description: entry.transferType === "reversal" ? "Estorno de transferência recebido" : "Transferência recebida",
          currency: entry.destinationCurrency, amount: Number(entry.destinationAmount) },
      ];
    }).filter((entry) => walletId === "todas" || entry.walletId === walletId);
  const walletMovements = reportTransactions.map((entry) => ({
    date: entry.date,
    company: financeTransactionCompany(entry),
    wallet: financialWallets.find((wallet) => wallet.id === entry.walletId)?.name || "Sem carteira",
    description: entry.description,
    currency: entry.currency || "BRL",
    amount: Number(entry.amount) * (entry.payableReversalOf ? 1 : entry.kind === "receita" ? 1 : -1),
    type: entry.payableReversalOf ? "Estorno de despesa" : entry.financialTransferId || entry.payableFee
      ? "Tarifa" : entry.kind === "receita" ? "Receita" : "Despesa",
  })).concat(transferMovements).sort((left, right) => right.date.localeCompare(left.date));
  document.querySelector("#financial-report-wallet-movements").innerHTML = reportRowsTable(
    ["Data", "Empresa", "Carteira", "Tipo", "Descrição", "Valor original"],
    walletMovements.map((entry) => `<tr><td>${escapeHtml(formatDate(entry.date))}</td><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(entry.wallet)}</td><td>${escapeHtml(entry.type || "Transferência")}</td><td>${escapeHtml(entry.description)}</td><td>${entry.amount >= 0 ? "+" : "−"}${escapeHtml(formatCurrency(Math.abs(entry.amount), entry.currency))}</td></tr>`),
    "Sem movimentações por carteira no período.",
  );
  document.querySelector("#financial-report-wallets").innerHTML = reportRowsTable(
    ["Empresa", "Carteira", "Saldo original", "Equivalente BRL"],
    wallets,
    "Nenhuma carteira para os filtros selecionados.",
  );
  const fees = reportTransactions.filter((entry) => entry.financialTransferId || entry.payableFee);
  document.querySelector("#financial-report-fees").innerHTML = reportRowsTable(
    ["Data", "Empresa", "Descrição", "Moeda", "Tarifa"],
    fees.map((entry) => `<tr><td>${escapeHtml(formatDate(entry.date))}</td><td>${escapeHtml(companyLabel(financeTransactionCompany(entry)))}</td><td>${escapeHtml(entry.description)}</td><td>${escapeHtml(entry.currency || "BRL")}</td><td>${escapeHtml(formatCurrency(Number(entry.amount), entry.currency || "BRL"))}</td></tr>`),
    "Sem tarifas financeiras no período.",
  );
  const forecasts = result.forecasts.filter((entry) => companyAllowed(entry.company)
    && currencyAllowed(entry.currency)
    && (walletId === "todas" || entry.walletId === walletId));
  document.querySelector("#financial-report-forecasts").innerHTML = reportRowsTable(
    ["Vencimento", "Empresa", "Tipo", "Descrição", "Moeda", "Saldo previsto"],
    forecasts.map((entry) => `<tr><td>${escapeHtml(entry.date ? formatDate(entry.date) : "Sem data")}</td><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(entry.type)}</td><td>${escapeHtml(entry.description || "—")}</td><td>${escapeHtml(entry.currency)}</td><td>${escapeHtml(formatCurrency(entry.amount / 100, entry.currency))}</td></tr>`),
    "Sem contas pendentes no período.",
  );
  const transfers = result.transfers.filter((entry) => companyAllowed(entry.company)
    && (walletId === "todas" || entry.sourceWalletId === walletId || entry.destinationWalletId === walletId)
    && (currency === "todas" || entry.sourceCurrency === currency || entry.destinationCurrency === currency));
  document.querySelector("#financial-report-transfers").innerHTML = reportRowsTable(
    ["Data", "Empresa", "Origem", "Destino", "Tipo", "Situação"],
    transfers.map((entry) => {
      const source = financialWallets.find((wallet) => wallet.id === entry.sourceWalletId);
      const destination = financialWallets.find((wallet) => wallet.id === entry.destinationWalletId);
      return `<tr><td>${escapeHtml(formatDate(entry.transferDate))}</td><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(source?.name || "—")} · ${escapeHtml(formatCurrency(Number(entry.sourceAmount), entry.sourceCurrency))}</td><td>${escapeHtml(destination?.name || "—")} · ${escapeHtml(formatCurrency(Number(entry.destinationAmount), entry.destinationCurrency))}</td><td>${entry.transferType === "reversal" ? "Estorno" : "Transferência"}</td><td>${entry.status === "reversed" ? "Estornada" : "Concluída"}</td></tr>`;
    }),
    "Sem transferências no período.",
  );
  const compareFrom = document.querySelector("#report-compare-from").value;
  const compareTo = document.querySelector("#report-compare-to").value;
  const compare = compareFrom && compareTo && compareFrom <= compareTo
    ? getFinancialReportData(compareFrom, compareTo, company, walletId, currency).totals
      .filter((entry) => companyAllowed(entry.company) && currencyAllowed(entry.currency))
    : [];
  document.querySelector("#financial-report-comparison").innerHTML = reportRowsTable(
    ["Empresa", "Moeda", "Resultado atual", "Resultado comparado", "Variação"],
    totals.map((entry) => {
      const previous = compare.find((item) => item.company === entry.company && item.currency === entry.currency);
      const previousResult = previous ? previous.result : 0;
      return `<tr><td>${escapeHtml(companyLabel(entry.company))}</td><td>${escapeHtml(entry.currency)}</td><td>${escapeHtml(formatCurrency(entry.result / 100, entry.currency))}</td><td>${escapeHtml(formatCurrency(previousResult / 100, entry.currency))}</td><td>${escapeHtml(formatCurrency((entry.result - previousResult) / 100, entry.currency))}</td></tr>`;
    }),
    "Informe um período de comparação válido.",
  );
  const consolidatedText = result.consolidatedBRL.filter((entry) => companyAllowed(entry.company))
    .map((entry) => `${companyLabel(entry.company)}: ${entry.available
      ? formatCurrency(entry.amount / 100) : "indisponível (snapshot ausente)"}`).join(" · ");
  notice.textContent = invalid ? "Período inválido: a data inicial é posterior à final."
    : `Consolidado histórico em BRL: ${consolidatedText || "sem dados"}. Valores por moeda permanecem separados; equivalentes atuais de carteiras usam a cotação vigente.`;
  section.dataset.exportRows = JSON.stringify({
    summaries,
    totals: totals.map((entry) => ({ company: entry.company, currency: entry.currency, income: entry.income / 100, expense: entry.expense / 100, result: entry.result / 100 })),
    categories: categories.map((entry) => ({ company: entry.company, category: entry.category, currency: entry.currency, amount: entry.amount / 100 })),
    transfers: transfers.map((entry) => ({ id: entry.id, company: entry.company, date: entry.transferDate, sourceAmount: entry.sourceAmount, sourceCurrency: entry.sourceCurrency, destinationAmount: entry.destinationAmount, destinationCurrency: entry.destinationCurrency })),
    movements: walletMovements.map((entry) => ({ company: entry.company, date: entry.date, wallet: entry.wallet, type: entry.type || "Transferência", description: entry.description, currency: entry.currency, amount: entry.amount })),
    fees: fees.map((entry) => ({ company: financeTransactionCompany(entry), date: entry.date, description: entry.description, currency: entry.currency || "BRL", amount: Number(entry.amount) })),
    forecasts: forecasts.map((entry) => ({ company: entry.company, date: entry.date, type: entry.type, description: entry.description, currency: entry.currency, amount: entry.amount / 100 })),
  });
}

async function saveFinancialReconciliation(status) {
  if (!hasPermission("finance.edit")) {
    announce("Seu cargo não permite alterar conciliações.");
    return;
  }
  const company = document.querySelector("#reconciliation-company").value;
  const wallet = financialWallets.find((entry) => entry.id === document.querySelector("#reconciliation-wallet").value
    && entry.company === company);
  const start = document.querySelector("#reconciliation-from").value;
  const end = document.querySelector("#reconciliation-to").value;
  const existing = financialReconciliations.find((entry) => entry.walletId === (wallet && wallet.id)
    && entry.periodStart === start && entry.periodEnd === end);
  if (!wallet || !window.AceguaFinancialWorkflows.validDate(start)
    || !window.AceguaFinancialWorkflows.validDate(end) || start > end) {
    announce("Selecione uma carteira e um período válido para conciliar.");
    return;
  }
  const matchedMovementIds = Array.from(document.querySelectorAll("[data-reconciliation-match]:checked"))
    .map((checkbox) => checkbox.dataset.reconciliationMatch);
  const statementOpening = Number(document.querySelector("#reconciliation-opening").value);
  const statementClosing = Number(document.querySelector("#reconciliation-closing").value);
  const adjustmentAmount = Number(document.querySelector("#reconciliation-adjustment-amount").value || 0);
  const adjustmentReason = document.querySelector("#reconciliation-adjustment-reason").value.trim();
  if (![statementOpening, statementClosing, adjustmentAmount].every(Number.isFinite)) {
    announce("Informe saldos numéricos válidos.");
    return;
  }
  const calculated = window.AceguaFinancialWorkflows.reconcile(wallet, {
    periodStart: start, periodEnd: end, statementOpening, statementClosing, matchedMovementIds,
  }, { transactions: financialTransactions, transfers: financialTransfers });
  if (status === "reconciled" && calculated.pendingCount) {
    announce("Marque todas as movimentações como conciliadas antes de concluir.");
    return;
  }
  if (status === "reconciled" && (calculated.openingDifference !== 0 || calculated.closingDifference !== 0)
    && (Math.round(adjustmentAmount * 100) !== calculated.closingDifference
      || adjustmentReason.length < 10)) {
    announce("A diferença final deve ser informada como ajuste documentado, com justificativa de pelo menos 10 caracteres. Nenhum lançamento será criado.");
    return;
  }
  const now = new Date().toISOString();
  const record = {
    id: existing?.id || `RECON-${createRequestUuid()}`,
    company, walletId: wallet.id, periodStart: start, periodEnd: end, currency: wallet.currency,
    statementOpening, statementClosing,
    calculatedOpening: calculated.calculatedOpening / 100,
    calculatedClosing: calculated.calculatedClosing / 100,
    adjustmentAmount, adjustmentReason, matchedMovementIds, status,
    history: [...(existing?.history || []), {
      action: existing ? "updated" : "created",
      status,
      at: now,
      by: currentActorName(),
      adjustmentAmount,
      adjustmentReason,
    }],
    createdByName: existing?.createdByName || currentActorName(),
    createdAt: existing?.createdAt || now,
    updatedByName: currentActorName(), updatedAt: now,
  };
  try {
    if (isCloudEnvironment()) {
      const { data, error } = await supabaseClient.rpc("save_financial_reconciliation", { p_data: record });
      if (error) throw error;
      const mapped = collectionFromCloud(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, Array.isArray(data) ? data[0] : data);
      financialReconciliations = [...financialReconciliations.filter((entry) => entry.id !== mapped.id), mapped];
    } else {
      const next = [...financialReconciliations.filter((entry) => entry.id !== record.id), record];
      if (!await saveCollection(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, next, "a conciliação",
        { record, isUpdate: Boolean(existing) })) return;
      financialReconciliations = next;
    }
    reconciliationDraftKey = `${wallet.id}|${start}|${end}`;
    reconciliationDraftMatches = matchedMovementIds;
    renderFinancialReconciliation();
    announce(status === "reconciled" ? "Conciliação concluída e registrada no histórico." : "Conciliação salva.");
  } catch (error) {
    console.error("Não foi possível salvar a conciliação financeira.", error);
    announce(`Não foi possível salvar a conciliação: ${error.message || "erro desconhecido"}`);
  }
}

async function reopenFinancialReconciliation() {
  if (!hasPermission("finance.delete")) {
    announce("Seu cargo não permite reabrir conciliações.");
    return;
  }
  const record = financialReconciliations.find((entry) => entry.id === selectedFinancialReconciliationId);
  const reason = document.querySelector("#reconciliation-reopen-reason").value.trim();
  if (!record || reason.length < 10) {
    announce("Selecione uma conciliação concluída e informe uma justificativa de pelo menos 10 caracteres.");
    return;
  }
  try {
    let updated;
    if (isCloudEnvironment()) {
      const { data, error } = await supabaseClient.rpc("reopen_financial_reconciliation", {
        p_id: record.id, p_reason: reason,
      });
      if (error) throw error;
      updated = collectionFromCloud(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, Array.isArray(data) ? data[0] : data);
    } else {
      updated = { ...record, status: "open", updatedAt: new Date().toISOString(), updatedByName: currentActorName(),
        history: [...(record.history || []), { action: "reopened", at: new Date().toISOString(), by: currentActorName(), reason }] };
      const next = financialReconciliations.map((entry) => entry.id === record.id ? updated : entry);
      if (!await saveCollection(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, next, "a conciliação reaberta",
        { record: updated, isUpdate: true })) return;
      financialReconciliations = next;
    }
    if (isCloudEnvironment()) financialReconciliations = financialReconciliations.map((entry) => entry.id === updated.id ? updated : entry);
    renderFinancialReconciliation();
    announce("Conciliação reaberta com justificativa e trilha de auditoria.");
  } catch (error) {
    console.error("Não foi possível reabrir a conciliação.", error);
    announce(`Não foi possível reabrir a conciliação: ${error.message || "erro desconhecido"}`);
  }
}

async function closeFinancialPeriod() {
  if (!hasPermission("finance.edit")) {
    announce("Seu cargo não permite fechar competências financeiras.");
    return;
  }
  const company = document.querySelector("#period-close-company").value;
  const month = document.querySelector("#period-close-month").value;
  const firstDay = `${month}-01`;
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
    .toISOString().slice(0, 10);
  const existing = financialPeriodClosures.find((entry) => entry.company === company && entry.periodStart === firstDay);
  if (existing?.status === "closed") {
    announce("Esta competência já está fechada.");
    return;
  }
  const snapshot = financialPeriodSnapshot(company, month);
  const record = {
    id: existing?.id || `CLOSE-${createRequestUuid()}`,
    company, periodStart: firstDay, periodEnd: lastDay, status: "closed", snapshot,
    history: existing?.history || [], createdByName: existing?.createdByName || currentActorName(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedByName: currentActorName(), updatedAt: new Date().toISOString(),
  };
  try {
    if (isCloudEnvironment()) {
      const { data, error } = await supabaseClient.rpc("close_financial_period", {
        p_id: record.id, p_company: company, p_period_start: firstDay,
        p_period_end: lastDay, p_snapshot: snapshot,
      });
      if (error) throw error;
      const mapped = collectionFromCloud(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, Array.isArray(data) ? data[0] : data);
      financialPeriodClosures = [...financialPeriodClosures.filter((entry) => entry.id !== mapped.id), mapped];
    } else {
      record.history = [...record.history, { action: "closed", at: record.updatedAt, by: currentActorName(), snapshot }];
      const next = [...financialPeriodClosures.filter((entry) => entry.id !== record.id), record];
      if (!await saveCollection(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, next, "o fechamento mensal",
        { record, isUpdate: Boolean(existing) })) return;
      financialPeriodClosures = next;
    }
    renderFinancialPeriodClosures();
    announce("Competência fechada com snapshot auditável. Alterações retroativas estão bloqueadas.");
  } catch (error) {
    console.error("Não foi possível fechar a competência financeira.", error);
    announce(`Não foi possível fechar a competência: ${error.message || "erro desconhecido"}`);
  }
}

async function reopenFinancialPeriod(id) {
  if (!hasPermission("finance.delete")) {
    announce("Seu cargo não permite reabrir competências.");
    return;
  }
  const record = financialPeriodClosures.find((entry) => entry.id === id);
  const reason = document.querySelector("#period-reopen-reason").value.trim();
  if (!record || reason.length < 10) {
    announce("Informe uma justificativa de pelo menos 10 caracteres antes de reabrir.");
    return;
  }
  try {
    let updated;
    if (isCloudEnvironment()) {
      const { data, error } = await supabaseClient.rpc("reopen_financial_period", {
        p_id: record.id, p_reason: reason,
      });
      if (error) throw error;
      updated = collectionFromCloud(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, Array.isArray(data) ? data[0] : data);
    } else {
      updated = { ...record, status: "reopened", updatedByName: currentActorName(),
        updatedAt: new Date().toISOString(),
        history: [...(record.history || []), { action: "reopened", at: new Date().toISOString(), by: currentActorName(), reason }] };
      const next = financialPeriodClosures.map((entry) => entry.id === record.id ? updated : entry);
      if (!await saveCollection(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, next, "a reabertura do fechamento",
        { record: updated, isUpdate: true })) return;
      financialPeriodClosures = next;
    }
    if (isCloudEnvironment()) financialPeriodClosures = financialPeriodClosures.map((entry) => entry.id === updated.id ? updated : entry);
    renderFinancialPeriodClosures();
    announce("Competência reaberta com justificativa e auditoria.");
  } catch (error) {
    console.error("Não foi possível reabrir a competência.", error);
    announce(`Não foi possível reabrir a competência: ${error.message || "erro desconhecido"}`);
  }
}

function exportFinancialReport() {
  const section = document.querySelector("#financial-reports-section");
  const rows = JSON.parse(section.dataset.exportRows || "{}");
  const csvRows = [["tipo", "empresa", "categoria", "moeda", "data", "receitas", "despesas", "resultado", "valor", "origem", "destino"]];
  (rows.summaries || []).forEach((entry) => {
    csvRows.push(["resumo", companyLabel(entry.company), "Saldo inicial", entry.currency, "", "", "", "", entry.openingBalance / 100, "", ""]);
    csvRows.push(["resumo", companyLabel(entry.company), "Caixa do período", entry.currency, "",
      entry.income / 100, entry.expense / 100, entry.cashResult / 100, entry.closingBalance / 100, "", ""]);
    csvRows.push(["resumo", companyLabel(entry.company), "Competência do período", entry.currency, "",
      entry.income / 100, (entry.expense + entry.generatedPayables) / 100, entry.realResult / 100,
      "", "", ""]);
    csvRows.push(["resumo", companyLabel(entry.company), "Saldo hoje", entry.currency, "",
      "", entry.committed / 100, entry.freeBalance / 100, entry.balanceToday / 100, "livre de verdade", ""]);
  });
  (rows.totals || []).forEach((entry) => csvRows.push(["resultado", companyLabel(entry.company), "", entry.currency, "",
    entry.income, entry.expense, entry.result, "", "", ""]));
  (rows.categories || []).forEach((entry) => csvRows.push(["categoria", companyLabel(entry.company), entry.category,
    entry.currency, "", "", "", "", entry.amount, "", ""]));
  (rows.transfers || []).forEach((entry) => csvRows.push(["transferência/estorno", companyLabel(entry.company), "",
    "", entry.date, "", "", "", "", `${entry.sourceAmount} ${entry.sourceCurrency}`,
    `${entry.destinationAmount} ${entry.destinationCurrency}`]));
  (rows.movements || []).forEach((entry) => csvRows.push(["movimentação", companyLabel(entry.company), entry.description,
    entry.currency, entry.date, "", "", "", entry.amount, entry.wallet, entry.type]));
  (rows.fees || []).forEach((entry) => csvRows.push(["tarifa", companyLabel(entry.company), entry.description,
    entry.currency, entry.date, "", "", "", entry.amount, "", ""]));
  (rows.forecasts || []).forEach((entry) => csvRows.push(["previsão", companyLabel(entry.company), entry.description,
    entry.currency, entry.date, "", "", "", entry.amount, "", entry.type]));
  const csv = csvRows.map((row) => row.map((value) =>
    `"${String(value === null || value === undefined ? "" : value).replace(/"/g, '""')}"`,
  ).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `relatorio-financeiro-${todayDateValue()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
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
  const canSelectWallet = canConfirmFinancialEntries();
  form.elements.walletId.required = hasReceipt && canSelectWallet;
  form.elements.walletId.disabled = !hasReceipt || !canSelectWallet;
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
  populateCompanyWalletSelect(form.elements.walletId, order.company);
  document.querySelector("#financial-closure-wallet-field").hidden = !canConfirmFinancialEntries();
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

function payableCompanyScope() {
  return isDemoEnvironment() ? demoCompanyScope() : Array.from(currentCompanies);
}

function newPayableRecordId(prefix, records) {
  return isCloudEnvironment() ? `${prefix}${createRequestUuid()}` : nextRecordId(records, prefix);
}

async function callPayableRpc(name, args) {
  const { data, error } = await supabaseClient.rpc(name, args);
  if (error) throw error;
  return data;
}

function activePayablePayments(accountId) {
  const reversed = new Set(financialTransactions.filter((entry) => entry.payableReversalOf)
    .map((entry) => entry.payableReversalOf));
  return demoPayablePayments.filter((payment) => payment.payableId === accountId && !reversed.has(payment.id));
}

async function reloadPayables(generation) {
  if (isDemoEnvironment()) {
    if (generation !== demoGeneration) return false;
    const provider = currentDataProvider();
    const scope = demoCompanyScope();
    const [accounts, payments, transactions, recurrences] = await Promise.all([
      runDemoProviderOperation(() => provider.readCollection("accountsPayable", [], { company: scope })),
      runDemoProviderOperation(() => provider.readCollection("payablePayments", [], { company: scope })),
      runDemoProviderOperation(() => provider.readCollection(FINANCE_STORAGE_KEY, [], { company: scope })),
      runDemoProviderOperation(() => provider.readCollection("payableRecurrences", [], { company: scope })),
    ]);
    if (generation !== demoGeneration) return false;
    demoAccountsPayable = accounts;
    demoPayablePayments = payments;
    demoPayableRecurrences = recurrences;
    financialTransactions = transactions.map(normalizeFinanceTransaction);
  } else if (isCloudEnvironment()) {
    await loadCloudData(currentAuthUser);
    return true;
  } else {
    const [accounts, payments, transactions, recurrences] = await Promise.all([
      loadCollection(PAYABLES_STORAGE_KEY, []),
      loadCollection(PAYABLE_PAYMENTS_STORAGE_KEY, []),
      loadCollection(FINANCE_STORAGE_KEY, []),
      loadCollection(PAYABLE_RECURRENCES_STORAGE_KEY, []),
    ]);
    demoAccountsPayable = accounts;
    demoPayablePayments = payments;
    demoPayableRecurrences = recurrences;
    financialTransactions = transactions.map(normalizeFinanceTransaction);
  }
  renderFinance();
  return true;
}

async function persistLocalWorkflowCollections(collections) {
  if (!isCloudEnvironment()) ensureNoClosedFinancialPeriodChanges(collections);
  const save = () => currentDataProvider().saveCollectionsAtomically(
    collections,
    isDemoEnvironment() ? { companyScope: demoCompanyScope() } : undefined,
  );
  return await (isDemoEnvironment() ? runDemoProviderOperation(save) : save());
}

function getLegacyStorage() {
  if (!legacyStorage) {
    if (!window.AceguaLegacyStorage) throw new Error("O armazenamento local financeiro não foi carregado.");
    legacyStorage = window.AceguaLegacyStorage.create({
      storage: window.localStorage, locks: navigator.locks, keys: LEGACY_STORAGE_KEYS,
      journalKey: "acegua-legacy-transaction-v1",
    });
  }
  return legacyStorage;
}

async function saveLegacyCollectionsAtomically(collections) {
  if (!legacySnapshot) throw new Error("Os dados locais ainda não foram carregados.");
  if (Object.prototype.hasOwnProperty.call(collections, STOCK_MOVEMENTS_STORAGE_KEY)) {
    throw new Error("O histórico de estoque só pode ser alterado pela operação de estoque.");
  }
  const pending = { ...collections };
  if (Object.prototype.hasOwnProperty.call(collections, STORAGE_KEY)) {
    const previousOrders = window.AceguaLegacyStock.parseList(legacySnapshot.get(STORAGE_KEY), "Ordens")
      .map(normalizeServiceOrder);
    const currentOrders = collections[STORAGE_KEY].map(normalizeServiceOrder);
    const movements = window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
    const catalog = window.AceguaLegacyStock.parseList(legacySnapshot.get(CATALOG_STORAGE_KEY), "Catálogo").map(normalizeCatalogItem);
    window.AceguaLegacyStock.validateCatalog(movements, catalog);
    window.AceguaStockRules.protectOrderHistory(previousOrders, currentOrders, movements);
    const updatedMovements = window.AceguaStockRules.applyOrderChanges({
      previousItems: window.AceguaStockRules.flattenOrderItems(previousOrders),
      currentItems: window.AceguaStockRules.flattenOrderItems(currentOrders),
      catalog, movements,
      createMovement: (movement) => ({
        ...movement, id: createRequestUuid(), actorName: "Usuário local", createdAt: new Date().toISOString(),
      }),
    });
    if (updatedMovements.length !== movements.length) {
      window.AceguaLegacyStock.validateCatalog(updatedMovements, catalog);
      pending[STOCK_MOVEMENTS_STORAGE_KEY] = updatedMovements;
    }
  }
  if (Object.prototype.hasOwnProperty.call(collections, CATALOG_STORAGE_KEY)) {
    const movements = pending[STOCK_MOVEMENTS_STORAGE_KEY]
      || window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
    window.AceguaLegacyStock.validateCatalog(movements, collections[CATALOG_STORAGE_KEY]);
  }
  ensureNoClosedFinancialPeriodChanges(pending);
  const written = await getLegacyStorage().write(pending, new Map(legacySnapshot));
  written.forEach((value, key) => legacySnapshot.set(key, value));
}

async function recordLegacyStockMovement(input) {
  if (!legacySnapshot) throw new Error("Os dados locais ainda não foram carregados.");
  const movements = window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
  const catalog = window.AceguaLegacyStock.parseList(legacySnapshot.get(CATALOG_STORAGE_KEY), "Catálogo");
  const result = window.AceguaLegacyStock.prepare(input, movements, catalog);
  if (!result.unchanged) {
    const written = await getLegacyStorage().write({ [STOCK_MOVEMENTS_STORAGE_KEY]: result.movements }, new Map(legacySnapshot));
    written.forEach((value, key) => legacySnapshot.set(key, value));
  }
  return result.movement;
}

function listLegacyStockBalances() {
  if (!legacySnapshot) throw new Error("Os dados locais ainda não foram carregados.");
  const movements = window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
  const catalog = window.AceguaLegacyStock.parseList(legacySnapshot.get(CATALOG_STORAGE_KEY), "Catálogo");
  return window.AceguaLegacyStock.listBalances(movements, catalog);
}

function clearStockWorkspace() {
  stockEpoch += 1;
  stockLoadSequence += 1;
  stockAlertSequence += 1;
  catalogRefreshRequired = false;
  homeStockCounts = null;
  stockBalances = [];
  stockMovements = [];
  stockAttempt = null;
  stockBusy = false;
  purchaseListSequence += 1;
  purchaseListItems = [];
  purchaseListSnapshot = null;
  purchaseListBusy = false;
  purchaseReceiveId = null;
  purchaseReceiveAttempt = null;
  resetPurchaseEdit();
  activeStockTab = "items";
  document.querySelectorAll("[data-stock-tab]").forEach((button) => {
    const selected = button.dataset.stockTab === activeStockTab;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelector("#purchase-receive-form").reset();
  document.querySelector("#purchase-receive-form").hidden = true;
  document.querySelector("#purchase-receive-fields").disabled = false;
  document.querySelector('#purchase-receive-form button[type="submit"]').disabled = false;
  document.querySelector("#purchase-receive-message").textContent = "";
  document.querySelector("#purchase-list-form").reset();
  document.querySelector("#purchase-list-form").hidden = true;
  document.querySelector('#purchase-list-form button[type="submit"]').disabled = false;
  document.querySelector("#purchase-list-message").textContent = "";
  document.querySelector("#purchase-list-items").textContent = "";
  document.querySelector("#purchase-list-summary").textContent = "";
  document.querySelector("#purchase-status-filter").value = "pending";
  const form = document.querySelector("#stock-movement-form");
  form.reset();
  document.querySelector("#stock-movement-fields").disabled = false;
  form.querySelector('button[type="submit"]').disabled = false;
  form.querySelector('button[type="submit"]').textContent = "Registrar movimentação";
  document.querySelector("#stock-discard-attempt").hidden = true;
  document.querySelector("#stock-attempt-message").textContent = "";
  document.querySelector("#stock-message").textContent = "";
  document.querySelector("#stock-balances").textContent = "";
  document.querySelector("#stock-history").textContent = "";
  document.querySelector("#stock-balance-summary").textContent = "";
  document.querySelector("#stock-history-summary").textContent = "";
  document.querySelector("#stock-company-filter").innerHTML = '<option value="">Todas autorizadas</option>';
}

function stockScope() {
  return isDemoEnvironment() ? demoCompanyScope() : accessibleCompanies();
}

async function loadPurchaseList() {
  if (!hasPermission("stock.view")) return;
  const epoch = stockEpoch;
  const sequence = ++purchaseListSequence;
  const scope = stockScope();
  const message = document.querySelector("#purchase-list-message");
  message.textContent = "Carregando lista de compras...";
  try {
    let items;
    let snapshot = null;
    if (isCloudEnvironment()) {
      items = [];
      for (let offset = 0; ; offset += 500) {
        const result = await supabaseClient.from("purchase_list_items").select("*").is("removed_at", null)
          .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499);
        if (result.error) throw result.error;
        items.push(...result.data.map((item) => ({
          id: item.id, company: item.company, name: item.name, quantity: Number(item.quantity),
          unit: item.unit, notes: item.notes, status: item.status, createdAt: item.created_at,
          itemKind: item.item_kind, receivedQuantity: Number(item.received_quantity), catalogItemId: item.catalog_item_id,
          revision: Number(item.revision),
        })));
        if (result.data.length < 500) break;
      }
    } else if (isDemoEnvironment()) {
      items = await runDemoProviderOperation(() => currentDataProvider().listPurchaseItems({
        actorId: currentProfileUserId(), companyScope: scope,
      }));
    } else {
      snapshot = await getLegacyStorage().read();
      items = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, snapshot);
    }
    if (epoch !== stockEpoch || sequence !== purchaseListSequence || !hasPermission("stock.view")) return;
    purchaseListSnapshot = snapshot;
    purchaseListItems = items.filter((item) => scope.includes(item.company) && !item.removedAt)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const form = document.querySelector("#purchase-list-form");
    form.hidden = !hasPermission("stock.move");
    const companySelect = form.elements.company;
    const previousCompany = companySelect.value;
    companySelect.innerHTML = '<option value="">Selecione a empresa</option>' + scope.map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`).join("");
    companySelect.value = scope.includes(previousCompany) ? previousCompany : "";
    renderPurchaseCatalogOptions();
    message.textContent = document.querySelector("#purchase-edit-cancel") ? ""
      : "A interface está desatualizada. Recarregue a aplicação para editar ou excluir itens.";
    renderPurchaseList();
  } catch (error) {
    if (epoch !== stockEpoch || sequence !== purchaseListSequence) return;
    console.error("Não foi possível carregar a lista de compras.", error);
    purchaseListItems = [];
    purchaseListSnapshot = null;
    document.querySelector("#purchase-list-form").hidden = true;
    renderPurchaseList();
    message.textContent = `Não foi possível carregar a lista de compras: ${error.message || "erro desconhecido"}. No Cloud, confira a migration da lista de compras.`;
  }
}

function renderPurchaseList() {
  const company = document.querySelector("#stock-company-filter").value;
  const search = document.querySelector("#stock-search").value.trim().toLocaleLowerCase("pt-BR");
  const status = document.querySelector("#purchase-status-filter").value;
  const items = purchaseListItems.filter((item) => (!company || item.company === company)
    && (!status || item.status === status) && item.name.toLocaleLowerCase("pt-BR").includes(search));
  document.querySelector("#purchase-list-items").innerHTML = items.map((item) =>
    `<tr><td><strong>${escapeHtml(item.name)}</strong><br><small>${escapeHtml(item.itemKind || "Tipo não definido")}${item.notes ? ` · ${escapeHtml(item.notes)}` : ""}</small></td><td>${escapeHtml(companyLabels[item.company])}</td><td>${escapeHtml(stockQuantity(item.receivedQuantity || 0))} / ${escapeHtml(stockQuantity(item.quantity))} ${escapeHtml(item.unit)}</td><td>${item.status === "pending" ? "Pendente" : "Comprado"}</td><td>${hasPermission("stock.move") ? `${item.status === "pending" || !item.receivedQuantity ? `<button class="button button-secondary" type="button" data-purchase-status-id="${escapeHtml(item.id)}" ${purchaseListBusy ? "disabled" : ""}>${item.status === "pending" ? "Receber" : "Reabrir compra antiga"}</button> ` : ""}${document.querySelector("#purchase-edit-cancel") ? `<button class="button button-secondary" type="button" data-purchase-edit-id="${escapeHtml(item.id)}" ${purchaseListBusy ? "disabled" : ""}>Editar</button> <button class="button button-secondary" type="button" data-purchase-remove-id="${escapeHtml(item.id)}" ${purchaseListBusy ? "disabled" : ""}>Excluir</button>` : ""}` : "—"}</td></tr>`).join("");
  document.querySelector("#purchase-list-summary").textContent = items.length
    ? `${items.length} item(ns) encontrado(s).` : "Nenhum item nesta lista.";
}

function renderPurchaseCatalogOptions() {
  const form = document.querySelector("#purchase-list-form");
  const select = form.elements.catalogItemId;
  const selected = select.value;
  const options = catalogItems.filter((item) => item.company === form.elements.company.value
    && item.isActive && item.tracksStock && ["produto", "material", "ferramenta"].includes(item.kind)
    && hasCompanyAccess(item.company));
  select.innerHTML = '<option value="">Vincular depois</option>' + options.map((item) =>
    `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${escapeHtml(item.kind)} · ${escapeHtml(item.unit)}</option>`).join("");
  select.value = options.some((item) => item.id === selected) ? selected : "";
  syncPurchaseCatalogFields();
}

function syncPurchaseCatalogFields() {
  const form = document.querySelector("#purchase-list-form");
  const selectedItem = catalogItems.find((item) => item.id === form.elements.catalogItemId.value
    && item.company === form.elements.company.value && item.isActive && item.tracksStock);
  if (selectedItem && !purchaseEditId) {
    form.elements.namedItem("name").value = selectedItem.name;
    form.elements.itemKind.value = selectedItem.kind;
    form.elements.unit.value = selectedItem.unit;
  }
  const editing = purchaseEditId && purchaseListItems.find((item) => item.id === purchaseEditId);
  const lockFields = Boolean(selectedItem || editing && editing.catalogItemId);
  form.elements.namedItem("name").disabled = lockFields;
  form.elements.itemKind.disabled = Boolean(editing && editing.receivedQuantity) || lockFields;
  form.elements.unit.disabled = Boolean(editing && editing.receivedQuantity) || lockFields;
  form.elements.catalogItemId.disabled = Boolean(purchaseEditId);
}

function resetPurchaseEdit() {
  purchaseEditId = null;
  purchaseEditRevision = null;
  const form = document.querySelector("#purchase-list-form");
  form.elements.company.disabled = false;
  form.elements.quantity.min = "0.001";
  form.querySelector('button[type="submit"]').textContent = "Adicionar à lista";
  const cancel = document.querySelector("#purchase-edit-cancel");
  const description = document.querySelector("#purchase-edit-description");
  if (cancel) cancel.hidden = true;
  if (description) description.hidden = true;
  syncPurchaseCatalogFields();
}

document.querySelector("#purchase-list-form").elements.company.addEventListener("change", renderPurchaseCatalogOptions);
document.querySelector("#purchase-list-form").elements.catalogItemId.addEventListener("change", syncPurchaseCatalogFields);

const purchaseEditCancel = document.querySelector("#purchase-edit-cancel");
if (purchaseEditCancel) purchaseEditCancel.addEventListener("click", () => {
  if (purchaseListBusy) return;
  document.querySelector("#purchase-list-form").reset();
  resetPurchaseEdit();
});

async function saveLegacyPurchaseItems(items) {
  if (!purchaseListSnapshot) throw new Error("Atualize a lista antes de salvar.");
  const before = purchaseListSnapshot.get(PURCHASE_LIST_STORAGE_KEY);
  const written = await getLegacyStorage().write({ [PURCHASE_LIST_STORAGE_KEY]: items }, purchaseListSnapshot);
  if (legacySnapshot && legacySnapshot.get(PURCHASE_LIST_STORAGE_KEY) === before) {
    legacySnapshot.set(PURCHASE_LIST_STORAGE_KEY, written.get(PURCHASE_LIST_STORAGE_KEY));
  }
}

document.querySelector("#purchase-list-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (purchaseListBusy || !hasPermission("stock.view") || !hasPermission("stock.move")) return;
  const form = event.currentTarget;
  if (purchaseReceiveAttempt) { announce("Conclua ou descarte a tentativa de recebimento antes de continuar."); return; }
  const company = form.elements.company.value;
  const catalogItemId = form.elements.catalogItemId.value || null;
  const linkedCatalogItem = catalogItemId ? catalogItems.find((item) => item.id === catalogItemId
    && item.company === company && item.isActive && item.tracksStock) : null;
  const name = linkedCatalogItem ? linkedCatalogItem.name : form.elements.namedItem("name").value.trim();
  const unit = linkedCatalogItem ? linkedCatalogItem.unit : form.elements.unit.value.trim();
  const notes = form.elements.notes.value.trim();
  const quantity = Number(form.elements.quantity.value);
  if (!stockScope().includes(company) || !name || name.length > 200 || !unit || unit.length > 30
    || notes.length > 500 || !isValidItemQuantity(quantity)) {
    announce("Confira empresa, item, quantidade e unidade.");
    return;
  }
  const epoch = stockEpoch;
  const itemKind = linkedCatalogItem ? linkedCatalogItem.kind : form.elements.itemKind.value;
  if (!["produto", "material", "ferramenta"].includes(itemKind)) { announce("Selecione o tipo do item."); return; }
  if (catalogItemId && !linkedCatalogItem) { announce("Selecione um item ativo do estoque desta empresa."); return; }
  const editing = purchaseEditId && purchaseListItems.find((entry) => entry.id === purchaseEditId);
  if (purchaseEditId && !editing) { announce("Item indisponível. Atualize a lista."); return; }
  if (editing && Math.round(quantity * 1000) < Math.round((editing.receivedQuantity || 0) * 1000)) {
    announce("A quantidade não pode ser menor que a já recebida."); return;
  }
  const item = { id: editing ? editing.id : isDemoEnvironment() ? `demo-purchase-${createRequestUuid()}` : createRequestUuid(),
    company, name, quantity, unit, notes, itemKind, catalogItemId: editing ? editing.catalogItemId || null : catalogItemId,
    receivedQuantity: 0, status: "pending", createdAt: new Date().toISOString() };
  purchaseListBusy = true;
  form.querySelector('button[type="submit"]').disabled = true;
  renderPurchaseList();
  try {
    if (editing && isCloudEnvironment()) {
      const result = await supabaseClient.rpc("edit_purchase_list_item", { p_id: editing.id, p_revision: purchaseEditRevision,
        p_company: company, p_name: name, p_kind: itemKind, p_quantity: quantity, p_unit: unit, p_notes: notes });
      if (result.error) throw result.error;
    } else if (editing && isDemoEnvironment()) {
      if (typeof currentDataProvider().editPurchaseItem !== "function") throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
      await runDemoProviderOperation(() => currentDataProvider().editPurchaseItem(
        { ...item, revision: purchaseEditRevision, actorId: currentProfileUserId() }, { companyScope: stockScope() }));
    } else if (editing) {
      const all = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot);
      const existing = all.find((entry) => entry.id === editing.id && entry.company === editing.company && !entry.removedAt);
      if (!existing || (existing.revision || 0) !== purchaseEditRevision) throw new Error("A compra foi alterada. Atualize a lista.");
      const received = existing.receivedQuantity || 0;
      if (Math.round(quantity * 1000) < Math.round(received * 1000)
        || received && (company !== existing.company || itemKind !== existing.itemKind || unit !== existing.unit)) {
        throw new Error("Confira a quantidade recebida, empresa, tipo e unidade.");
      }
      await saveLegacyPurchaseItems(all.map((entry) => entry.id === existing.id ? {
        ...entry, company, name, quantity, unit, notes, itemKind, revision: (entry.revision || 0) + 1,
        status: received ? quantity === received ? "purchased" : "pending" : entry.status,
      } : entry));
    } else if (isCloudEnvironment()) {
      const result = catalogItemId
        ? await supabaseClient.rpc("add_purchase_list_item_from_catalog", {
          p_id: item.id, p_company: company, p_catalog_item_id: catalogItemId, p_quantity: quantity, p_notes: notes,
        })
        : await supabaseClient.from("purchase_list_items").insert({
          id: item.id, company, name, quantity, unit, notes, item_kind: itemKind,
        });
      if (result.error) throw result.error;
    } else if (isDemoEnvironment()) {
      if (typeof currentDataProvider().receivePurchaseItem !== "function"
        || typeof currentDataProvider().editPurchaseItem !== "function"
        || typeof currentDataProvider().removePurchaseItem !== "function") {
        throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
      }
      await runDemoProviderOperation(() => currentDataProvider().addPurchaseItem(
        { ...item, actorId: currentProfileUserId() }, { companyScope: stockScope() }));
    } else {
      const all = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot);
      await saveLegacyPurchaseItems([...all, item]);
    }
    if (epoch !== stockEpoch) return;
    form.reset();
    resetPurchaseEdit();
    form.elements.company.value = "";
    form.elements.itemKind.value = itemKind;
    renderPurchaseCatalogOptions();
    announce(editing ? "Item da lista atualizado; o estoque não foi alterado." : "Item adicionado à lista de compras.");
    await loadPurchaseList();
  } catch (error) {
    if (epoch !== stockEpoch) return;
    console.error("Não foi possível adicionar o item de compra.", error);
    document.querySelector("#purchase-list-message").textContent = `Não foi possível confirmar a inclusão: ${error.message || "erro desconhecido"}. Atualize a lista antes de tentar novamente.`;
  } finally {
    if (epoch === stockEpoch) {
      purchaseListBusy = false;
      form.querySelector('button[type="submit"]').disabled = false;
      renderPurchaseList();
    }
  }
});

document.querySelector("#purchase-list-items").addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-purchase-edit-id]");
  const removeButton = event.target.closest("[data-purchase-remove-id]");
  if ((!editButton && !removeButton) || purchaseListBusy || !hasPermission("stock.view") || !hasPermission("stock.move")) return;
  if (purchaseReceiveAttempt) { announce("Conclua ou descarte a tentativa de recebimento antes de continuar."); return; }
  const id = editButton ? editButton.dataset.purchaseEditId : removeButton.dataset.purchaseRemoveId;
  const item = purchaseListItems.find((entry) => entry.id === id && stockScope().includes(entry.company));
  if (!item) { announce("Item indisponível. Atualize a lista."); return; }
  if (editButton) {
    const form = document.querySelector("#purchase-list-form");
    resetPurchaseEdit();
    purchaseEditId = item.id;
    purchaseEditRevision = item.revision || 0;
    form.elements.company.value = item.company;
    form.elements.catalogItemId.value = item.catalogItemId || "";
    form.elements.namedItem("name").value = item.name;
    form.elements.itemKind.value = item.itemKind || "material";
    form.elements.quantity.value = stockQuantityForInput(item.quantity);
    form.elements.unit.value = item.unit;
    form.elements.notes.value = item.notes || "";
    const received = item.receivedQuantity || 0;
    form.elements.company.disabled = Boolean(received || item.catalogItemId);
    form.elements.quantity.min = stockQuantityForInput(received || 0.001);
    renderPurchaseCatalogOptions();
    form.elements.catalogItemId.value = item.catalogItemId || "";
    syncPurchaseCatalogFields();
    form.querySelector('button[type="submit"]').textContent = "Salvar alterações";
    document.querySelector("#purchase-edit-cancel").hidden = false;
    const description = document.querySelector("#purchase-edit-description");
    description.textContent = received ? "A quantidade não pode ser menor que a já recebida; empresa, tipo e unidade não podem ser alterados." : "Editando item da lista de compras.";
    description.hidden = false;
    purchaseReceiveId = null;
    document.querySelector("#purchase-receive-form").hidden = true;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    form.elements.namedItem("name").focus();
    return;
  }
  if (!window.confirm("Excluir este item da lista? As entradas já registradas no estoque serão mantidas.")) return;
  const epoch = stockEpoch;
  purchaseListBusy = true;
  renderPurchaseList();
  try {
    if (isCloudEnvironment()) {
      const result = await supabaseClient.rpc("remove_purchase_list_item", { p_id: item.id, p_revision: item.revision || 0 });
      if (result.error) throw result.error;
    } else if (isDemoEnvironment()) {
      if (typeof currentDataProvider().removePurchaseItem !== "function") throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
      await runDemoProviderOperation(() => currentDataProvider().removePurchaseItem(
        { id: item.id, revision: item.revision || 0, actorId: currentProfileUserId() }, { companyScope: stockScope() }));
    } else {
      const all = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot);
      const existing = all.find((entry) => entry.id === item.id && entry.company === item.company && !entry.removedAt);
      if (!existing || (existing.revision || 0) !== (item.revision || 0)) throw new Error("A compra foi alterada. Atualize a lista.");
      await saveLegacyPurchaseItems(all.map((entry) => entry.id === existing.id
        ? { ...entry, removedAt: new Date().toISOString(), revision: (entry.revision || 0) + 1 } : entry));
    }
    if (epoch !== stockEpoch) return;
    if (purchaseEditId === item.id) {
      document.querySelector("#purchase-list-form").reset();
      resetPurchaseEdit();
    }
    if (purchaseReceiveId === item.id) {
      purchaseReceiveId = null;
      document.querySelector("#purchase-receive-form").hidden = true;
    }
    announce("Item excluído da lista; o estoque não foi alterado.");
    await loadPurchaseList();
  } catch (error) {
    if (epoch !== stockEpoch) return;
    console.error("Não foi possível excluir o item de compra.", error);
    document.querySelector("#purchase-list-message").textContent = `Não foi possível excluir: ${error.message || "erro desconhecido"}. Atualize a lista antes de tentar novamente.`;
  } finally {
    if (epoch === stockEpoch) { purchaseListBusy = false; renderPurchaseList(); }
  }
});

document.querySelector("#purchase-list-items").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-purchase-status-id]");
  if (!button || purchaseListBusy || !hasPermission("stock.view") || !hasPermission("stock.move")) return;
  const item = purchaseListItems.find((entry) => entry.id === button.dataset.purchaseStatusId);
  if (!item || !stockScope().includes(item.company)) return;
  if (item.status === "pending") {
    if (purchaseReceiveAttempt) { announce("Conclua ou descarte a tentativa de recebimento antes de continuar."); return; }
    purchaseReceiveId = item.id;
    const form = document.querySelector("#purchase-receive-form");
    form.reset();
    form.hidden = false;
    form.elements.quantity.value = stockQuantityForInput(item.quantity - (item.receivedQuantity || 0));
    form.elements.quantity.max = stockQuantityForInput(item.quantity - (item.receivedQuantity || 0));
    renderPurchaseReceiveOptions();
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const status = "pending";
  const epoch = stockEpoch;
  purchaseListBusy = true;
  document.querySelector('#purchase-list-form button[type="submit"]').disabled = true;
  renderPurchaseList();
  try {
    if (isCloudEnvironment()) {
      const result = await supabaseClient.rpc("reopen_legacy_purchase_item", { p_purchase_id: item.id });
      if (result.error) throw result.error;
    } else if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().setPurchaseItemStatus(
        { id: item.id, status, expectedStatus: item.status, actorId: currentProfileUserId() },
        { companyScope: stockScope() }));
    } else {
      const all = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot);
      const existing = all.find((entry) => entry.id === item.id && entry.company === item.company);
      if (!existing || existing.removedAt || existing.status !== item.status || existing.receivedQuantity) throw new Error("A situação mudou. Atualize a lista.");
      await saveLegacyPurchaseItems(all.map((entry) => entry.id === item.id ? { ...entry, status, revision: (entry.revision || 0) + 1 } : entry));
    }
    if (epoch !== stockEpoch) return;
    announce(status === "purchased" ? "Item marcado como comprado; o estoque não foi alterado." : "Item reaberto na lista.");
    await loadPurchaseList();
  } catch (error) {
    if (epoch !== stockEpoch) return;
    console.error("Não foi possível alterar a situação do item.", error);
    document.querySelector("#purchase-list-message").textContent = `Não foi possível alterar a situação: ${error.message || "erro desconhecido"}. Atualize a lista antes de tentar novamente.`;
  } finally {
    if (epoch === stockEpoch) {
      purchaseListBusy = false;
      document.querySelector('#purchase-list-form button[type="submit"]').disabled = false;
      renderPurchaseList();
    }
  }
});
document.querySelector("#purchase-status-filter").addEventListener("change", renderPurchaseList);

function stockQuantityForInput(quantity) {
  return String(Math.round(quantity * 1000) / 1000);
}

function isValidUnitCost(value) {
  return Number.isFinite(value) && value >= 0 && value <= 9999999999.99
    && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
}

function renderPurchaseReceiveOptions() {
  const purchase = purchaseListItems.find((item) => item.id === purchaseReceiveId);
  if (!purchase) return;
  const form = document.querySelector("#purchase-receive-form");
  document.querySelector("#purchase-receive-description").textContent =
    `${purchase.name} · ${companyLabels[purchase.company]} · pendente: ${stockQuantity(purchase.quantity - (purchase.receivedQuantity || 0))} ${purchase.unit}`;
  const options = stockBalances.filter((item) => item.company === purchase.company && item.isActive
    && item.unit === purchase.unit && (!purchase.itemKind || item.itemKind === purchase.itemKind)
    && (!purchase.catalogItemId || item.catalogItemId === purchase.catalogItemId));
  const selected = form.elements.catalogItemId.value;
  form.elements.catalogItemId.innerHTML = '<option value="">Selecione o item cadastrado</option>' + options.map((item) =>
    `<option value="${escapeHtml(item.catalogItemId)}">${escapeHtml(item.name)} · ${escapeHtml(item.itemKind)} · ${escapeHtml(item.unit)}</option>`).join("");
  const exactMatches = options.filter((item) => item.name.trim().toLocaleLowerCase("pt-BR")
    === purchase.name.trim().toLocaleLowerCase("pt-BR"));
  const suggestedId = purchase.catalogItemId
    || (exactMatches.length === 1 ? exactMatches[0].catalogItemId : "");
  form.elements.catalogItemId.value = options.some((item) => item.catalogItemId === selected) ? selected
    : options.some((item) => item.catalogItemId === suggestedId) ? suggestedId : "";
  form.elements.catalogItemId.disabled = Boolean(purchase.catalogItemId);
  document.querySelector("#purchase-receive-message").textContent = options.length
    ? "" : purchase.catalogItemId
      ? "O item vinculado não está ativo ou não controla estoque."
      : "Não há item correspondente no catálogo; cadastre-o para receber esta compra.";
  document.querySelector("#purchase-create-catalog").hidden = !hasPermission("catalog.create") || Boolean(purchase.catalogItemId);
}

document.querySelector("#purchase-create-catalog").addEventListener("click", () => {
  const purchase = purchaseListItems.find((item) => item.id === purchaseReceiveId);
  if (!purchase || !hasPermission("catalog.create") || purchaseReceiveAttempt) return;
  openEntityModal(elements.catalogModal, elements.catalogForm, "item", null, "item");
  elements.catalogForm.elements.name.value = purchase.name.slice(0, 90);
  elements.catalogForm.elements.company.value = purchase.company;
  elements.catalogForm.elements.kind.value = purchase.itemKind || "material";
  elements.catalogForm.elements.unit.value = purchase.unit;
  elements.catalogForm.elements.tracksStock.value = "true";
  syncCatalogStockField(elements.catalogForm);
});

document.querySelector("#purchase-receive-cancel").addEventListener("click", () => {
  if (purchaseListBusy) return;
  if (purchaseReceiveAttempt && !window.confirm("A operação pode ter sido registrada. Confira o histórico antes de repetir. Descartar a tentativa?")) return;
  purchaseReceiveId = null;
  purchaseReceiveAttempt = null;
  document.querySelector("#purchase-receive-form").hidden = true;
  document.querySelector("#purchase-receive-fields").disabled = false;
  document.querySelector("#purchase-receive-message").textContent = "";
});

document.querySelector("#purchase-receive-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (purchaseListBusy || !hasPermission("stock.view") || !hasPermission("stock.move")) return;
  const form = event.currentTarget;
  const purchase = purchaseListItems.find((item) => item.id === purchaseReceiveId);
  if (!purchase || !stockScope().includes(purchase.company)) { announce("Compra indisponível."); return; }
  if (!purchaseReceiveAttempt) {
    const quantity = Number(form.elements.quantity.value);
    const catalogItemId = form.elements.catalogItemId.value;
    const unitCost = Number(form.elements.unitCost.value);
    if (!isValidItemQuantity(quantity) || Math.round(quantity * 1000) > Math.round((purchase.quantity - (purchase.receivedQuantity || 0)) * 1000)
      || !isValidUnitCost(unitCost)
      || !stockBalances.some((item) => item.catalogItemId === catalogItemId && item.company === purchase.company
        && item.isActive && item.unit === purchase.unit && (!purchase.itemKind || item.itemKind === purchase.itemKind)
        && (!purchase.catalogItemId || purchase.catalogItemId === item.catalogItemId))) {
      announce("Confira o item do estoque, a quantidade pendente e o valor unitário.");
      return;
    }
    purchaseReceiveAttempt = { requestId: isDemoEnvironment() ? `demo-stock-${createRequestUuid()}` : createRequestUuid(),
      purchaseId: purchase.id, catalogItemId, quantity, unitCost, actorId: currentProfileUserId() };
  }
  const attempt = purchaseReceiveAttempt;
  const epoch = stockEpoch;
  purchaseListBusy = true;
  if (hasPermission("catalog.view")) catalogRefreshRequired = true;
  document.querySelector("#purchase-receive-fields").disabled = true;
  form.querySelector('button[type="submit"]').disabled = true;
  renderPurchaseList();
  try {
    if (isCloudEnvironment()) {
      const result = await supabaseClient.rpc("receive_purchase_item", { p_request_id: attempt.requestId,
        p_purchase_id: attempt.purchaseId, p_catalog_item_id: attempt.catalogItemId, p_quantity: attempt.quantity,
        p_unit_cost: attempt.unitCost });
      if (result.error) throw result.error;
    } else if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().receivePurchaseItem(attempt, { companyScope: stockScope() }));
    } else {
      if (!purchaseListSnapshot) throw new Error("Atualize a lista antes de salvar.");
      const purchases = readLocalRecords(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot);
      const current = purchases.find((entry) => entry.id === attempt.purchaseId && entry.company === purchase.company);
      if (!current) throw new Error("Compra alterada. Atualize a lista.");
      const movements = readLocalRecords(STOCK_MOVEMENTS_STORAGE_KEY, purchaseListSnapshot);
      const existing = movements.find((entry) => entry.id === attempt.requestId);
      if (existing) {
        if (existing.purchaseItemId !== current.id || existing.catalogItemId !== attempt.catalogItemId
          || existing.company !== current.company || existing.kind !== "entrada" || existing.quantity !== attempt.quantity
          || existing.unitCost !== attempt.unitCost) {
          throw new Error("Identificador de recebimento já utilizado.");
        }
        if (legacySnapshot) {
          legacySnapshot.set(PURCHASE_LIST_STORAGE_KEY, purchaseListSnapshot.get(PURCHASE_LIST_STORAGE_KEY));
          legacySnapshot.set(STOCK_MOVEMENTS_STORAGE_KEY, purchaseListSnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY));
          legacySnapshot.set(CATALOG_STORAGE_KEY, purchaseListSnapshot.get(CATALOG_STORAGE_KEY));
        }
      } else {
        if (current.removedAt || current.status !== "pending" || current.catalogItemId && current.catalogItemId !== attempt.catalogItemId
          || Math.round(attempt.quantity * 1000) > Math.round((current.quantity - (current.receivedQuantity || 0)) * 1000)) throw new Error("Compra alterada. Atualize a lista.");
        const catalog = readLocalRecords(CATALOG_STORAGE_KEY, purchaseListSnapshot);
        const target = catalog.find((entry) => entry.id === attempt.catalogItemId && entry.company === current.company);
        if (!target || target.unit !== current.unit || current.itemKind && target.kind !== current.itemKind) throw new Error("Item incompatível com a compra.");
        const prepared = window.AceguaLegacyStock.prepare({ id: attempt.requestId, catalogItemId: target.id,
          company: current.company, kind: "entrada", quantity: attempt.quantity, reason: `Recebimento de compra ${current.id}` }, movements, catalog);
        prepared.movement.purchaseItemId = current.id;
        prepared.movement.unitCost = attempt.unitCost;
        target.costPrice = attempt.unitCost;
        const received = (Math.round((current.receivedQuantity || 0) * 1000) + Math.round(attempt.quantity * 1000)) / 1000;
        const updated = purchases.map((entry) => entry.id === current.id ? { ...entry, receivedQuantity: received,
          status: received === current.quantity ? "purchased" : "pending", itemKind: target.kind, catalogItemId: target.id,
          revision: (entry.revision || 0) + 1 } : entry);
        const written = await getLegacyStorage().write({ [PURCHASE_LIST_STORAGE_KEY]: updated,
          [STOCK_MOVEMENTS_STORAGE_KEY]: prepared.movements, [CATALOG_STORAGE_KEY]: catalog }, purchaseListSnapshot);
        written.forEach((value, key) => {
          if (legacySnapshot && legacySnapshot.get(key) === purchaseListSnapshot.get(key)) legacySnapshot.set(key, value);
        });
      }
    }
    if (epoch !== stockEpoch) return;
    purchaseReceiveAttempt = null;
    purchaseReceiveId = null;
    form.hidden = true;
    document.querySelector("#purchase-receive-fields").disabled = false;
    document.querySelector("#purchase-receive-message").textContent = "";
    announce("Recebimento registrado no estoque.");
    if (hasPermission("catalog.view")) {
      try {
        let updatedCatalog;
        if (isCloudEnvironment()) {
          const result = await supabaseClient.rpc("list_catalog_items");
          if (result.error) throw result.error;
          updatedCatalog = result.data.map((record) => collectionFromCloud(CATALOG_STORAGE_KEY, record));
        } else if (isDemoEnvironment()) {
          updatedCatalog = (await runDemoProviderOperation(() =>
            currentDataProvider().readCollection(CATALOG_STORAGE_KEY, [], { company: stockScope() }))).map(normalizeCatalogItem);
        } else {
          const snapshot = await getLegacyStorage().read();
          updatedCatalog = readLocalRecords(CATALOG_STORAGE_KEY, snapshot).map(normalizeCatalogItem);
        }
        if (epoch !== stockEpoch) return;
        catalogItems = updatedCatalog;
        catalogRefreshRequired = false;
        renderCatalog();
      } catch (error) {
        if (epoch !== stockEpoch) return;
        console.error("Recebimento registrado, mas não foi possível atualizar o catálogo.", error);
        catalogRefreshRequired = true;
        catalogItems = [];
        renderCatalog();
        announce("Recebimento registrado, mas não foi possível atualizar o catálogo. Recarregue a página antes de editá-lo.");
      }
    }
    await Promise.all([loadPurchaseList(), loadStockWorkspace()]);
  } catch (error) {
    if (epoch !== stockEpoch) return;
    console.error("Não foi possível confirmar o recebimento.", error);
    document.querySelector("#purchase-receive-message").textContent =
      `Não foi possível confirmar: ${error.message || "erro desconhecido"}. Tente novamente com os mesmos dados ou confira o histórico antes de descartar.${catalogRefreshRequired ? " Recarregue a página antes de editar o catálogo." : ""}`;
  } finally {
    if (epoch === stockEpoch) {
      purchaseListBusy = false;
      form.querySelector('button[type="submit"]').disabled = false;
      renderPurchaseList();
    }
  }
});

async function fetchStockBalances(scope) {
  if (isCloudEnvironment()) {
    const result = await supabaseClient.rpc("list_stock_balances");
    if (result.error) throw result.error;
    return result.data.map((item) => {
      if (!Object.prototype.hasOwnProperty.call(item, "minimum_stock")) {
        throw new Error("A migração de estoque mínimo precisa ser aplicada no Supabase.");
      }
      return {
        catalogItemId: item.catalog_item_id, company: item.company, name: item.name,
        unit: item.unit, isActive: item.is_active, quantity: Number(item.quantity), itemKind: item.item_kind,
        isDeleted: item.is_deleted === true,
        minimumStock: item.minimum_stock === null ? null : Number(item.minimum_stock),
      };
    });
  }
  if (isDemoEnvironment()) {
    const provider = currentDataProvider();
    return runDemoProviderOperation(() => provider.listStockBalances({
      actorId: currentProfileUserId(), companyScope: scope,
    }));
  }
  return currentDataProvider().listStockBalances();
}

async function loadStockAlerts() {
  if (!hasPermission("stock.view")) return;
  const epoch = stockEpoch;
  const sequence = ++stockAlertSequence;
  const scope = stockScope();
  try {
    const balances = await fetchStockBalances(scope);
    if (epoch !== stockEpoch || sequence !== stockAlertSequence || !hasPermission("stock.view")) return;
    const counts = { low: 0, near: 0 };
    balances.filter((item) => scope.includes(item.company) && item.isActive && !item.isDeleted)
      .forEach((item) => {
        const level = window.AceguaStockRules.stockLevel(item.quantity, item.minimumStock);
        if (level === "low" || level === "near") counts[level] += 1;
      });
    homeStockCounts = counts;
    renderHomePriorities();
  } catch (error) {
    if (epoch !== stockEpoch || sequence !== stockAlertSequence) return;
    console.error("Não foi possível carregar os alertas de estoque.", error);
    homeStockCounts = null;
  }
}

async function loadStockWorkspace() {
  if (!hasPermission("stock.view")) return;
  const epoch = stockEpoch;
  const sequence = ++stockLoadSequence;
  const scope = stockScope();
  const message = document.querySelector("#stock-message");
  message.textContent = "Carregando estoque...";
  try {
    const balances = await fetchStockBalances(scope);
    let movements;
    if (isCloudEnvironment()) {
      movements = [];
      for (let offset = 0; ; offset += 500) {
        const page = await supabaseClient.from("stock_movements").select("*")
          .order("created_at", { ascending: false }).order("id", { ascending: false })
          .range(offset, offset + 499);
        if (page.error) throw page.error;
        movements.push(...page.data.map((entry) => ({
          id: entry.id, catalogItemId: entry.catalog_item_id, company: entry.company,
          kind: entry.kind, quantity: Number(entry.quantity), balanceAfter: Number(entry.balance_after),
          reason: entry.reason, actorName: entry.actor_name, createdAt: entry.created_at,
          unitCost: entry.unit_cost === null || entry.unit_cost === undefined ? null : Number(entry.unit_cost),
          serviceOrderId: entry.service_order_id, serviceOrderItemId: entry.service_order_item_id,
        })));
        if (page.data.length < 500) break;
      }
    } else if (isDemoEnvironment()) {
      const provider = currentDataProvider();
      if (typeof provider.receivePurchaseItem !== "function" || typeof provider.editPurchaseItem !== "function"
        || typeof provider.removePurchaseItem !== "function") {
        throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
      }
      movements = await runDemoProviderOperation(() => provider.readCollection("stockMovements", [], { company: scope }));
    } else {
      movements = window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque");
    }
    if (epoch !== stockEpoch || sequence !== stockLoadSequence || !hasPermission("stock.view")) return;
    stockBalances = balances.filter((item) => scope.includes(item.company));
    stockMovements = movements.filter((item) => scope.includes(item.company))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const companyFilter = document.querySelector("#stock-company-filter");
    const selected = companyFilter.value;
    companyFilter.innerHTML = '<option value="">Todas autorizadas</option>' + scope.map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabels[company])}</option>`).join("");
    companyFilter.value = scope.includes(selected) ? selected : "";
    message.textContent = "";
    renderStockWorkspace();
    renderPurchaseReceiveOptions();
  } catch (error) {
    if (epoch !== stockEpoch || sequence !== stockLoadSequence) return;
    console.error("Não foi possível carregar o estoque.", error);
    stockBalances = [];
    stockMovements = [];
    renderStockWorkspace();
    message.textContent = `Não foi possível carregar o estoque: ${error.message || "erro desconhecido"}. No Cloud, confira se a migration de estoque foi aplicada.`;
  }
}

function stockQuantity(value) {
  return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function renderStockWorkspace() {
  const company = document.querySelector("#stock-company-filter").value;
  const search = document.querySelector("#stock-search").value.trim().toLocaleLowerCase("pt-BR");
  const stockTabMatches = (item) => activeStockTab === "tools" ? item.itemKind === "ferramenta"
    : activeStockTab === "products" ? item.itemKind === "produto" : item.itemKind !== "ferramenta";
  const items = stockBalances.filter((item) => !item.isDeleted && stockTabMatches(item) && (!company || item.company === company)
    && item.name.toLocaleLowerCase("pt-BR").includes(search));
  const itemById = new Map(stockBalances.map((item) => [item.catalogItemId, item]));
  const stockLevelOf = (item) => window.AceguaStockRules.stockLevel(item.quantity, item.minimumStock);
  const catalogById = new Map(catalogItems.map((entry) => [entry.id, entry]));
  const stockSummary = stockReorgSummary(items, stockLevelOf,
    (item) => catalogById.get(item.catalogItemId)?.costPrice);
  const canSeeStockValue = hasPermission("finance.view");
  document.querySelector("#stock-summary").innerHTML = `
    <article class="reorg-summary-card"><span>Itens em estoque</span><strong>${stockSummary.total}</strong><small>Na empresa e aba selecionadas</small></article>
    <article class="reorg-summary-card${stockSummary.low ? " is-urgent" : ""}"><span>No mínimo ou abaixo</span><strong>${stockSummary.low}</strong><small>${stockSummary.low ? "Precisam de reposição" : "Nenhum item crítico"}</small></article>
    <article class="reorg-summary-card"><span>Próximo do mínimo</span><strong>${stockSummary.near}</strong><small>Até 30% acima do mínimo</small></article>
    ${canSeeStockValue
      ? `<article class="reorg-summary-card is-positive"><span>Valor em estoque</span><strong>${escapeHtml(formatCurrency(stockSummary.totalValue))}</strong><small>Saldo × custo do catálogo</small></article>`
      : `<article class="reorg-summary-card"><span>Unidades em saldo</span><strong>${escapeHtml(stockQuantity(stockSummary.units))}</strong><small>Soma dos saldos exibidos</small></article>`}`;
  const stockRow = (item) => {
    const level = item.isActive ? stockLevelOf(item) : null;
    const alert = level === "low" ? '<span class="stock-level stock-level-low">No mínimo ou abaixo</span>'
      : level === "near" ? '<span class="stock-level stock-level-near">Próximo do mínimo</span>'
        : level === "ok" ? "Normal" : "—";
    const minimum = item.minimumStock === null || item.minimumStock === undefined
      ? "Não definido" : `${escapeHtml(stockQuantity(item.minimumStock))} ${escapeHtml(item.unit)}`;
    return `<tr><td data-label="Item"><div class="client-info"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(companyLabels[item.company])} · ${item.isActive ? "Ativo" : "Inativo"}</small></div></td><td class="order-value" data-label="Saldo">${escapeHtml(stockQuantity(item.quantity))} ${escapeHtml(item.unit)}</td><td data-label="Mínimo">Mínimo: ${minimum}</td><td data-label="Alerta">${alert}</td></tr>`;
  };
  document.querySelector("#stock-balances").innerHTML = groupStockForList(items, stockLevelOf)
    .map((group) => `
      <tr class="reorg-group-row"><td colspan="4">
        <div class="reorg-group-heading"><h3>${escapeHtml(group.label)}</h3>
        <span>${group.count} ${group.count === 1 ? "item" : "itens"}</span></div>
      </td></tr>` + group.items.map(stockRow).join("")).join("");
  document.querySelector("#stock-balance-summary").textContent = `${items.length} item(ns) encontrado(s).`;

  const panel = document.querySelector("#stock-movement-panel");
  panel.hidden = !hasPermission("stock.move");
  const select = document.querySelector('#stock-movement-form [name="item"]');
  if (!stockAttempt) {
    const selected = select.value;
    const options = stockBalances.filter((item) => !item.isDeleted && stockTabMatches(item) && item.isActive && (!company || item.company === company));
    select.innerHTML = '<option value="">Selecione um item</option>' + options.map((item) =>
      `<option value="${escapeHtml(item.catalogItemId)}">${escapeHtml(item.name)} · ${escapeHtml(companyLabels[item.company])} · ${escapeHtml(stockQuantity(item.quantity))} ${escapeHtml(item.unit)}</option>`).join("");
    select.value = options.some((item) => item.catalogItemId === selected) ? selected : "";
  }
  const kind = document.querySelector("#stock-kind-filter").value;
  const from = document.querySelector("#stock-from-filter").value;
  const to = document.querySelector("#stock-to-filter").value;
  const entries = stockMovements.filter((entry) => {
    const item = itemById.get(entry.catalogItemId);
    const date = new Date(entry.createdAt);
    const day = Number.isFinite(date.getTime()) ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` : "";
    return item && stockTabMatches(item) && (!company || entry.company === company) && (!kind || entry.kind === kind)
      && (!from || day >= from) && (!to || day <= to)
      && (!search || item && item.name.toLocaleLowerCase("pt-BR").includes(search));
  });
  document.querySelector("#stock-history").innerHTML = entries.map((entry) => {
    const item = itemById.get(entry.catalogItemId);
    const date = new Date(entry.createdAt);
    return `<tr><td>${escapeHtml(Number.isFinite(date.getTime()) ? date.toLocaleString("pt-BR") : "—")}</td><td>${escapeHtml(item ? item.name : entry.catalogItemId)} · ${escapeHtml(companyLabels[entry.company])}</td><td>${entry.kind === "entrada" ? "Entrada" : "Saída"}</td><td>${escapeHtml(stockQuantity(entry.quantity))} ${escapeHtml(item ? item.unit : entry.unit || "")}</td><td>${escapeHtml(stockQuantity(entry.balanceAfter))}</td><td>${entry.unitCost === null || entry.unitCost === undefined ? "—" : escapeHtml(formatCurrency(Number(entry.unitCost)))}</td><td>${escapeHtml(entry.reason)}${entry.serviceOrderId ? ` · OS ${escapeHtml(entry.serviceOrderId)}` : ""}</td><td>${escapeHtml(entry.actorName)}</td></tr>`;
  }).join("");
  document.querySelector("#stock-history-summary").textContent = `${entries.length} movimentação(ões) encontrada(s).`;
  renderPurchaseList();
}

document.querySelector("#stock-refresh").addEventListener("click", () => {
  loadStockWorkspace();
  loadPurchaseList();
});
document.querySelectorAll("[data-stock-tab]").forEach((button) => button.addEventListener("click", () => {
  activeStockTab = button.dataset.stockTab;
  document.querySelectorAll("[data-stock-tab]").forEach((tab) => {
    const selected = tab === button;
    tab.classList.toggle("is-selected", selected);
    tab.setAttribute("aria-pressed", String(selected));
  });
  renderStockWorkspace();
}));
["#stock-company-filter", "#stock-search", "#stock-kind-filter", "#stock-from-filter", "#stock-to-filter"]
  .forEach((selector) => document.querySelector(selector).addEventListener("input", renderStockWorkspace));
document.querySelector("#stock-discard-attempt").addEventListener("click", () => {
  if (stockBusy || !stockAttempt) return;
  if (!window.confirm("A operação pode ter sido registrada mesmo sem resposta. Confira o histórico antes de repetir. Descartar esta tentativa?")) return;
  stockAttempt = null;
  document.querySelector("#stock-movement-fields").disabled = false;
  document.querySelector("#stock-discard-attempt").hidden = true;
  document.querySelector("#stock-attempt-message").textContent = "";
  document.querySelector('#stock-movement-form button[type="submit"]').textContent = "Registrar movimentação";
  loadStockWorkspace();
});
document.querySelector("#stock-movement-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (stockBusy || !hasPermission("stock.view") || !hasPermission("stock.move")) return;
  const form = event.currentTarget;
  if (!stockAttempt) {
    const item = stockBalances.find((entry) => entry.catalogItemId === form.elements.namedItem("item").value && entry.isActive);
    const quantity = Number(form.elements.quantity.value);
    const reason = form.elements.reason.value.trim();
    if (!item || !stockScope().includes(item.company) || !isValidItemQuantity(quantity) || !reason || reason.length > 500) {
      announce("Confira item, quantidade e justificativa da movimentação.");
      return;
    }
    stockAttempt = {
      id: isDemoEnvironment() ? `demo-stock-${createRequestUuid()}` : createRequestUuid(),
      catalogItemId: item.catalogItemId, company: item.company, kind: form.elements.kind.value,
      quantity, reason, actorId: currentProfileUserId(),
    };
  }
  const attempt = stockAttempt;
  const epoch = stockEpoch;
  stockBusy = true;
  document.querySelector("#stock-movement-fields").disabled = true;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  document.querySelector("#stock-discard-attempt").hidden = true;
  document.querySelector("#stock-attempt-message").textContent = "Registrando movimentação...";
  try {
    if (isCloudEnvironment()) {
      const result = await supabaseClient.rpc("record_stock_movement", {
        p_request_id: attempt.id, p_catalog_item_id: attempt.catalogItemId, p_company: attempt.company,
        p_kind: attempt.kind, p_quantity: attempt.quantity, p_reason: attempt.reason,
      });
      if (result.error) throw result.error;
    } else if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().recordStockMovement(attempt, { companyScope: stockScope() }));
    } else {
      await currentDataProvider().recordStockMovement(attempt);
    }
    if (epoch !== stockEpoch) return;
    stockAttempt = null;
    form.reset();
    document.querySelector("#stock-movement-fields").disabled = false;
    document.querySelector("#stock-attempt-message").textContent = "";
    button.textContent = "Registrar movimentação";
    announce("Movimentação de estoque registrada.");
    await loadStockWorkspace();
  } catch (error) {
    if (epoch !== stockEpoch) return;
    console.error("Não foi possível confirmar a movimentação de estoque.", error);
    document.querySelector("#stock-attempt-message").textContent = `Não foi possível confirmar: ${error.message || "erro desconhecido"}. A operação pode ter sido registrada. Tente novamente com os mesmos dados ou confira o histórico antes de descartar.`;
    document.querySelector("#stock-discard-attempt").hidden = false;
    button.textContent = "Tentar novamente";
  } finally {
    if (epoch === stockEpoch) {
      stockBusy = false;
      button.disabled = false;
    }
  }
});

function postFinancialDeclarationLocally(declaration, nextTransactions, nextReceivables, walletId = null) {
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
        walletId,
        currency: "BRL",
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
  const canConfirm = canConfirmFinancialEntries() && hasCompanyAccess(order.company);
  if (canConfirm && Number(financialData.receivedAmount) > 0
    && !financialWallets.some((wallet) =>
      wallet.id === financialData.walletId
      && wallet.company === order.company
      && wallet.currency === "BRL"
      && wallet.status === "active")) {
    throw new Error("Selecione uma carteira BRL ativa da mesma empresa para registrar o recebimento.");
  }
  if (isCloudEnvironment()) {
    const { data, error } = await supabaseClient.rpc("submit_service_order_financial_declaration_with_wallet", {
      p_service_order_id: order.id,
      p_declared_status: financialData.status,
      p_received_amount: financialData.receivedAmount,
      p_received_date: financialData.receivedDate || null,
      p_payment_method: financialData.paymentMethod || "",
      p_due_date: financialData.dueDate || null,
      p_terms: financialData.terms || "",
      p_notes: financialData.notes || "",
      p_wallet_id: canConfirm && Number(financialData.receivedAmount) > 0 ? financialData.walletId : null,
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
  if (canConfirm) postFinancialDeclarationLocally(declaration, nextTransactions, nextReceivables, financialData.walletId || null);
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
    renderOrders();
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
  form.elements.walletId.required = hasReceipt;
  form.elements.walletId.disabled = !hasReceipt;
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
  populateCompanyWalletSelect(form.elements.walletId, declaration.company);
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
    || (receivedCents > 0 && !financialWallets.some((wallet) =>
      wallet.id === form.elements.walletId.value
      && wallet.company === declaration.company
      && wallet.currency === "BRL"
      && wallet.status === "active"))
  )) {
    announce("Confira os valores, a data, a forma de pagamento e uma carteira BRL ativa antes de aprovar.");
    return false;
  }

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("review_service_order_financial_declaration_with_wallet", {
        p_declaration_id: declaration.id,
        p_decision: decision,
        p_confirmed_received_amount: decision === "approved" ? receivedCents / 100 : null,
        p_confirmed_received_date: decision === "approved" && receivedCents > 0 ? form.elements.confirmedReceivedDate.value : null,
        p_confirmed_payment_method: decision === "approved" && receivedCents > 0 ? form.elements.confirmedPaymentMethod.value.trim() : "",
        p_confirmed_due_date: decision === "approved" && receivedCents < totalCents ? form.elements.confirmedDueDate.value : null,
        p_rejection_reason: decision === "rejected" ? rejectionReason : "",
        p_wallet_id: decision === "approved" && receivedCents > 0 ? form.elements.walletId.value : null,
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
      if (decision === "approved") {
        postFinancialDeclarationLocally(reviewed, nextTransactions, nextReceivables, form.elements.walletId.value);
      }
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
  populateCompanyWalletSelect(form.elements.walletId, receivable.company);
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
  const walletId = String(form.elements.walletId.value || "");
  const requestId = form.elements.requestId.value;
  if (!financialWallets.some((wallet) =>
    wallet.id === walletId
    && wallet.company === receivable.company
    && wallet.currency === "BRL"
    && wallet.status === "active")) {
    announce("Selecione uma carteira BRL ativa da mesma empresa.");
    return false;
  }

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("record_accounts_receivable_payment_with_wallet", {
        p_receivable_id: receivable.id,
        p_request_id: requestId,
        p_amount: amountCents / 100,
        p_payment_date: paymentDate,
        p_payment_method: paymentMethod,
        p_notes: notes,
        p_wallet_id: walletId,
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
          walletId,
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
          walletId,
          currency: "BRL",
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

function renderFinanceWalletOptions(selectedId = "") {
  const company = elements.financeCompanySelect.value;
  const availableWallets = financialWallets
    .filter((wallet) => wallet.company === company
      && (wallet.status === "active" || wallet.id === selectedId))
    .sort((left, right) => left.name.localeCompare(right.name));
  elements.financeWalletSelect.innerHTML = '<option value="">Selecione uma carteira</option>' + availableWallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}${wallet.status === "archived" ? " · arquivada" : ""}</option>`,
  ).join("");
  elements.financeWalletSelect.value = selectedId;
  const selectedWallet = availableWallets.find((wallet) => wallet.id === elements.financeWalletSelect.value);
  elements.financeTransactionCurrency.value = selectedWallet ? selectedWallet.currency : "";
}

function populateCompanyWalletSelect(select, company, selectedId = "", currency = "BRL") {
  const options = financialWallets
    .filter((wallet) => wallet.company === company && wallet.currency === currency && wallet.status === "active")
    .sort((left, right) => left.name.localeCompare(right.name));
  select.innerHTML = '<option value="">Selecione uma carteira</option>' + options.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`,
  ).join("");
  select.value = options.some((wallet) => wallet.id === selectedId) ? selectedId : "";
  return options;
}

function renderFinanceWallets() {
  const visibleWallets = financialWallets
    .filter((wallet) => hasCompanyAccess(wallet.company))
    .sort((left, right) => left.company.localeCompare(right.company) || left.name.localeCompare(right.name));
  elements.financeWalletList.innerHTML = visibleWallets.map((wallet) => {
    const balance = walletBalance(wallet);
    const isActive = wallet.status === "active";
    const actions = [
      `<button class="row-action-text" type="button" data-history-finance-wallet="${escapeHtml(wallet.id)}">Histórico</button>`,
      hasPermission("finance.edit") ? `<button class="row-action-text" type="button" data-edit-finance-wallet="${escapeHtml(wallet.id)}">Editar</button>` : "",
      hasPermission("finance.edit") ? `<button class="row-action-text" type="button" data-toggle-finance-wallet="${escapeHtml(wallet.id)}">${isActive ? "Arquivar" : "Reativar"}</button>` : "",
    ].filter(Boolean).join("");
    return `<article class="finance-wallet-card${isActive ? "" : " is-archived"}" style="--wallet-color:${escapeHtml(wallet.color || "#a40a10")}">
      <div class="finance-wallet-card-heading"><span class="finance-wallet-icon" aria-hidden="true">${escapeHtml(wallet.icon || (wallet.currency === "UYU" ? "$U" : "R$"))}</span>
        <div><h3>${escapeHtml(wallet.name)}</h3><span>${escapeHtml(companyLabel(wallet.company))}${wallet.kind ? ` · ${escapeHtml(wallet.kind)}` : ""}</span></div>
        <span class="finance-wallet-status">${isActive ? "Ativa" : "Arquivada"}</span>
      </div>
      ${wallet.description ? `<p class="finance-wallet-description">${escapeHtml(wallet.description)}</p>` : ""}
      <strong class="finance-wallet-balance">${escapeHtml(formatCurrency(balance, wallet.currency))}</strong>
      <div class="finance-wallet-meta"><span>${escapeHtml(wallet.currency)}</span><span>Saldo inicial ${escapeHtml(formatCurrency(wallet.openingBalance, wallet.currency))}</span></div>
      <div class="module-row-actions">${actions || '<span class="module-muted">Consulta</span>'}</div>
    </article>`;
  }).join("");
  const walletChartGroups = new Map();
  visibleWallets.forEach((wallet) => {
    const key = `${wallet.company}|${wallet.currency}`;
    if (!walletChartGroups.has(key)) {
      walletChartGroups.set(key, {
        title: companyLabel(wallet.company), currency: wallet.currency, segments: [],
        totalLabel: "Saldo positivo", hasNegative: false,
      });
    }
    const group = walletChartGroups.get(key);
    const balanceCents = Math.round(walletBalance(wallet) * 100);
    if (balanceCents > 0) group.segments.push({ label: wallet.name, valueCents: balanceCents });
    if (balanceCents < 0) group.hasNegative = true;
  });
  renderFinancePieCharts(
    document.querySelector("#finance-wallet-charts"),
    Array.from(walletChartGroups.values()).map((group) => ({
      ...group,
      subtitle: group.hasNegative
        ? "Saldos negativos não entram nesta divisão."
        : "Participação no saldo positivo desta moeda.",
    })),
    "Nenhum saldo positivo para distribuir. Consulte os saldos detalhados das carteiras abaixo.",
  );
  elements.financeWalletsEmpty.hidden = visibleWallets.length > 0;
  elements.newFinanceWallet.hidden = !hasPermission("finance.create");
  [COMPANY_CENOURA_TECH, COMPANY_ACEGUA_SECURITY].forEach((company) => {
    const totalElement = company === COMPANY_CENOURA_TECH
      ? elements.financeCenouraWalletTotal
      : elements.financeAceguaWalletTotal;
    totalElement.hidden = !hasCompanyAccess(company);
    if (!hasCompanyAccess(company)) return;
    const wallets = financialWallets.filter((wallet) => wallet.company === company);
    const exchangeRate = currentExchangeRate(company);
    let totalCents = 0;
    let unavailable = false;
    wallets.forEach((wallet) => {
      const balance = walletBalance(wallet);
      if (wallet.currency === "UYU" && balance !== 0 && !exchangeRate) {
        unavailable = true;
        return;
      }
      const converted = wallet.currency === "UYU" && balance === 0
        ? 0
        : amountInBRL(balance, wallet.currency, exchangeRate);
      if (converted === null) unavailable = true;
      else totalCents += Math.round(converted * 100);
    });
    const formattedTotal = unavailable
      ? "indisponível — configure a cotação"
      : formatCurrency(totalCents / 100, "BRL");
    totalElement.textContent = `${companyLabel(company)} · Total em BRL: ${formattedTotal}`;
    const summaryTotal = company === COMPANY_CENOURA_TECH
      ? elements.financeCenouraSummaryWalletTotal
      : elements.financeAceguaSummaryWalletTotal;
    summaryTotal.textContent = formattedTotal;
  });

  const visibleRates = financialExchangeRates
    .filter((entry) => hasCompanyAccess(entry.company))
    .sort((left, right) => right.effectiveAt.localeCompare(left.effectiveAt)
      || String(right.createdAt || "").localeCompare(String(left.createdAt || "")));
  const selectedCompany = elements.financeExchangeRateForm.elements.company.value;
  const rate = selectedCompany ? currentExchangeRate(selectedCompany) : null;
  elements.financeCurrentRate.textContent = !selectedCompany ? "Selecione uma empresa para consultar a cotação." : rate
    ? `1 BRL = ${Number(rate.rate).toFixed(6)} UYU · ${companyLabel(selectedCompany)}`
    : `Sem cotação vigente · ${companyLabel(selectedCompany)}`;
  elements.financeExchangeRateForm.elements.company.value = selectedCompany;
  if (!elements.financeExchangeRateForm.elements.rate.value && rate) {
    elements.financeExchangeRateForm.elements.rate.value = Number(rate.rate).toFixed(6);
  }
  elements.financeRateHistory.innerHTML = visibleRates.slice(0, 12).map((entry) =>
    `<div class="finance-rate-row"><span><strong>1 BRL = ${Number(entry.rate).toFixed(6)} UYU</strong><small>${escapeHtml(companyLabel(entry.company))} · vigência ${escapeHtml(formatDate(entry.effectiveAt))}</small></span><small>${escapeHtml(entry.createdByName || "Responsável não informado")}</small></div>`,
  ).join("");
}

function renderWalletHistory() {
  const section = document.querySelector("#finance-wallet-history");
  const wallet = financialWallets.find((entry) => entry.id === selectedWalletHistoryId);
  if (!wallet || !hasPermission("finance.view") || !hasCompanyAccess(wallet.company)) {
    selectedWalletHistoryId = "";
    section.hidden = true;
    return;
  }
  section.hidden = false;
  document.querySelector("#finance-wallet-history-title").textContent = `Histórico · ${wallet.name}`;
  document.querySelector("#finance-wallet-history-description").textContent =
    `${companyLabel(wallet.company)} · ${wallet.currency} · saldo atual ${formatCurrency(walletBalance(wallet), wallet.currency)}`;
  const from = document.querySelector("#wallet-history-from").value;
  const to = document.querySelector("#wallet-history-to").value;
  const kind = document.querySelector("#wallet-history-kind").value;
  const transactions = financialTransactions
    .filter((entry) => entry.walletId === wallet.id && entry.company === wallet.company)
    .map((entry) => ({
      date: entry.date,
      kind: entry.kind === "receita" ? "income" : "expense",
      description: entry.description,
      amount: Number(entry.amount),
      source: entry.financialTransferId ? "Tarifa de transferência"
        : entry.payableReversalOf ? "Estorno de pagamento"
          : entry.payablePaymentId ? "Pagamento de conta a pagar" : entry.category,
    }));
  const transfers = financialTransfers
    .filter((entry) => entry.company === wallet.company && ["completed", "reversed"].includes(entry.status)
      && (entry.sourceWalletId === wallet.id || entry.destinationWalletId === wallet.id))
    .map((entry) => {
      const outgoing = entry.sourceWalletId === wallet.id;
      const otherId = outgoing ? entry.destinationWalletId : entry.sourceWalletId;
      const other = financialWallets.find((item) => item.id === otherId);
      return {
        date: entry.transferDate,
        kind: "transfer",
        description: `${entry.transferType === "reversal" ? "Estorno" : "Transferência"} ${outgoing ? "para" : "de"} ${other ? other.name : "carteira"}`,
        amount: Number(outgoing ? entry.sourceAmount : entry.destinationAmount),
        outgoing,
        source: entry.id,
      };
    });
  const entries = [...transactions, ...transfers]
    .filter((entry) => (!from || entry.date >= from) && (!to || entry.date <= to)
      && (kind === "all" || entry.kind === kind))
    .sort((left, right) => right.date.localeCompare(left.date));
  document.querySelector("#wallet-history-list").innerHTML = entries.map((entry) => {
    const outgoing = entry.kind === "expense" || entry.outgoing;
    const label = entry.kind === "transfer" ? "Transferência interna" : outgoing ? "Saída" : "Entrada";
    return `<tr><td data-label="Data">${escapeHtml(formatDate(entry.date))}</td><td data-label="Tipo">${label}</td><td data-label="Descrição">${escapeHtml(entry.description)}</td><td data-label="Valor">${outgoing ? "−" : "+"}${escapeHtml(formatCurrency(entry.amount, wallet.currency))}</td><td data-label="Origem">${escapeHtml(entry.source || "—")}</td></tr>`;
  }).join("");
  document.querySelector("#wallet-history-table").hidden = entries.length === 0;
  document.querySelector("#wallet-history-empty").hidden = entries.length > 0;
}

function renderFinancialTransfers() {
  const canView = hasPermission("finance.view");
  elements.financialTransfersSection.hidden = !canView;
  elements.newFinancialTransfer.hidden = !hasPermission("finance.create");
  if (!canView) return;

  const companyFilter = elements.financialTransferCompanyFilter;
  Array.from(companyFilter.options).forEach((option) => {
    if (option.value !== "todas") option.hidden = !hasCompanyAccess(option.value);
  });
  if (companyFilter.value !== "todas" && !hasCompanyAccess(companyFilter.value)) {
    companyFilter.value = "todas";
  }
  const walletFilter = elements.financialTransferWalletFilter;
  const selectedWalletId = walletFilter.value;
  const visibleWallets = financialWallets
    .filter((wallet) => hasCompanyAccess(wallet.company))
    .sort((left, right) => left.name.localeCompare(right.name));
  walletFilter.innerHTML = '<option value="todas">Todas</option>' + visibleWallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`,
  ).join("");
  walletFilter.value = visibleWallets.some((wallet) => wallet.id === selectedWalletId)
    ? selectedWalletId
    : "todas";

  const from = elements.financialTransferFromFilter.value;
  const to = elements.financialTransferToFilter.value;
  const company = companyFilter.value;
  const walletId = walletFilter.value;
  const currency = elements.financialTransferCurrencyFilter.value;
  const visibleTransfers = financialTransfers
    .filter((transfer) => hasCompanyAccess(transfer.company)
      && (!from || transfer.transferDate >= from)
      && (!to || transfer.transferDate <= to)
      && (company === "todas" || transfer.company === company)
      && (walletId === "todas" || transfer.sourceWalletId === walletId || transfer.destinationWalletId === walletId)
      && (currency === "todas" || transfer.sourceCurrency === currency || transfer.destinationCurrency === currency))
    .sort((left, right) => String(right.transferredAt).localeCompare(String(left.transferredAt)));
  elements.financialTransfersList.innerHTML = visibleTransfers.map((transfer) => {
    const sourceWallet = financialWallets.find((wallet) => wallet.id === transfer.sourceWalletId);
    const destinationWallet = financialWallets.find((wallet) => wallet.id === transfer.destinationWalletId);
    const rateText = transfer.sourceCurrency === transfer.destinationCurrency
      ? "Sem conversão"
      : `1 BRL = ${Number(transfer.fxSnapshotRate).toFixed(6)} UYU`;
    const feeText = Number(transfer.feeAmount) > 0
      ? `Tarifa ${escapeHtml(formatCurrency(transfer.feeAmount, transfer.sourceCurrency))}`
      : "Sem tarifa";
    const statusText = transfer.transferType === "reversal"
      ? "Estorno"
      : transfer.status === "reversed" ? "Estornada" : "Concluída";
    const amountPrefix = transfer.transferType === "reversal" ? "Estorno · " : "";
    return `<tr>
      <td data-label="Data / responsável">${escapeHtml(formatDateTime(transfer.transferredAt))}<small>${escapeHtml(transfer.createdByName || "Responsável não informado")}</small></td>
      <td data-label="Empresa"><span class="finance-company-badge">${escapeHtml(companyLabel(transfer.company))}</span></td>
      <td data-label="Saiu da origem"><strong>${escapeHtml(amountPrefix + formatCurrency(transfer.sourceAmount, transfer.sourceCurrency))}</strong><small>${escapeHtml(sourceWallet ? sourceWallet.name : "Carteira")}${Number(transfer.feeAmount) > 0 ? ` · + tarifa ${escapeHtml(formatCurrency(transfer.feeAmount, transfer.sourceCurrency))}` : ""}</small></td>
      <td data-label="Entrou no destino"><strong>${escapeHtml(formatCurrency(transfer.destinationAmount, transfer.destinationCurrency))}</strong><small>${escapeHtml(destinationWallet ? destinationWallet.name : "Carteira")}</small></td>
      <td data-label="Câmbio / tarifa"><span>${escapeHtml(rateText)}</span><small>${feeText}</small></td>
      <td data-label="Situação"><span class="finance-transfer-status${transfer.status === "reversed" || transfer.transferType === "reversal" ? " is-reversed" : ""}">${statusText}</span></td>
      <td data-label="Ações"><button class="row-action-text" type="button" data-view-financial-transfer="${escapeHtml(transfer.id)}">Detalhes</button></td>
    </tr>`;
  }).join("");
  elements.financialTransfersEmpty.hidden = visibleTransfers.length > 0;
  elements.financialTransfersTable.hidden = visibleTransfers.length === 0;
}

function editablePayableOccurrences(recurrence, paidByPayable) {
  return demoAccountsPayable
    .filter((account) => account.recurrenceId === recurrence.id && account.company === recurrence.company
      && window.AceguaAccountsPayableRules.status(
        account, ((paidByPayable.get(account.id) || 0) / 100).toFixed(2), todayDateValue(),
      ) === "pending")
    .sort((left, right) => left.recurrenceIndex - right.recurrenceIndex);
}

function payablePaidCentsById() {
  const reversedPayments = new Set(financialTransactions
    .filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
  const paidByPayable = new Map();
  demoPayablePayments.forEach((payment) => {
    if (!reversedPayments.has(payment.id)) {
      paidByPayable.set(payment.payableId, (paidByPayable.get(payment.payableId) || 0)
        + Math.round(Number(payment.principal) * 100));
    }
  });
  return paidByPayable;
}

function renderDemoPayables() {
  const section = document.querySelector("#demo-payables-section");
  section.hidden = !hasPermission("finance.view");
  document.querySelector("#payables-highlight").hidden = !hasPermission("finance.view");
  if (section.hidden) {
    document.querySelector("#demo-recurrences-list").textContent = "";
    document.querySelector("#demo-recurrence-action-form").hidden = true;
    demoRecurrenceEditForm.hidden = true;
    return;
  }
  document.querySelector("#demo-payable-new").hidden = !hasPermission("finance.create");
  if (!hasPermission("finance.create")) {
    if (!document.querySelector("#demo-payable-form").elements.payableId.value) document.querySelector("#demo-payable-form").hidden = true;
    document.querySelector("#demo-payable-payment-form").hidden = true;
  }
  if (!hasPermission("finance.edit")) document.querySelector("#demo-payable-reversal-form").hidden = true;
  if (!hasPermission("finance.edit")) {
    document.querySelector("#demo-payable-cancellation-form").hidden = true;
    if (document.querySelector("#demo-payable-form").elements.payableId.value) document.querySelector("#demo-payable-form").hidden = true;
  }
  if (!hasPermission("finance.edit") && !hasPermission("finance.create")) document.querySelector("#demo-recurrence-action-form").hidden = true;
  if (!hasPermission("finance.edit")) demoRecurrenceEditForm.hidden = true;
  const filters = {
    from: document.querySelector("#payable-filter-from"),
    to: document.querySelector("#payable-filter-to"),
    company: document.querySelector("#payable-filter-company"),
    status: document.querySelector("#payable-filter-status"),
    supplier: document.querySelector("#payable-filter-supplier"),
    wallet: document.querySelector("#payable-filter-wallet"),
    currency: document.querySelector("#payable-filter-currency"),
  };
  const previous = Object.fromEntries(Object.entries(filters).map(([key, element]) => [key, element.value]));
  filters.company.innerHTML = '<option value="todas">Todas</option>' + ALL_COMPANIES
    .filter(hasCompanyAccess).map((company) =>
      `<option value="${escapeHtml(company)}">${escapeHtml(companyLabel(company))}</option>`).join("");
  filters.supplier.innerHTML = '<option value="todos">Todos</option>' + clients
    .filter((client) => !client.kind || client.kind === "fornecedor" || client.kind === "pj" || client.kind === "pf")
    .map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("");
  const wallets = financialWallets.filter((wallet) => hasCompanyAccess(wallet.company));
  filters.wallet.innerHTML = '<option value="todas">Todas</option>' + wallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`).join("");
  Object.entries(filters).forEach(([key, element]) => {
    if (element.tagName !== "SELECT" || Array.from(element.options).some((option) => option.value === previous[key])) {
      element.value = previous[key];
    }
  });
  const reversedPayments = new Set(financialTransactions.filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
  const paidByPayable = payablePaidCentsById();
  const projectionPayables = demoAccountsPayable.flatMap((account) => {
    if (!hasCompanyAccess(account.company)) return [];
    const paid = paidByPayable.get(account.id) || 0;
    const status = window.AceguaAccountsPayableRules.status(
      account, (paid / 100).toFixed(2), todayDateValue(),
    );
    if (!["pending", "partial", "overdue"].includes(status)) return [];
    return [{
      company: account.company,
      currency: account.currency,
      balance: ((Math.round(Number(account.amount) * 100) - paid) / 100).toFixed(2),
      status,
    }];
  });
  const payableOverviewGroups = new Map();
  projectionPayables.forEach((account) => {
    const key = `${account.company}|${account.currency}`;
    if (!payableOverviewGroups.has(key)) {
      payableOverviewGroups.set(key, {
        company: account.company,
        currency: account.currency,
        count: 0,
        balanceCents: 0,
        overdueCents: 0,
      });
    }
    const group = payableOverviewGroups.get(key);
    const balanceCents = Math.max(0, Math.round(Number(account.balance) * 100));
    group.count += 1;
    group.balanceCents += balanceCents;
    if (account.status === "overdue") group.overdueCents += balanceCents;
  });
  const payableOverviewSummary = document.querySelector("#finance-payables-highlight-summary");
  payableOverviewSummary.innerHTML = Array.from(payableOverviewGroups.values())
    .sort((left, right) => left.company.localeCompare(right.company) || left.currency.localeCompare(right.currency))
    .map((group) => `<article class="payable-overview-card">
      <div class="payable-overview-heading"><h3>${escapeHtml(companyLabel(group.company))} · ${escapeHtml(group.currency)}</h3><span>${group.count} ${group.count === 1 ? "conta aberta" : "contas abertas"}</span></div>
      <strong class="payable-overview-total">${escapeHtml(formatCurrency(group.balanceCents / 100, group.currency))}</strong>
      <div class="payable-overview-overdue"><span>Vencido</span><strong>${escapeHtml(formatCurrency(group.overdueCents / 100, group.currency))}</strong></div>
    </article>`).join("");
  document.querySelector("#finance-payables-highlight-empty").hidden = payableOverviewGroups.size > 0;
  const balanceProjection = window.AceguaAccountsPayableRules.projectBalances(
    financialWallets.filter((wallet) => hasCompanyAccess(wallet.company)).map((wallet) => ({
      company: wallet.company,
      currency: wallet.currency,
      balance: walletBalance(wallet).toFixed(2),
    })),
    projectionPayables,
  );
  const projectionSummary = document.querySelector("#payable-balance-projection-summary");
  projectionSummary.innerHTML = balanceProjection.map((entry) => {
    const remainingClass = Number(entry.projectedBalance) < 0 ? " is-negative" : " is-positive";
    return `<article class="payable-balance-projection-card">
      <h4>${escapeHtml(companyLabel(entry.company))} · ${escapeHtml(entry.currency)}</h4>
      <dl>
        <div><dt>Saldo atual nas carteiras</dt><dd>${escapeHtml(formatCurrency(Number(entry.walletBalance), entry.currency))}</dd></div>
        <div><dt>Destinado a contas abertas</dt><dd>${escapeHtml(formatCurrency(Number(entry.payableBalance), entry.currency))}</dd></div>
        <div class="payable-projection-remaining${remainingClass}"><dt>Sobra estimada</dt><dd>${escapeHtml(formatCurrency(Number(entry.projectedBalance), entry.currency))}</dd></div>
      </dl>
    </article>`;
  }).join("");
  document.querySelector("#payable-balance-projection-empty").hidden = balanceProjection.length > 0;
  const visible = demoAccountsPayable.filter((account) => {
    const paid = demoPayablePayments.filter((payment) => payment.payableId === account.id && !reversedPayments.has(payment.id))
      .reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0);
    const status = window.AceguaAccountsPayableRules.status(account, (paid / 100).toFixed(2), todayDateValue());
    return hasCompanyAccess(account.company)
      && (!filters.from.value || account.dueDate >= filters.from.value)
      && (!filters.to.value || account.dueDate <= filters.to.value)
      && (filters.company.value === "todas" || account.company === filters.company.value)
      && (filters.status.value === "todos" || status === filters.status.value)
      && (filters.supplier.value === "todos" || account.supplierId === filters.supplier.value)
      && (filters.currency.value === "todas" || account.currency === filters.currency.value)
      && (filters.wallet.value === "todas" || demoPayablePayments.some((payment) =>
        payment.payableId === account.id && payment.walletId === filters.wallet.value));
  });
  const labels = { pending: "Pendente", partial: "Parcial", paid: "Paga", overdue: "Vencida", cancelled: "Cancelada" };
  const payableChartGroups = new Map();
  visible.forEach((account) => {
    const paid = paidByPayable.get(account.id) || 0;
    const balanceCents = Math.max(0, Math.round(Number(account.amount) * 100) - paid);
    const status = window.AceguaAccountsPayableRules.status(
      account, (paid / 100).toFixed(2), todayDateValue(),
    );
    if (!balanceCents || !["pending", "partial", "overdue"].includes(status)) return;
    const key = `${account.company}|${account.currency}`;
    if (!payableChartGroups.has(key)) {
      payableChartGroups.set(key, {
        title: companyLabel(account.company),
        currency: account.currency,
        segments: [],
        totalLabel: "Saldo em aberto",
      });
    }
    const chart = payableChartGroups.get(key);
    const statusLabel = labels[status];
    const segment = chart.segments.find((entry) => entry.label === statusLabel);
    if (segment) segment.valueCents += balanceCents;
    else chart.segments.push({ label: statusLabel, valueCents: balanceCents });
  });
  renderFinancePieCharts(
    document.querySelector("#payable-status-charts"),
    Array.from(payableChartGroups.values()),
    "Nenhuma conta em aberto corresponde aos filtros atuais.",
  );
  const payableCard = (account) => {
    const paid = demoPayablePayments.filter((payment) => payment.payableId === account.id && !reversedPayments.has(payment.id))
      .reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0);
    const balance = (Math.round(Number(account.amount) * 100) - paid) / 100;
    const status = window.AceguaAccountsPayableRules.status(account, (paid / 100).toFixed(2), todayDateValue());
    const supplier = clients.find((client) => client.id === account.supplierId);
    const dueBadge = balance > 0 && !account.cancelled
      ? financeDueBadge(account.dueDate, todayDateValue()) : null;
    const statusTone = { pending: "is-pending", partial: "is-pending", paid: "is-approved", overdue: "is-rejected", cancelled: "" }[status] || "";
    const primaryAction = balance > 0 && !account.cancelled && hasPermission("finance.create")
      ? `<button type="button" class="button button-primary finance-account-primary" data-demo-payable-pay="${escapeHtml(account.id)}">Pagar</button>` : "";
    const secondaryActions = [
      !account.cancelled && (!isDemoEnvironment() || !demoPayablePayments.some((payment) => payment.payableId === account.id)) && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-demo-payable-edit="${escapeHtml(account.id)}">Editar</button>` : "",
      balance > 0 && !account.cancelled && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-demo-payable-cancel-account="${escapeHtml(account.id)}">Cancelar saldo</button>` : "",
      `<button type="button" class="row-action-text" data-demo-payable-history="${escapeHtml(account.id)}">Histórico</button>`,
    ].filter(Boolean).join("");
    return `<article class="finance-account-card">
      <div class="finance-account-main">
        <strong>${escapeHtml(account.description)}</strong>
        <small>${escapeHtml(account.category)}${supplier ? ` · ${escapeHtml(supplier.name)}` : ""}${account.recurrenceId ? ` · Recorrência #${account.recurrenceIndex + 1}` : ""} · vence ${escapeHtml(formatDate(account.dueDate))}</small>
        <span class="finance-company-badge">${escapeHtml(companyLabel(account.company))}</span>
      </div>
      <div class="finance-account-side">
        ${dueBadge ? `<span class="finance-hero-due-badge is-${dueBadge.tone}">${escapeHtml(dueBadge.label)}</span>` : ""}
        <strong class="finance-account-amount is-expense">${escapeHtml(formatCurrency(balance, account.currency))}${account.cancelled ? " (cancelado)" : ""}</strong>
        <small>Valor original ${escapeHtml(formatCurrency(Number(account.amount), account.currency))}</small>
        <span class="finance-review-status ${statusTone}">${labels[status]}</span>
      </div>
      <div class="finance-account-actions">${primaryAction}<div class="module-row-actions">${secondaryActions}</div></div>
    </article>`;
  };
  const payableGroups = groupFinanceAccountsByDue(visible.map((account) => {
    const paid = paidByPayable.get(account.id) || 0;
    const balanceCents = Math.max(0, Math.round(Number(account.amount) * 100) - paid);
    const status = window.AceguaAccountsPayableRules.status(
      account, (paid / 100).toFixed(2), todayDateValue(),
    );
    const converted = amountInBRL(
      balanceCents / 100, account.currency || "BRL", currentExchangeRate(account.company),
    );
    return {
      dueDate: account.dueDate,
      open: ["pending", "partial", "overdue"].includes(status) && balanceCents > 0,
      balanceCents: converted === null ? null : Math.round(converted * 100),
      account,
    };
  }), todayDateValue());
  document.querySelector("#demo-payable-list").innerHTML = payableGroups.map((group) => `
    <section class="finance-account-group" aria-label="${escapeHtml(group.label)}">
      <header class="finance-group-heading">
        <h3>${escapeHtml(group.label)}</h3>
        <span>${group.count} ${group.count === 1 ? "conta" : "contas"} · <strong>${escapeHtml(formatCurrency(group.totalCents / 100))}</strong></span>
      </header>
      <div class="finance-account-cards">${group.items.map((item) => payableCard(item.account)).join("")}</div>
    </section>`).join("");
  document.querySelector("#demo-payable-empty").hidden = visible.length > 0;
  const frequencies = { weekly: "Semanal", monthly: "Mensal", yearly: "Anual" };
  const statuses = { active: "Ativa", paused: "Pausada", cancelled: "Cancelada" };
  document.querySelector("#demo-recurrences-list").innerHTML = demoPayableRecurrences
    .filter((entry) => hasCompanyAccess(entry.company)).map((entry) => {
      const next = entry.nextIndex < 12000
        ? window.AceguaAccountsPayableRules.occurrenceDate(entry.startDate, entry.frequency, entry.nextIndex) : null;
      const nextLabel = entry.status !== "cancelled" && next && (!entry.endDate || next <= entry.endDate) ? formatDate(next) : "Nenhuma";
      const editableOccurrences = editablePayableOccurrences(entry, paidByPayable);
      const actions = [
        entry.status === "active" && hasPermission("finance.create") ? `<button type="button" class="row-action-text" data-recurrence-action="generate" data-recurrence-id="${escapeHtml(entry.id)}">Gerar ocorrências</button>` : "",
        entry.status === "active" && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-recurrence-action="paused" data-recurrence-id="${escapeHtml(entry.id)}">Pausar</button>` : "",
        entry.status === "paused" && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-recurrence-action="active" data-recurrence-id="${escapeHtml(entry.id)}">Retomar</button>` : "",
        entry.status !== "cancelled" && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-recurrence-action="cancelled" data-recurrence-id="${escapeHtml(entry.id)}">Cancelar recorrência</button>` : "",
        editableOccurrences.length && hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-recurrence-edit-scope="next" data-recurrence-id="${escapeHtml(entry.id)}">Editar próxima ocorrência</button><button type="button" class="row-action-text" data-recurrence-edit-scope="future" data-recurrence-id="${escapeHtml(entry.id)}">Editar ocorrências futuras</button>` : "",
      ].join("");
      const history = (entry.history || []).map((item) =>
        `<li>${escapeHtml(formatDateTime(item.at))} · ${escapeHtml(item.by)} · ${item.from
          ? `${escapeHtml(statuses[item.from])} → ${escapeHtml(statuses[item.to])}`
          : item.action === "occurrences_edited"
            ? `Editadas ${escapeHtml(item.count)} ocorrência(s) ${item.scope === "next" ? "seguinte(s)" : "futura(s)"}`
          : `Geradas ${escapeHtml(item.count)} ocorrência(s) até ${escapeHtml(formatDate(item.through))}`}${item.reason ? ` · ${escapeHtml(item.reason)}` : ""}</li>`,
      ).join("");
      return `<article><strong>${escapeHtml(entry.description)}</strong> · ${escapeHtml(companyLabel(entry.company))} · ${frequencies[entry.frequency]} · ${statuses[entry.status]} · próxima: ${escapeHtml(nextLabel)}<div class="module-row-actions">${actions}</div>${history ? `<ul>${history}</ul>` : ""}</article>`;
    }).join("") || '<p class="module-muted">Nenhuma recorrência cadastrada.</p>';
}

function renderCashFlow() {
  const section = document.querySelector("#cash-flow-section");
  section.hidden = !hasPermission("finance.view");
  if (section.hidden) {
    ["#cash-flow-totals", "#cash-flow-realized", "#cash-flow-forecast", "#cash-flow-transfers", "#cash-flow-notice", "#cash-flow-charts"]
      .forEach((selector) => { document.querySelector(selector).textContent = ""; });
    document.querySelector("#cash-flow-wallet").innerHTML = '<option value="todas">Todas</option>';
    return;
  }
  const companyFilter = document.querySelector("#cash-flow-company");
  Array.from(companyFilter.options).forEach((option) => {
    if (option.value !== "todas") option.hidden = !hasCompanyAccess(option.value)
      || (isDemoEnvironment() && demoViewCompany && option.value !== demoViewCompany);
  });
  if (companyFilter.selectedOptions[0].hidden) companyFilter.value = "todas";
  const company = companyFilter.value;
  const currency = document.querySelector("#cash-flow-currency").value;
  const from = document.querySelector("#cash-flow-from").value;
  const to = document.querySelector("#cash-flow-to").value;
  const allowed = (itemCompany) => hasCompanyAccess(itemCompany)
    && (!isDemoEnvironment() || !demoViewCompany || itemCompany === demoViewCompany)
    && (company === "todas" || company === itemCompany);
  const inPeriod = (date) => (!from && !to) || Boolean(date && (!from || date >= from) && (!to || date <= to));
  const inCurrency = (itemCurrency) => currency === "todas" || currency === itemCurrency;
  const walletFilter = document.querySelector("#cash-flow-wallet");
  const selectedWallet = walletFilter.value;
  const wallets = financialWallets.filter((entry) => allowed(entry.company));
  walletFilter.innerHTML = '<option value="todas">Todas</option>' + wallets.map((wallet) =>
    `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)} · ${escapeHtml(companyLabel(wallet.company))}</option>`,
  ).join("");
  walletFilter.value = wallets.some((wallet) => wallet.id === selectedWallet) ? selectedWallet : "todas";
  const walletId = walletFilter.value;
  const notice = document.querySelector("#cash-flow-notice");
  notice.textContent = from && to && from > to
    ? "Período inválido: a data inicial é posterior à final."
    : "Previsões não movimentam carteiras; contas vencidas aparecem no vencimento original. Saldos atuais por carteira estão acima.";
  if (walletId !== "todas") notice.textContent += " Previsões sem carteira definida não aparecem no filtro de carteira.";
  const validPeriod = !from || !to || from <= to;
  const transactions = validPeriod ? financialTransactions.filter((entry) => allowed(financeTransactionCompany(entry))
    && inPeriod(entry.date) && inCurrency(entry.currency || "BRL")
    && (walletId === "todas" || entry.walletId === walletId)) : [];
  const totals = new Map();
  const consolidated = new Map();
  transactions.forEach((entry) => {
    const entryCompany = financeTransactionCompany(entry);
    const entryCurrency = entry.currency || "BRL";
    const key = `${entryCompany}|${entryCurrency}`;
    if (!totals.has(key)) totals.set(key, { company: entryCompany, currency: entryCurrency, income: 0, expense: 0 });
    const total = totals.get(key);
    const kind = entry.payableReversalOf ? "expense" : entry.kind === "receita" ? "income" : "expense";
    const multiplier = entry.payableReversalOf ? -1 : 1;
    total[kind] += Math.round(Number(entry.amount) * 100) * multiplier;
    if (!consolidated.has(entryCompany)) consolidated.set(entryCompany, { income: 0, expense: 0, missing: false });
    const converted = amountInBRL(entry.amount, entryCurrency, entry.fxSnapshotRate ? { rate: entry.fxSnapshotRate } : null);
    const companyTotal = consolidated.get(entryCompany);
    if (converted === null) companyTotal.missing = true;
    else companyTotal[kind] += Math.round(converted * 100) * multiplier;
  });
  document.querySelector("#cash-flow-totals").innerHTML = Array.from(totals.values()).map((entry) =>
    `<p>${escapeHtml(companyLabel(entry.company))} · ${escapeHtml(entry.currency)} · Receitas ${escapeHtml(formatCurrency(entry.income / 100, entry.currency))} · Despesas ${escapeHtml(formatCurrency(entry.expense / 100, entry.currency))} · Resultado ${escapeHtml(formatCurrency((entry.income - entry.expense) / 100, entry.currency))}</p>`,
  ).join("") + Array.from(consolidated, ([itemCompany, entry]) =>
    `<p>${escapeHtml(companyLabel(itemCompany))} · Consolidado realizado em BRL (snapshots): ${entry.missing ? "indisponível — cotação histórica ausente" : escapeHtml(formatCurrency((entry.income - entry.expense) / 100, "BRL"))}</p>`,
  ).join("");
  const realized = transactions.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  document.querySelector("#cash-flow-realized").innerHTML = realized.map((entry) => {
    const wallet = financialWallets.find((item) => item.id === entry.walletId && item.company === financeTransactionCompany(entry));
    const label = entry.payableReversalOf ? "Estorno de despesa" : entry.financialTransferId || entry.payableFee
      ? "Tarifa" : entry.kind === "receita" ? "Receita" : "Despesa";
    return `<tr><td data-label="Data">${escapeHtml(formatDate(entry.date))}</td><td data-label="Empresa">${escapeHtml(companyLabel(financeTransactionCompany(entry)))}</td><td data-label="Tipo">${label}</td><td data-label="Descrição">${escapeHtml(entry.description)}</td><td data-label="Carteira">${escapeHtml(wallet ? wallet.name : "Sem carteira (registro antigo)")}</td><td data-label="Valor">${entry.kind === "receita" ? "+" : "−"}${escapeHtml(formatCurrency(Number(entry.amount), entry.currency || "BRL"))}</td></tr>`;
  }).join("");
  document.querySelector("#cash-flow-realized-empty").hidden = realized.length > 0;
  const forecasts = accountsReceivable.filter((entry) => allowed(entry.company) && Number(entry.balanceDue) > 0
    && inPeriod(entry.dueDate) && inCurrency("BRL")).map((entry) => ({
    date: entry.dueDate, company: entry.company, label: "A receber", description: `OS ${entry.serviceOrderReference}`,
    amount: Number(entry.balanceDue), currency: "BRL",
  }));
  demoAccountsPayable.filter((entry) => allowed(entry.company) && !entry.cancelled
    && inPeriod(entry.dueDate) && inCurrency(entry.currency)).forEach((entry) => {
    const paid = activePayablePayments(entry.id)
      .reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0);
    const remaining = Math.round(Number(entry.amount) * 100) - paid;
    if (remaining > 0) forecasts.push({
      date: entry.dueDate, company: entry.company, label: "A pagar", description: entry.description,
      amount: remaining / 100, currency: entry.currency,
    });
  });
  const visibleForecasts = validPeriod && walletId === "todas"
    ? forecasts.sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999"))) : [];
  const forecastChartGroups = new Map();
  visibleForecasts.forEach((entry) => {
    const key = `${entry.company}|${entry.currency}|${entry.label}`;
    if (!forecastChartGroups.has(key)) {
      forecastChartGroups.set(key, {
        title: companyLabel(entry.company), currency: entry.currency, subtitle: entry.label,
        totalLabel: `Total ${entry.label.toLocaleLowerCase("pt-BR")}`, segments: [],
      });
    }
    const segments = forecastChartGroups.get(key).segments;
    const segment = segments.find((item) => item.label === entry.description);
    const valueCents = Math.round(entry.amount * 100);
    if (segment) segment.valueCents += valueCents;
    else segments.push({ label: entry.description, valueCents });
  });
  renderFinancePieCharts(
    document.querySelector("#cash-flow-charts"),
    Array.from(forecastChartGroups.values()),
    "Não há valores previstos para os filtros selecionados.",
  );
  document.querySelector("#cash-flow-forecast").innerHTML = visibleForecasts.map((entry) =>
    `<tr><td data-label="Vencimento">${escapeHtml(entry.date ? formatDate(entry.date) : "Não informado")}</td><td data-label="Empresa">${escapeHtml(companyLabel(entry.company))}</td><td data-label="Tipo">${entry.label}</td><td data-label="Descrição">${escapeHtml(entry.description)}</td><td data-label="Valor">${escapeHtml(formatCurrency(entry.amount, entry.currency))}</td></tr>`,
  ).join("");
  document.querySelector("#cash-flow-forecast-empty").hidden = visibleForecasts.length > 0;
  const transfers = validPeriod ? financialTransfers.filter((entry) => allowed(entry.company)
    && ["completed", "reversed"].includes(entry.status) && inPeriod(entry.transferDate)
    && (walletId === "todas" || entry.sourceWalletId === walletId || entry.destinationWalletId === walletId)
    && (currency === "todas" || entry.sourceCurrency === currency || entry.destinationCurrency === currency)) : [];
  document.querySelector("#cash-flow-transfers").innerHTML = transfers.slice()
    .sort((a, b) => b.transferDate.localeCompare(a.transferDate)).map((entry) => {
      const source = financialWallets.find((wallet) => wallet.id === entry.sourceWalletId && wallet.company === entry.company);
      const destination = financialWallets.find((wallet) => wallet.id === entry.destinationWalletId && wallet.company === entry.company);
      return `<tr><td data-label="Data">${escapeHtml(formatDate(entry.transferDate))}</td><td data-label="Empresa">${escapeHtml(companyLabel(entry.company))}</td><td data-label="Origem">${escapeHtml(source ? source.name : "Carteira não encontrada")} · ${escapeHtml(formatCurrency(Number(entry.sourceAmount), entry.sourceCurrency))}</td><td data-label="Destino">${escapeHtml(destination ? destination.name : "Carteira não encontrada")} · ${escapeHtml(formatCurrency(Number(entry.destinationAmount), entry.destinationCurrency))}</td><td data-label="Tipo">${entry.transferType === "reversal" ? "Estorno" : "Transferência"}</td></tr>`;
    }).join("");
  document.querySelector("#cash-flow-transfers-empty").hidden = transfers.length > 0;
}

async function reloadDemoPayables(generation) {
  return reloadPayables(generation);
}

function populateTransferFormWallets() {
  const form = elements.financialTransferForm;
  const company = form.elements.company.value;
  const selectedSource = form.elements.sourceWalletId.value;
  const selectedDestination = form.elements.destinationWalletId.value;
  const populate = (select, selectedId) => {
    const wallets = financialWallets
      .filter((wallet) => wallet.company === company && wallet.status === "active")
      .sort((left, right) => left.name.localeCompare(right.name));
    select.innerHTML = '<option value="">Selecione uma carteira</option>' + wallets.map((wallet) =>
      `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`,
    ).join("");
    select.value = selectedId;
  };
  populate(form.elements.sourceWalletId, selectedSource);
  populate(form.elements.destinationWalletId, selectedDestination);
}

function updateFinancialTransferPreview() {
  const form = elements.financialTransferForm;
  if (!form) return;
  const company = form.elements.company.value;
  const sourceWallet = financialWallets.find((wallet) => wallet.id === form.elements.sourceWalletId.value);
  const destinationWallet = financialWallets.find((wallet) => wallet.id === form.elements.destinationWalletId.value);
  form.elements.sourceCurrency.value = sourceWallet ? sourceWallet.currency : "";
  form.elements.destinationCurrency.value = destinationWallet ? destinationWallet.currency : "";
  const isConversion = Boolean(sourceWallet && destinationWallet
    && sourceWallet.currency !== destinationWallet.currency);
  if (!isConversion) {
    form.elements.manualFxRate.checked = false;
    form.elements.fxOverrideReason.value = "";
  }
  elements.financialTransferFxFields.hidden = !isConversion;
  const manualFx = form.elements.manualFxRate.checked && isConversion;
  form.elements.manualFxRate.disabled = !hasPermission("finance.edit") || !isConversion;
  form.elements.fxRate.readOnly = !manualFx;
  elements.financialTransferFxReasonField.hidden = !manualFx;
  form.elements.fxOverrideReason.required = manualFx;
  const transferDate = String(form.elements.transferredAt.value || "").slice(0, 10) || todayDateValue();
  const configuredRate = currentExchangeRate(company, transferDate);
  const rate = manualFx
    ? Number(form.elements.fxRate.value)
    : configuredRate && Number(configuredRate.rate);
  if (isConversion && !manualFx) {
    form.elements.fxRate.value = configuredRate ? Number(configuredRate.rate).toFixed(6) : "";
  }
  elements.financialTransferFxRateHint.textContent = isConversion
    ? manualFx
      ? "A cotação manual será salva como snapshot e exige justificativa."
      : configuredRate
        ? `Cotação vigente em ${formatDate(configuredRate.effectiveAt)}; o snapshot ficará preservado.`
        : "Não há cotação configurada para a data selecionada."
    : "";
  const amount = Number(form.elements.sourceAmount.value);
  const feeAmount = Number(form.elements.feeAmount.value);
  const debitAmount = Number.isFinite(amount) && amount > 0
    ? amount + (Number.isFinite(feeAmount) && feeAmount > 0 ? feeAmount : 0)
    : 0;
  elements.financialTransferSourcePreview.textContent = sourceWallet && debitAmount > 0
    ? formatCurrency(debitAmount, sourceWallet.currency)
    : "—";
  if (!sourceWallet || !destinationWallet || sourceWallet.id === destinationWallet.id
    || !Number.isFinite(amount) || amount <= 0) {
    elements.financialTransferDestinationPreview.textContent = "—";
    return;
  }
  if (!isConversion) {
    elements.financialTransferDestinationPreview.textContent = formatCurrency(amount, destinationWallet.currency);
    return;
  }
  if (!Number.isFinite(rate) || rate <= 0 || rate > 99999999.999999) {
    elements.financialTransferDestinationPreview.textContent = "Cotação indisponível";
    return;
  }
  const amountCents = Math.round(amount * 100);
  const destinationCents = sourceWallet.currency === "BRL"
    ? Math.round(amountCents * rate)
    : Math.round(amountCents / rate);
  elements.financialTransferDestinationPreview.textContent = destinationCents > 0
    ? formatCurrency(destinationCents / 100, destinationWallet.currency)
    : "Valor recebido inválido";
}

function openFinancialTransferModal() {
  if (!hasPermission("finance.create")) {
    announce("Seu cargo não permite registrar transferências financeiras.");
    return;
  }
  const form = elements.financialTransferForm;
  form.reset();
  form.elements.requestId.value = isDemoEnvironment()
    ? currentDataProvider().generateId("request")
    : createRequestUuid();
  form.elements.company.value = "";
  form.elements.transferredAt.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  form.elements.feeAmount.value = "0.00";
  populateTransferFormWallets();
  updateFinancialTransferPreview();
  elements.financialTransferModal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.company.focus();
}

function closeFinancialTransferModal() {
  elements.financialTransferModal.hidden = true;
  elements.financialTransferForm.reset();
  transferRequestFingerprint = "";
  document.body.style.overflow = elements.financialTransferDetailModal.hidden ? "" : "hidden";
}

function transferFeeTransaction(transfer) {
  const feeRate = transfer.sourceCurrency === "UYU"
    ? transfer.fxSnapshotRate
      ? { rate: transfer.fxSnapshotRate, effectiveAt: transfer.fxSnapshotEffectiveAt }
      : currentExchangeRate(transfer.company, transfer.transferDate)
    : null;
  if (transfer.sourceCurrency === "UYU" && (!feeRate || !feeRate.effectiveAt)) {
    throw new Error("Não há cotação vigente para registrar a tarifa em UYU.");
  }
  return normalizeFinanceTransaction({
    id: isDemoEnvironment()
      ? createDemoRelatedId("transfer-fee", transfer.id)
      : `FEE-${transfer.id}`,
    kind: "despesa",
    description: `Tarifa da transferência ${transfer.id}`,
    category: "Tarifa bancária ou de conversão",
    amount: transfer.feeAmount,
    company: transfer.company,
    date: transfer.transferDate,
    walletId: transfer.sourceWalletId,
    currency: transfer.sourceCurrency,
    fxSnapshotRate: feeRate ? Number(feeRate.rate) : null,
    fxSnapshotEffectiveAt: feeRate ? feeRate.effectiveAt : "",
    financialTransferId: transfer.id,
  });
}

async function saveFinancialTransfer(event) {
  event.preventDefault();
  if (!hasPermission("finance.create")) {
    announce("Seu cargo não permite registrar transferências financeiras.");
    return;
  }
  const form = elements.financialTransferForm;
  if (!form.reportValidity() || transferRequestFingerprint) return;
  const company = normalizeCompany(form.elements.company.value);
  const sourceWallet = financialWallets.find((wallet) => wallet.id === form.elements.sourceWalletId.value);
  const destinationWallet = financialWallets.find((wallet) => wallet.id === form.elements.destinationWalletId.value);
  const sourceCents = Math.round(Number(form.elements.sourceAmount.value) * 100);
  const feeCents = Math.round(Number(form.elements.feeAmount.value) * 100);
  const transferDate = String(form.elements.transferredAt.value || "").slice(0, 10);
  const requestId = String(form.elements.requestId.value || "");
  const description = String(form.elements.description.value || "").trim();
  const manualFx = form.elements.manualFxRate.checked;
  const overrideReason = String(form.elements.fxOverrideReason.value || "").trim();
  if (!isCompany(company) || !hasCompanyAccess(company)
    || !sourceWallet || !destinationWallet
    || sourceWallet.company !== company || destinationWallet.company !== company
    || sourceWallet.status !== "active" || destinationWallet.status !== "active"
    || sourceWallet.id === destinationWallet.id
    || !/^\d{4}-\d{2}-\d{2}$/.test(transferDate)
    || sourceWallet.openingDate > transferDate || destinationWallet.openingDate > transferDate
    || sourceCents <= 0 || sourceCents > 99999999999999
    || feeCents < 0 || feeCents > 999999999999
    || !requestId || description.length < 1 || description.length > 500) {
    announce("Confira a empresa, as carteiras, a data, os valores e a descrição da transferência.");
    return;
  }
  const sameCurrency = sourceWallet.currency === destinationWallet.currency;
  let rate = null;
  let rateEffectiveAt = "";
  if (sameCurrency && (manualFx || overrideReason)) {
    announce("A cotação manual só pode ser aplicada entre moedas diferentes.");
    return;
  }
  if (!sameCurrency) {
    if (manualFx) {
      rate = Number(form.elements.fxRate.value);
      if (!hasPermission("finance.edit") || !Number.isFinite(rate) || rate <= 0
        || rate > 99999999.999999 || Number(rate.toFixed(6)) !== rate
        || overrideReason.length < 10 || overrideReason.length > 500) {
        announce("O ajuste cambial exige permissão financeira, cotação positiva e justificativa de pelo menos 10 caracteres.");
        return;
      }
      rateEffectiveAt = transferDate;
    } else {
      if (overrideReason) {
        announce("Informe uma cotação manual para utilizar a justificativa de ajuste.");
        return;
      }
      const configuredRate = currentExchangeRate(company, transferDate);
      if (!configuredRate || !Number.isFinite(Number(configuredRate.rate))
        || Number(configuredRate.rate) <= 0 || Number(configuredRate.rate) > 99999999.999999) {
        announce("Não há cotação vigente para a data da transferência.");
        return;
      }
      rate = Number(configuredRate.rate);
      rateEffectiveAt = configuredRate.effectiveAt;
    }
  }
  const destinationCents = sameCurrency
    ? sourceCents
    : sourceWallet.currency === "BRL"
      ? Math.round(sourceCents * rate)
      : Math.round(sourceCents / rate);
  if (destinationCents <= 0 || destinationCents > 99999999999999) {
    announce("A cotação resulta em um valor recebido inválido.");
    return;
  }
  if (Math.round(walletBalance(sourceWallet) * 100) < sourceCents + feeCents) {
    announce("Saldo insuficiente na carteira de origem para cobrir o valor e a tarifa.");
    return;
  }
  transferRequestFingerprint = requestId;
  const transferredAt = new Date(form.elements.transferredAt.value).toISOString();
  const transfer = {
    id: isDemoEnvironment() ? createDemoRelatedId("transfer", requestId) : requestId,
    requestId,
    company,
    transferType: "transfer",
    sourceWalletId: sourceWallet.id,
    destinationWalletId: destinationWallet.id,
    sourceCurrency: sourceWallet.currency,
    destinationCurrency: destinationWallet.currency,
    sourceAmount: sourceCents / 100,
    destinationAmount: destinationCents / 100,
    feeAmount: feeCents / 100,
    fxSnapshotRate: rate,
    fxSnapshotEffectiveAt: rateEffectiveAt,
    fxRateOverridden: manualFx,
    fxOverrideReason: manualFx ? overrideReason : "",
    transferDate,
    transferredAt,
    description,
    status: "completed",
    reversalOf: "",
    reversalId: "",
    reversalReason: "",
    reversedAt: "",
    reversedByName: "",
    createdByName: currentActorName(),
    createdAt: new Date().toISOString(),
  };
  const duplicate = financialTransfers.find((entry) => entry.requestId === requestId);
  if (duplicate) {
    announce("Esta solicitação já foi registrada. Atualize o histórico antes de tentar novamente.");
    transferRequestFingerprint = "";
    return;
  }

  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("create_financial_transfer", {
        p_request_id: requestId,
        p_company: company,
        p_source_wallet_id: sourceWallet.id,
        p_destination_wallet_id: destinationWallet.id,
        p_source_amount: sourceCents / 100,
        p_fee_amount: feeCents / 100,
        p_transfer_date: transferDate,
        p_transferred_at: transferredAt,
        p_description: description,
        p_manual_fx_rate: manualFx ? rate : null,
        p_fx_override_reason: manualFx ? overrideReason : "",
      });
      if (error) throw error;
      closeFinancialTransferModal();
      const refreshed = await refreshFinancialWorkflowData();
      announce(`Transferência concluída atomicamente.${refreshed ? "" : " Atualize a página para carregar o histórico atualizado."}`);
      return;
    }

    const nextTransfers = [...financialTransfers, transfer];
    const nextTransactions = feeCents > 0
      ? [...financialTransactions, transferFeeTransaction(transfer)]
      : financialTransactions;
    const collections = { [FINANCIAL_TRANSFERS_STORAGE_KEY]: nextTransfers };
    if (feeCents > 0) collections[FINANCE_STORAGE_KEY] = nextTransactions;
    await persistLocalWorkflowCollections(collections);
    financialTransfers = nextTransfers;
    financialTransactions = nextTransactions;
    closeFinancialTransferModal();
    renderFinance();
    announce("Transferência concluída. A tarifa foi registrada separadamente como despesa financeira.");
  } catch (error) {
    console.error("Não foi possível concluir a transferência financeira.", error);
    announce(error.message || "Não foi possível concluir a transferência.");
  } finally {
    transferRequestFingerprint = "";
  }
}

function openFinancialTransferDetail(transferId) {
  const transfer = financialTransfers.find((entry) => entry.id === transferId);
  if (!transfer || !hasCompanyAccess(transfer.company)) return;
  selectedFinancialTransferId = transfer.id;
  const sourceWallet = financialWallets.find((wallet) => wallet.id === transfer.sourceWalletId);
  const destinationWallet = financialWallets.find((wallet) => wallet.id === transfer.destinationWalletId);
  const isReversal = transfer.transferType === "reversal";
  const canReverse = !isReversal && transfer.status === "completed"
    && hasPermission("finance.view") && hasPermission("finance.edit") && hasPermission("finance.delete");
  elements.financialTransferDetail.innerHTML = `<dl class="financial-transfer-detail-grid">
    <div><dt>Empresa</dt><dd>${escapeHtml(companyLabel(transfer.company))}</dd></div>
    <div><dt>Situação</dt><dd>${transfer.status === "reversed" ? "Estornada" : isReversal ? "Estorno concluído" : "Concluída"}</dd></div>
    <div><dt>Saiu da carteira</dt><dd><strong>${escapeHtml(formatCurrency(transfer.sourceAmount, transfer.sourceCurrency))}</strong><small>${escapeHtml(sourceWallet ? sourceWallet.name : "Carteira indisponível")}</small></dd></div>
    <div><dt>Entrou na carteira</dt><dd><strong>${escapeHtml(formatCurrency(transfer.destinationAmount, transfer.destinationCurrency))}</strong><small>${escapeHtml(destinationWallet ? destinationWallet.name : "Carteira indisponível")}</small></dd></div>
    <div><dt>Tarifa cobrada na origem</dt><dd>${escapeHtml(formatCurrency(transfer.feeAmount, transfer.sourceCurrency))}</dd></div>
    <div><dt>Cotação registrada</dt><dd>${transfer.fxSnapshotRate ? `1 BRL = ${Number(transfer.fxSnapshotRate).toFixed(6)} UYU · vigência ${escapeHtml(formatDate(transfer.fxSnapshotEffectiveAt))}` : "Não aplicável"}</dd></div>
    <div><dt>Data e hora</dt><dd>${escapeHtml(formatDateTime(transfer.transferredAt))}</dd></div>
    <div><dt>Responsável</dt><dd>${escapeHtml(transfer.createdByName || "Não informado")}</dd></div>
    <div class="form-full"><dt>Descrição</dt><dd>${escapeHtml(transfer.description)}</dd></div>
    ${transfer.fxRateOverridden ? `<div class="form-full"><dt>Justificativa do ajuste cambial</dt><dd>${escapeHtml(transfer.fxOverrideReason)}</dd></div>` : ""}
    ${transfer.reversalOf ? `<div class="form-full"><dt>Estorno vinculado a</dt><dd>${escapeHtml(transfer.reversalOf)} · ${escapeHtml(transfer.reversalReason)}</dd></div>` : ""}
    ${transfer.status === "reversed" ? `<div class="form-full"><dt>Estornada por</dt><dd>${escapeHtml(transfer.reversedByName || "Não informado")} · ${escapeHtml(formatDateTime(transfer.reversedAt))}<small>${escapeHtml(transfer.reversalReason)}</small></dd></div>` : ""}
    <div class="form-full"><dt>Identificador de auditoria</dt><dd>${escapeHtml(transfer.id)}</dd></div>
  </dl>`;
  elements.financialTransferReversalReason.value = "";
  elements.financialTransferReversalField.hidden = !canReverse;
  elements.financialTransferReverseButton.hidden = !canReverse;
  elements.financialTransferReverseButton.disabled = !canReverse;
  elements.financialTransferDetailModal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeFinancialTransferDetail() {
  elements.financialTransferDetailModal.hidden = true;
  selectedFinancialTransferId = "";
  elements.financialTransferReversalReason.value = "";
  document.body.style.overflow = elements.financialTransferModal.hidden ? "" : "hidden";
}

async function reverseFinancialTransfer() {
  const original = financialTransfers.find((entry) => entry.id === selectedFinancialTransferId);
  const reason = String(elements.financialTransferReversalReason.value || "").trim();
  if (!original || original.status !== "completed" || original.transferType !== "transfer"
    || !hasPermission("finance.view") || !hasPermission("finance.edit") || !hasPermission("finance.delete")
    || !hasCompanyAccess(original.company)) {
    announce("Seu cargo não permite estornar esta transferência.");
    return;
  }
  if (reason.length < 10 || reason.length > 500) {
    elements.financialTransferReversalReason.focus();
    announce("Informe um motivo de estorno com pelo menos 10 caracteres.");
    return;
  }
  if (!window.confirm("Estornar a transferência? O valor recebido será debitado do destino, o principal será devolvido à origem e o histórico original será preservado. Tarifas não serão reembolsadas.")) return;
  const requestId = isDemoEnvironment()
    ? currentDataProvider().generateId("request")
    : createRequestUuid();
  const now = new Date();
  const reversedAt = now.toISOString();
  const reversalId = isDemoEnvironment()
    ? createDemoRelatedId("transfer-reversal", requestId)
    : requestId;
  const reversedByName = currentActorName();
  const updatedOriginal = {
    ...original,
    status: "reversed",
    reversalId,
    reversalReason: reason,
    reversedAt,
    reversedByName,
  };
  const reversal = {
    id: reversalId,
    requestId,
    company: original.company,
    transferType: "reversal",
    sourceWalletId: original.destinationWalletId,
    destinationWalletId: original.sourceWalletId,
    sourceCurrency: original.destinationCurrency,
    destinationCurrency: original.sourceCurrency,
    sourceAmount: original.destinationAmount,
    destinationAmount: original.sourceAmount,
    feeAmount: 0,
    fxSnapshotRate: original.fxSnapshotRate,
    fxSnapshotEffectiveAt: original.fxSnapshotEffectiveAt,
    fxRateOverridden: false,
    fxOverrideReason: "",
    transferDate: reversedAt.slice(0, 10),
    transferredAt: reversedAt,
    description: `Estorno da transferência ${original.id}: ${reason}`,
    status: "completed",
    reversalOf: original.id,
    reversalId: "",
    reversalReason: reason,
    reversedAt: "",
    reversedByName: "",
    createdByName: reversedByName,
    createdAt: reversedAt,
  };
  const destinationWallet = financialWallets.find((wallet) => wallet.id === original.destinationWalletId);
  if (!destinationWallet
    || Math.round(walletBalance(destinationWallet) * 100) < Math.round(original.destinationAmount * 100)) {
    announce("Saldo insuficiente na carteira de destino para devolver o valor recebido.");
    return;
  }
  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("reverse_financial_transfer", {
        p_request_id: requestId,
        p_transfer_id: original.id,
        p_reason: reason,
      });
      if (error) throw error;
      const refreshed = await refreshFinancialWorkflowData();
      if (refreshed) openFinancialTransferDetail(original.id);
      announce(`Estorno registrado e auditável.${refreshed ? "" : " Atualize a página para carregar o histórico atualizado."}`);
      return;
    }
    const nextTransfers = financialTransfers
      .map((entry) => entry.id === original.id ? updatedOriginal : entry)
      .concat(reversal);
    await persistLocalWorkflowCollections({ [FINANCIAL_TRANSFERS_STORAGE_KEY]: nextTransfers });
    financialTransfers = nextTransfers;
    renderFinance();
    openFinancialTransferDetail(original.id);
    announce("Estorno registrado. O histórico original foi preservado; tarifas não foram reembolsadas.");
  } catch (error) {
    console.error("Não foi possível estornar a transferência financeira.", error);
    announce(error.message || "Não foi possível estornar a transferência.");
  }
}

function financeDueAlertEntries() {
  const today = todayDateValue();
  const alerts = [];
  const paidByPayable = payablePaidCentsById();
  demoAccountsPayable.forEach((account) => {
    if (!hasCompanyAccess(account.company)) return;
    const paidCents = paidByPayable.get(account.id) || 0;
    const status = window.AceguaAccountsPayableRules.status(
      account, (paidCents / 100).toFixed(2), today,
    );
    if (!["pending", "partial", "overdue"].includes(status)) return;
    const dueState = window.AceguaFinancialWorkflows.dueDateAlertState(
      account.dueDate, today, FINANCE_DUE_ALERT_DAYS,
    );
    const balanceCents = Math.max(0, Math.round(Number(account.amount) * 100) - paidCents);
    if (!dueState || !balanceCents) return;
    alerts.push({
      type: "payable",
      id: account.id,
      company: account.company,
      dueDate: account.dueDate,
      dueState,
      description: account.description || "Conta a pagar",
      currency: account.currency,
      amountCents: balanceCents,
    });
  });
  accountsReceivable.forEach((account) => {
    if (!hasCompanyAccess(account.company) || Number(account.balanceDue) <= 0) return;
    const dueState = window.AceguaFinancialWorkflows.dueDateAlertState(
      account.dueDate, today, FINANCE_DUE_ALERT_DAYS,
    );
    const amountCents = Math.round(Number(account.balanceDue) * 100);
    if (!dueState || !amountCents) return;
    alerts.push({
      type: "receivable",
      id: account.id,
      company: account.company,
      dueDate: account.dueDate,
      dueState,
      description: `Ordem ${account.serviceOrderReference || account.id}`,
      currency: "BRL",
      amountCents,
    });
  });
  return alerts.sort((left, right) => left.dueDate.localeCompare(right.dueDate)
    || left.type.localeCompare(right.type) || left.id.localeCompare(right.id));
}

function financeDueAlertItemMarkup(alert) {
  const overdue = alert.dueState === "overdue";
  const dueLabel = overdue ? `Vencida · ${formatDate(alert.dueDate)}`
    : alert.dueDate === todayDateValue() ? "Vence hoje" : `Vence em ${formatDate(alert.dueDate)}`;
  const kindLabel = alert.type === "payable" ? "A pagar" : "A receber";
  return `<li class="finance-due-alert-item${overdue ? " is-overdue" : ""}">
    <div class="finance-due-alert-description"><strong>${escapeHtml(alert.description)}</strong><small>${escapeHtml(companyLabel(alert.company))} · ${escapeHtml(dueLabel)}</small></div>
    <div class="finance-due-alert-amount"><span>${kindLabel}</span><strong>${escapeHtml(formatCurrency(alert.amountCents / 100, alert.currency))}</strong></div>
  </li>`;
}

function financeDueAlertGroupMarkup(type, alerts) {
  const isPayable = type === "payable";
  const label = isPayable ? "Contas a pagar" : "Contas a receber";
  const visibleAlerts = alerts.slice(0, 5);
  const listMarkup = visibleAlerts.length
    ? `<ul class="finance-due-alert-list">${visibleAlerts.map(financeDueAlertItemMarkup).join("")}</ul>`
      + (alerts.length > visibleAlerts.length
        ? `<p class="finance-due-alert-more">Mostrando ${visibleAlerts.length} de ${alerts.length} contas.</p>` : "")
    : `<p class="finance-due-alert-empty">Nenhuma conta vencida ou vencendo neste período.</p>`;
  return `<article class="finance-due-alert-group">
    <div class="finance-due-alert-group-heading"><h3>${label}</h3><span>${alerts.length}</span></div>
    ${listMarkup}
    <button class="button button-secondary" type="button" data-finance-due-open="${type}">Ver ${isPayable ? "contas a pagar" : "contas a receber"}</button>
  </article>`;
}

function reportFinanceDueStorageError(message, error) {
  console.error(message, error);
  if (financeDueStorageErrorAnnounced) return;
  financeDueStorageErrorAnnounced = true;
  announce("Não foi possível acessar as preferências de notificações neste navegador.");
}

function financeDueNotificationsEnabled() {
  try {
    return window.localStorage.getItem(FINANCE_DUE_NOTIFICATION_PREFERENCE_KEY) === "enabled";
  } catch (error) {
    reportFinanceDueStorageError("Não foi possível ler a preferência de notificações financeiras.", error);
    return false;
  }
}

function saveFinanceDueNotificationsEnabled(enabled) {
  try {
    window.localStorage.setItem(FINANCE_DUE_NOTIFICATION_PREFERENCE_KEY, enabled ? "enabled" : "disabled");
    return true;
  } catch (error) {
    reportFinanceDueStorageError("Não foi possível salvar a preferência de notificações financeiras.", error);
    return false;
  }
}

function renderFinanceDueNotificationControl() {
  const button = document.querySelector("#finance-due-notification-button");
  const status = document.querySelector("#finance-due-notification-status");
  const supported = typeof window.Notification === "function";
  const enabled = financeDueNotificationsEnabled();
  button.hidden = !supported;
  button.disabled = supported && window.Notification.permission === "denied";
  if (!supported) {
    status.textContent = "Este navegador não oferece notificações. Os alertas continuam disponíveis nesta página.";
    return;
  }
  if (window.Notification.permission === "denied") {
    button.textContent = "Permissão bloqueada";
    status.textContent = "Altere a permissão nas configurações do navegador para ativar notificações.";
    return;
  }
  button.textContent = enabled && window.Notification.permission === "granted"
    ? "Desativar notificações" : "Ativar notificações";
  status.textContent = enabled && window.Notification.permission === "granted"
    ? "Ativas enquanto o sistema estiver aberto; não há envio em segundo plano."
    : "Notificações do navegador são opcionais e só chegam enquanto o sistema estiver aberto.";
}

function notifyUpcomingFinanceAccounts(alerts, force = false) {
  if (!alerts.length || !financeDueNotificationsEnabled()
    || typeof window.Notification !== "function" || window.Notification.permission !== "granted") return;
  const today = todayDateValue();
  const signature = alerts.map((entry) => `${entry.type}:${entry.id}:${entry.dueDate}:${entry.dueState}`)
    .sort().join("|");
  const fingerprint = `${today}|${signature}`;
  if (!force && financeDueNotificationFingerprint === fingerprint) return;
  if (!force) {
    try {
      if (window.localStorage.getItem(FINANCE_DUE_NOTIFICATION_STATE_KEY) === fingerprint) {
        financeDueNotificationFingerprint = fingerprint;
        return;
      }
    } catch (error) {
      reportFinanceDueStorageError("Não foi possível verificar notificações financeiras anteriores.", error);
      return;
    }
  }
  const overdueCount = alerts.filter((entry) => entry.dueState === "overdue").length;
  const upcomingCount = alerts.length - overdueCount;
  const details = [
    overdueCount ? `${overdueCount} vencida${overdueCount === 1 ? "" : "s"}` : "",
    upcomingCount ? `${upcomingCount} próxima${upcomingCount === 1 ? "" : "s"}` : "",
  ].filter(Boolean).join(" e ");
  let notification;
  try {
    notification = new window.Notification("Alertas financeiros", {
      body: `${details} · contas a pagar ou a receber.`,
      tag: "acegua-finance-due-alerts",
      renotify: false,
    });
  } catch (error) {
    console.error("Não foi possível exibir notificações financeiras.", error);
    announce("O navegador não conseguiu exibir a notificação financeira.");
    return;
  }
  financeDueNotificationFingerprint = fingerprint;
  try {
    window.localStorage.setItem(FINANCE_DUE_NOTIFICATION_STATE_KEY, fingerprint);
  } catch (error) {
    reportFinanceDueStorageError("Não foi possível registrar o envio da notificação financeira.", error);
  }
  notification.onclick = () => {
    window.focus();
    notification.close();
  };
}

function renderFinanceDueAlerts(forceNotification = false) {
  const section = document.querySelector("#finance-due-alerts");
  if (!hasPermission("finance.view")) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  const alerts = financeDueAlertEntries();
  const payableAlerts = alerts.filter((entry) => entry.type === "payable");
  const receivableAlerts = alerts.filter((entry) => entry.type === "receivable");
  document.querySelector("#finance-due-alert-groups").innerHTML =
    financeDueAlertGroupMarkup("payable", payableAlerts)
    + financeDueAlertGroupMarkup("receivable", receivableAlerts);
  renderFinanceDueNotificationControl();
  notifyUpcomingFinanceAccounts(alerts, forceNotification);
}

async function toggleFinanceDueNotifications() {
  if (typeof window.Notification !== "function") {
    announce("Este navegador não oferece notificações.");
    return;
  }
  if (window.Notification.permission === "denied") {
    announce("A permissão está bloqueada. Altere-a nas configurações do navegador.");
    return;
  }
  if (financeDueNotificationsEnabled()) {
    if (!saveFinanceDueNotificationsEnabled(false)) return;
    renderFinanceDueNotificationControl();
    announce("Notificações financeiras desativadas.");
    return;
  }
  let permission = window.Notification.permission;
  if (permission === "default") {
    try {
      permission = await window.Notification.requestPermission();
    } catch (error) {
      console.error("Não foi possível solicitar permissão para notificações financeiras.", error);
      announce("Não foi possível solicitar permissão para notificações.");
      return;
    }
  }
  if (permission !== "granted") {
    renderFinanceDueNotificationControl();
    announce("O navegador não concedeu permissão para notificações.");
    return;
  }
  if (!saveFinanceDueNotificationsEnabled(true)) return;
  renderFinanceDueAlerts(true);
  announce("Notificações financeiras ativadas enquanto o sistema estiver aberto.");
}

// --- Resumo visual do Financeiro (hero) -------------------------------------
// Funções puras (testáveis em Node): agrupam entradas por semana
// (segunda a domingo) e decidem o alerta de margem apertada.

function financeWeekStart(dateValue) {
  const date = new Date(`${dateValue}T12:00:00Z`);
  const weekday = date.getUTCDay(); // 0 = domingo
  const offset = weekday === 0 ? 6 : weekday - 1; // volta até a segunda
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

function financeAddDays(dateValue, days) {
  const date = new Date(`${dateValue}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// entries: [{ date: "AAAA-MM-DD", amountCents }] já convertidas para BRL.
// Retorna as últimas `weeks` semanas (incluindo a atual), da mais antiga
// para a mais recente: [{ start, end, amountCents, isCurrent }].
function weeklyIncomeBuckets(entries, today, weeks = 4) {
  const currentStart = financeWeekStart(today);
  const buckets = [];
  for (let index = weeks - 1; index >= 0; index -= 1) {
    const start = financeAddDays(currentStart, -7 * index);
    buckets.push({ start, end: financeAddDays(start, 6), amountCents: 0, isCurrent: index === 0 });
  }
  (entries || []).forEach((entry) => {
    if (!entry || !entry.date || !Number.isFinite(entry.amountCents)) return;
    const bucket = buckets.find((item) => entry.date >= item.start && entry.date <= item.end);
    if (bucket) bucket.amountCents += entry.amountCents;
  });
  return buckets;
}

// Margem apertada: saldo menos total a pagar em aberto <= R$ 300,00,
// havendo conta a pagar. Sem conta em aberto não há alerta.
function financeMarginAlert(balanceCents, payableCents) {
  const differenceCents = balanceCents - payableCents;
  return {
    show: payableCents > 0 && differenceCents <= 30000,
    differenceCents,
  };
}

// --- Reorganização do Financeiro -------------------------------------------
// Funções puras (testáveis em Node): resumo e agrupamento de movimentações
// por dia e de contas por vencimento. Não alteram nenhum cálculo existente;
// só organizam a apresentação (resumo primeiro, conteúdo agrupado).

function financeDayLabel(dateValue, today) {
  const date = String(dateValue || "").slice(0, 10);
  const reference = String(today || "").slice(0, 10);
  if (!date) return "Sem data";
  if (date === reference) return `Hoje · ${formatDate(date)}`;
  if (date === financeAddDays(reference, -1)) return `Ontem · ${formatDate(date)}`;
  if (date === financeAddDays(reference, 1)) return `Amanhã · ${formatDate(date)}`;
  return formatDate(date);
}

// items: [{ date, signedCents, ... }] já convertidos para BRL.
// Retorna grupos do dia mais recente para o mais antigo, com total do dia.
function groupFinanceMovementsByDay(items, today) {
  const groups = new Map();
  (items || []).forEach((item) => {
    if (!item) return;
    const date = String(item.date || "").slice(0, 10);
    if (!groups.has(date)) {
      groups.set(date, {
        date, label: financeDayLabel(date, today), totalCents: 0, count: 0, items: [],
      });
    }
    const group = groups.get(date);
    group.items.push(item);
    group.count += 1;
    if (Number.isFinite(item.signedCents)) group.totalCents += item.signedCents;
  });
  return Array.from(groups.values())
    .sort((left, right) => right.date.localeCompare(left.date));
}

// items: [{ kind: "income"|"expense", amountCents, reversal }] em BRL.
// Estorno de despesa reduz as saídas, como nos totais já existentes.
function financeMovementTotals(items) {
  const totals = {
    incomeCents: 0, expenseCents: 0, resultCents: 0, incomeCount: 0, expenseCount: 0,
  };
  (items || []).forEach((item) => {
    if (!item || !Number.isFinite(item.amountCents)) return;
    if (item.kind === "income") {
      totals.incomeCents += item.amountCents;
      totals.incomeCount += 1;
    } else {
      totals.expenseCents += item.amountCents * (item.reversal ? -1 : 1);
      totals.expenseCount += 1;
    }
  });
  totals.resultCents = totals.incomeCents - totals.expenseCents;
  return totals;
}

const FINANCE_MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

// Balde de vencimento para agrupar contas: vencidas, hoje, amanhã, esta
// semana (2–7 dias), restante do mês, meses seguintes e encerradas.
function financeDueBucket(dueDate, today, open = true) {
  const due = String(dueDate || "").slice(0, 10);
  const reference = String(today || "").slice(0, 10);
  if (!open) return { key: "closed", label: "Encerradas", order: 90 };
  if (!due) return { key: "nodate", label: "Sem vencimento", order: 80 };
  const days = Math.round(
    (new Date(`${due}T12:00:00Z`) - new Date(`${reference}T12:00:00Z`)) / 86400000,
  );
  if (!Number.isFinite(days)) return { key: "nodate", label: "Sem vencimento", order: 80 };
  if (days < 0) return { key: "overdue", label: "Vencidas", order: 0 };
  if (days === 0) return { key: "today", label: `Hoje · ${formatDate(due)}`, order: 1 };
  if (days === 1) return { key: "tomorrow", label: `Amanhã · ${formatDate(due)}`, order: 2 };
  if (days <= 7) return { key: "week", label: "Esta semana", order: 3 };
  if (due.slice(0, 7) === reference.slice(0, 7)) {
    return { key: "month", label: "Ainda este mês", order: 4 };
  }
  const monthIndex = Number(due.slice(5, 7)) - 1;
  const sameYear = due.slice(0, 4) === reference.slice(0, 4);
  const monthOffset = (Number(due.slice(0, 4)) - Number(reference.slice(0, 4))) * 12
    + (monthIndex - (Number(reference.slice(5, 7)) - 1));
  return {
    key: `month-${due.slice(0, 7)}`,
    label: sameYear ? FINANCE_MONTH_NAMES[monthIndex] : `${FINANCE_MONTH_NAMES[monthIndex]} de ${due.slice(0, 4)}`,
    order: 10 + monthOffset,
  };
}

// items: [{ dueDate, open, balanceCents, ... }]. Grupos ordenados por
// urgência; dentro do grupo, vencimento mais próximo primeiro.
function groupFinanceAccountsByDue(items, today) {
  const groups = new Map();
  (items || []).forEach((item) => {
    if (!item) return;
    const bucket = financeDueBucket(item.dueDate, today, item.open !== false);
    if (!groups.has(bucket.key)) {
      groups.set(bucket.key, { ...bucket, totalCents: 0, count: 0, items: [] });
    }
    const group = groups.get(bucket.key);
    group.items.push(item);
    group.count += 1;
    if (Number.isFinite(item.balanceCents)) group.totalCents += item.balanceCents;
  });
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) =>
        String(left.dueDate || "9999").localeCompare(String(right.dueDate || "9999"))),
    }))
    .sort((left, right) => left.order - right.order);
}


// --- Reorganização dos módulos (padrão do Financeiro) ---------------------
// Funções puras de resumo/agrupamento para OS, Agenda e Clientes. Só
// organizam a apresentação; nenhum cálculo de negócio muda.

function reorgDayDiff(dateValue, today) {
  const date = String(dateValue || "").slice(0, 10);
  const reference = String(today || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(reference)) return null;
  const days = Math.round(
    (new Date(`${date}T12:00:00Z`) - new Date(`${reference}T12:00:00Z`)) / 86400000,
  );
  return Number.isFinite(days) ? days : null;
}

function orderListBucket(order, today) {
  const date = String(order?.date || "").slice(0, 10);
  if (order?.status === "orcamento") {
    return order.converted
      ? { key: "quote-approved", label: "Aprovados", order: 1 }
      : { key: "quote-pending", label: "Aguardando aprovação", order: 0 };
  }
  if (order?.status === "concluida") {
    return { key: "completed", label: "Concluídas", order: 60 };
  }
  const days = reorgDayDiff(date, today);
  if (days === null) return { key: "nodate", label: "Sem data", order: 70 };
  if (days < 0) return { key: "overdue", label: "Atrasadas", order: 0 };
  if (days === 0) return { key: "today", label: `Hoje · ${formatDate(date)}`, order: 10 };
  if (days === 1) return { key: "tomorrow", label: `Amanhã · ${formatDate(date)}`, order: 20 };
  if (days <= 7) return { key: "week", label: "Esta semana", order: 30 };
  return { key: "upcoming", label: "Próximas", order: 40 };
}

// items: ordens/orçamentos visíveis (com `converted` já resolvido quando
// orçamento). Pendentes sobem por urgência e data; concluídas, recentes
// primeiro. Retorna grupos com contagem e soma de valores.
function groupOrdersForList(items, today) {
  const groups = new Map();
  (items || []).forEach((item) => {
    if (!item) return;
    const bucket = orderListBucket(item, today);
    if (!groups.has(bucket.key)) {
      groups.set(bucket.key, { ...bucket, count: 0, totalValue: 0, items: [] });
    }
    const group = groups.get(bucket.key);
    group.items.push(item);
    group.count += 1;
    if (Number.isFinite(Number(item.value))) group.totalValue += Number(item.value);
  });
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) => {
        const byDate = group.key === "completed"
          ? String(right.date || "").localeCompare(String(left.date || ""))
          : String(left.date || "9999").localeCompare(String(right.date || "9999"));
        if (byDate) return byDate;
        const leftTime = String(left.scheduledTime || "99:99");
        const rightTime = String(right.scheduledTime || "99:99");
        return leftTime.localeCompare(rightTime)
          || String(left.id || "").localeCompare(String(right.id || ""));
      }),
    }))
    .sort((left, right) => left.order - right.order);
}

// Resumo de OS (sem orçamentos): hoje, agendadas, em andamento, atrasadas e
// concluídas no mês corrente.
function ordersReorgSummary(items, today) {
  const summary = {
    today: 0, scheduled: 0, inProgress: 0, overdue: 0, completedMonth: 0,
  };
  const month = String(today || "").slice(0, 7);
  (items || []).forEach((item) => {
    if (!item || item.status === "orcamento") return;
    const date = String(item.date || "").slice(0, 10);
    const pending = item.status === "agendada" || item.status === "andamento";
    if (pending && date === today) summary.today += 1;
    if (item.status === "agendada") summary.scheduled += 1;
    if (item.status === "andamento") summary.inProgress += 1;
    if (pending && reorgDayDiff(date, today) < 0) summary.overdue += 1;
    if (item.status === "concluida" && date.slice(0, 7) === month) summary.completedMonth += 1;
  });
  return summary;
}

// Resumo da agenda: atendimentos pendentes de hoje, amanhã, próximos 7 dias
// (hoje a +6) e atrasados.
function agendaReorgSummary(items, today) {
  const summary = { today: 0, tomorrow: 0, nextSevenDays: 0, overdue: 0 };
  (items || []).forEach((item) => {
    if (!item || !["agendada", "andamento"].includes(item.status)) return;
    const days = reorgDayDiff(item.date, today);
    if (days === null) return;
    if (days < 0) summary.overdue += 1;
    if (days === 0) summary.today += 1;
    if (days === 1) summary.tomorrow += 1;
    if (days >= 0 && days <= 6) summary.nextSevenDays += 1;
  });
  return summary;
}

// Clientes agrupados: ativos por empresa; inativos por situação de
// recuperação. labels: { companies: {...}, recovery: {...} }.
function groupClientsForList(items, activeStatus, labels) {
  const groups = new Map();
  (items || []).forEach((client) => {
    if (!client) return;
    const key = activeStatus === "inactive"
      ? `recovery-${client.recoveryStatus || "nao_contatado"}`
      : `company-${client.company || ""}`;
    const label = activeStatus === "inactive"
      ? (labels?.recovery?.[client.recoveryStatus] || client.recoveryStatus || "Não contatado")
      : (labels?.companies?.[client.company] || client.company || "Sem empresa");
    if (!groups.has(key)) groups.set(key, { key, label, count: 0, items: [] });
    const group = groups.get(key);
    group.items.push(client);
    group.count += 1;
  });
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) =>
        String(left.name || "").localeCompare(String(right.name || ""), "pt-BR")),
    }))
    .sort((left, right) => left.label.localeCompare(right.label, "pt-BR"));
}

// Orçamentos: validade a partir da data + dias de validade (padrão 15).
function quoteValidityInfo(order, today) {
  const date = String(order?.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const validityDays = Number(order?.quoteValidityDays) > 0 ? Number(order.quoteValidityDays) : 15;
  const expires = new Date(new Date(`${date}T12:00:00Z`).getTime() + validityDays * 86400000)
    .toISOString().slice(0, 10);
  const daysLeft = reorgDayDiff(expires, today);
  return { expires, daysLeft, expired: daysLeft !== null && daysLeft < 0 };
}

// Resumo de orçamentos por situação (itens já com `converted` resolvido).
function quotesReorgSummary(items, today) {
  const summary = { pending: 0, pendingValue: 0, approved: 0, converted: 0, expired: 0, total: 0 };
  (items || []).forEach((item) => {
    if (!item) return;
    summary.total += 1;
    if (item.converted) summary.converted += 1;
    if (item.status === "orcamento") {
      summary.pending += 1;
      if (Number.isFinite(Number(item.value))) summary.pendingValue += Number(item.value);
      if (quoteValidityInfo(item, today)?.expired) summary.expired += 1;
    } else if (item.status === "agendada" && !item.converted) {
      summary.approved += 1;
    }
  });
  return summary;
}

// Catálogo agrupado por tipo, na ordem de uso: serviços, produtos,
// materiais, ferramentas. Dentro do grupo, por categoria e nome.
const CATALOG_KIND_ORDER = { servico: 0, produto: 1, material: 2, ferramenta: 3 };
function groupCatalogForList(items, labels) {
  const groups = new Map();
  (items || []).forEach((item) => {
    if (!item) return;
    const key = item.kind || "outro";
    if (!groups.has(key)) {
      groups.set(key, {
        key, label: labels?.[key] || key, count: 0, items: [],
        order: CATALOG_KIND_ORDER[key] ?? 9,
      });
    }
    const group = groups.get(key);
    group.items.push(item);
    group.count += 1;
  });
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) =>
        String(left.category || "").localeCompare(String(right.category || ""), "pt-BR")
        || String(left.name || "").localeCompare(String(right.name || ""), "pt-BR")),
    }))
    .sort((left, right) => left.order - right.order);
}

// Estoque: nível de cada item (mesma regra de alerta existente) e resumo.
// `levelOf(item)` devolve "low" | "near" | "ok" | null (sem mínimo/inativo).
function stockReorgSummary(items, levelOf, costOf) {
  const summary = { total: 0, low: 0, near: 0, inactive: 0, totalValue: 0, units: 0 };
  (items || []).forEach((item) => {
    if (!item) return;
    summary.total += 1;
    if (!item.isActive) summary.inactive += 1;
    const level = item.isActive ? levelOf(item) : null;
    if (level === "low") summary.low += 1;
    if (level === "near") summary.near += 1;
    const quantity = Number(item.quantity) || 0;
    summary.units += quantity;
    const cost = Number(costOf ? costOf(item) : 0) || 0;
    summary.totalValue += quantity * cost;
  });
  return summary;
}

// Saldos agrupados por situação: atenção primeiro, inativos por último.
function groupStockForList(items, levelOf) {
  const buckets = [
    { key: "low", label: "No mínimo ou abaixo", order: 0 },
    { key: "near", label: "Próximo do mínimo", order: 1 },
    { key: "ok", label: "Saldo normal", order: 2 },
    { key: "nomin", label: "Sem mínimo definido", order: 3 },
    { key: "inactive", label: "Inativos", order: 4 },
  ];
  const groups = new Map(buckets.map((bucket) => [bucket.key, { ...bucket, count: 0, items: [] }]));
  (items || []).forEach((item) => {
    if (!item) return;
    const key = !item.isActive ? "inactive" : (levelOf(item) || "nomin");
    const group = groups.get(key) || groups.get("nomin");
    group.items.push(item);
    group.count += 1;
  });
  return Array.from(groups.values())
    .filter((group) => group.count > 0)
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) =>
        String(left.name || "").localeCompare(String(right.name || ""), "pt-BR")),
    }))
    .sort((left, right) => left.order - right.order);
}

// Equipe: resumo e usuários agrupados por cargo.
function teamReorgSummary(users, roles) {
  const roleIds = new Set((users || []).map((user) => user?.role_id).filter(Boolean));
  return {
    users: (users || []).length,
    roles: (roles || []).length,
    rolesInUse: roleIds.size,
    withoutRole: (users || []).filter((user) => !user?.role_id).length,
  };
}

function groupTeamUsersForList(users, roleNameOf) {
  const groups = new Map();
  (users || []).forEach((user) => {
    if (!user) return;
    const label = roleNameOf(user) || "Sem cargo";
    const key = user.role_id || "sem-cargo";
    if (!groups.has(key)) groups.set(key, { key, label, count: 0, items: [] });
    const group = groups.get(key);
    group.items.push(user);
    group.count += 1;
  });
  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      items: group.items.slice().sort((left, right) =>
        String(left.full_name || "").localeCompare(String(right.full_name || ""), "pt-BR")),
    }))
    .sort((left, right) => (left.key === "sem-cargo") - (right.key === "sem-cargo")
      || left.label.localeCompare(right.label, "pt-BR"));
}

// --- Nova Visão geral (funções puras, testáveis) ---------------------------
// Agrupamento de atendimentos, prioridades por permissão e resumo de
// vencimentos da semana. Permissões mandam: sem finance.view, nenhum item
// financeiro entra nas prioridades nem nos blocos da tela inicial.

function homeBlocksForPermissions(permissions) {
  if (!permissions?.dashboard) return [];
  const blocks = [];
  if (permissions.orders) blocks.push("today");
  if (permissions.finance) blocks.push("money");
  if (permissions.orders || permissions.clients || permissions.stock || permissions.finance) {
    blocks.push("priorities");
  }
  if (permissions.orders) blocks.push("upcoming");
  if (permissions.orders || permissions.clients || permissions.catalog) blocks.push("registry");
  return blocks;
}

// items: atendimentos (sem orçamentos). Pendentes agrupados em atrasadas,
// hoje, amanhã e próximos dias (por data); `next` é o próximo compromisso
// depois de amanhã, para o estado vazio de hoje/amanhã.
function homeAppointmentGroups(items, today) {
  const pending = (items || [])
    .filter((item) => item && ["agendada", "andamento"].includes(item.status)
      && /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || "").slice(0, 10)))
    .slice()
    .sort((left, right) => String(left.date).localeCompare(String(right.date))
      || String(left.scheduledTime || "99:99").localeCompare(String(right.scheduledTime || "99:99"))
      || String(left.id || "").localeCompare(String(right.id || "")));
  const groups = { overdue: [], today: [], tomorrow: [], upcoming: [], next: null };
  const upcomingByDate = new Map();
  pending.forEach((item) => {
    const days = reorgDayDiff(item.date, today);
    if (days === null) return;
    if (days < 0) groups.overdue.push(item);
    else if (days === 0) groups.today.push(item);
    else if (days === 1) groups.tomorrow.push(item);
    else {
      if (!groups.next) groups.next = item;
      if (!upcomingByDate.has(item.date)) {
        upcomingByDate.set(item.date, { date: item.date, items: [] });
      }
      upcomingByDate.get(item.date).items.push(item);
    }
  });
  groups.upcoming = Array.from(upcomingByDate.values())
    .sort((left, right) => left.date.localeCompare(right.date));
  return groups;
}

// Critério único de "clientes a recuperar" (Visão geral e tela de
// Clientes): inativo aguardando contato/resposta. Status ausente conta
// como "nao_contatado", igual ao agrupamento da lista de inativos.
// `companies` limita o escopo (empresas acessíveis ou filtro da tela);
// sem escopo, conta todos os itens recebidos já filtrados.
function clientsRecoveryCount(items, companies) {
  const allowed = Array.isArray(companies) ? companies : null;
  return (items || []).filter((client) => client
    && !client.isActive
    && (!allowed || allowed.includes(client.company))
    && ["nao_contatado", "aguardando_resposta", "sem_resposta"]
      .includes(client.recoveryStatus || "nao_contatado")).length;
}

// counts: contagens já calculadas; permissions: permissões efetivas.
// Retorna só prioridades com quantidade > 0 e permissão correspondente.
function homePriorities(counts, permissions) {
  const items = [
    {
      key: "overdue-orders", permission: "orders", tone: "urgent", icon: "!",
      count: counts?.overdueOrders || 0,
      label: "Ordens atrasadas", detail: "Atendimentos pendentes fora da data",
    },
    {
      key: "due-overdue", permission: "finance", tone: "urgent", icon: "R$",
      count: counts?.dueOverdue || 0,
      label: "Contas vencidas", detail: "Vencimentos em aberto já passados",
    },
    {
      key: "due-soon", permission: "finance", tone: "soon", icon: "R$",
      count: counts?.dueSoon || 0,
      label: "Vence hoje ou amanhã", detail: "Contas a pagar e a receber",
    },
    {
      key: "quotes-expired", permission: "orders", tone: "urgent", icon: "…",
      count: counts?.quotesExpired || 0,
      label: "Orçamentos fora da validade", detail: "Propostas abertas vencidas",
    },
    {
      key: "quotes-pending", permission: "orders", tone: "info", icon: "…",
      count: counts?.quotesPending || 0,
      label: "Orçamentos aguardando aprovação", detail: "Propostas esperando retorno",
    },
    {
      key: "recovery", permission: "clients", tone: "soon", icon: "☎",
      count: counts?.recovery || 0,
      label: "Clientes a recuperar", detail: "Inativos aguardando contato",
    },
    {
      key: "stock-low", permission: "stock", tone: "urgent", icon: "▦",
      count: counts?.stockLow || 0,
      label: "Estoque no mínimo ou abaixo", detail: "Itens que precisam de reposição",
    },
    {
      key: "stock-near", permission: "stock", tone: "soon", icon: "▦",
      count: counts?.stockNear || 0,
      label: "Estoque próximo do mínimo", detail: "Até 30% acima do mínimo",
    },
  ];
  return items.filter((item) => item.count > 0 && permissions?.[item.permission]);
}

// entries: [{ kind: "payable"|"receivable", dueDate, balanceCents|null }]
// já convertidas para BRL (null = sem cotação, fora dos totais).
// Semana = vencendo de hoje até +6 dias; vencidas contam à parte.
function homeMoneySummary(entries, today) {
  const summary = {
    payableWeekCents: 0, payableWeekCount: 0,
    receivableWeekCents: 0, receivableWeekCount: 0,
    dueSoonCount: 0, dueOverdueCount: 0, nextDues: [],
  };
  const dated = (entries || [])
    .filter((entry) => entry && reorgDayDiff(entry.dueDate, today) !== null)
    .slice()
    .sort((left, right) => String(left.dueDate).localeCompare(String(right.dueDate)));
  dated.forEach((entry) => {
    const days = reorgDayDiff(entry.dueDate, today);
    if (days < 0) summary.dueOverdueCount += 1;
    if (days === 0 || days === 1) summary.dueSoonCount += 1;
    if (days >= 0 && days <= 6) {
      if (entry.kind === "payable") {
        summary.payableWeekCount += 1;
        if (Number.isFinite(entry.balanceCents)) summary.payableWeekCents += entry.balanceCents;
      } else {
        summary.receivableWeekCount += 1;
        if (Number.isFinite(entry.balanceCents)) summary.receivableWeekCents += entry.balanceCents;
      }
    }
  });
  summary.nextDues = dated.filter((entry) => reorgDayDiff(entry.dueDate, today) <= 7).slice(0, 4);
  return summary;
}

function companyWalletBalanceCentsBRL(company) {
  const exchangeRate = currentExchangeRate(company);
  let totalCents = 0;
  let unavailable = false;
  financialWallets.filter((wallet) => wallet.company === company).forEach((wallet) => {
    const balance = walletBalance(wallet);
    if (wallet.currency === "UYU" && balance !== 0 && !exchangeRate) {
      unavailable = true;
      return;
    }
    const converted = wallet.currency === "UYU" && balance === 0
      ? 0
      : amountInBRL(balance, wallet.currency, exchangeRate);
    if (converted === null) unavailable = true;
    else totalCents += Math.round(converted * 100);
  });
  return { totalCents, unavailable };
}

function openPayablesForCompany(company) {
  const paidByPayable = payablePaidCentsById();
  const today = todayDateValue();
  return demoAccountsPayable.flatMap((account) => {
    if (account.company !== company) return [];
    const paidCents = paidByPayable.get(account.id) || 0;
    const status = window.AceguaAccountsPayableRules.status(
      account, (paidCents / 100).toFixed(2), today,
    );
    if (!["pending", "partial", "overdue"].includes(status)) return [];
    const balanceCents = Math.max(0, Math.round(Number(account.amount) * 100) - paidCents);
    if (!balanceCents) return [];
    return [{
      id: account.id,
      description: account.description || "Conta a pagar",
      dueDate: account.dueDate,
      currency: account.currency || "BRL",
      balanceCents,
      status,
    }];
  }).sort((left, right) => left.dueDate.localeCompare(right.dueDate)
    || left.description.localeCompare(right.description));
}

function financeDueBadge(dueDate, today) {
  const due = String(dueDate || "").slice(0, 10);
  const reference = String(today || "").slice(0, 10);
  const days = Math.round(
    (new Date(`${due}T12:00:00Z`) - new Date(`${reference}T12:00:00Z`)) / 86400000,
  );
  const dateLabel = due ? formatDate(due) : "sem data";
  if (!Number.isFinite(days)) return { label: dateLabel, tone: "later" };
  if (days < 0) {
    return {
      label: `${days === -1 ? "vencida ontem" : `vencida há ${-days} dias`} · ${dateLabel}`,
      tone: "overdue",
    };
  }
  if (days === 0) return { label: `hoje · ${dateLabel}`, tone: "urgent" };
  if (days === 1) return { label: `amanhã · ${dateLabel}`, tone: "urgent" };
  if (days <= 7) return { label: `em ${days} dias · ${dateLabel}`, tone: "soon" };
  return { label: dateLabel, tone: "later" };
}

// Seletor segmentado de Contas (A pagar / A receber / Recorrências):
// mostra só a área escolhida, com contadores e resumo de urgência.
function updateFinanceAccountView() {
  document.querySelectorAll("[data-finance-account-view]").forEach((button) => {
    const isSelected = button.dataset.financeAccountView === activeFinanceAccountView;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  const payablesSection = document.querySelector("#demo-payables-section");
  const showPayables = activeFinanceAccountView === "payable"
    || activeFinanceAccountView === "recurrences";
  payablesSection.classList.toggle("finance-account-view-hidden", !showPayables);
  payablesSection.classList.toggle(
    "is-recurrences-only", activeFinanceAccountView === "recurrences",
  );
  const showReceivables = activeFinanceAccountView === "receivable";
  [elements.receivablesSection, elements.financialDeclarationsSection]
    .forEach((section) => {
      if (section) section.classList.toggle("finance-account-view-hidden", !showReceivables);
    });
  document.querySelectorAll(".finance-note[data-finance-tab-section=\"accounts\"]")
    .forEach((note) => note.classList.toggle("finance-account-view-hidden", !showReceivables));
}

function financeOpenPayableEntries() {
  const paidByPayable = payablePaidCentsById();
  const today = todayDateValue();
  return demoAccountsPayable.flatMap((account) => {
    if (!hasCompanyAccess(account.company)) return [];
    const paidCents = paidByPayable.get(account.id) || 0;
    const status = window.AceguaAccountsPayableRules.status(
      account, (paidCents / 100).toFixed(2), today,
    );
    const balanceCents = Math.max(0, Math.round(Number(account.amount) * 100) - paidCents);
    if (!["pending", "partial", "overdue"].includes(status) || !balanceCents) return [];
    const converted = amountInBRL(
      balanceCents / 100, account.currency || "BRL", currentExchangeRate(account.company),
    );
    return [{
      dueDate: account.dueDate,
      balanceCents: converted === null ? null : Math.round(converted * 100),
      unavailable: converted === null,
    }];
  });
}

function renderFinanceAccountsShell() {
  const summary = document.querySelector("#finance-accounts-summary");
  if (!summary) return;
  const today = todayDateValue();
  const payables = financeOpenPayableEntries();
  const receivables = accountsReceivable
    .filter((entry) => hasCompanyAccess(entry.company) && Number(entry.balanceDue) > 0)
    .map((entry) => ({
      dueDate: entry.dueDate,
      balanceCents: Math.round(Number(entry.balanceDue) * 100),
      unavailable: false,
    }));
  const recurrences = demoPayableRecurrences
    .filter((entry) => hasCompanyAccess(entry.company) && entry.status !== "cancelled");
  const setCount = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = String(value);
  };
  setCount("#finance-accounts-count-payable", payables.length);
  setCount("#finance-accounts-count-receivable", receivables.length);
  setCount("#finance-accounts-count-recurrences", recurrences.length);

  const urgencyCards = (entries, emptyLabel) => {
    const bucketOf = (entry) => financeDueBucket(entry.dueDate, today, true).key;
    const sum = (list) => list.reduce(
      (total, entry) => total + (entry.balanceCents || 0), 0,
    );
    const overdue = entries.filter((entry) => bucketOf(entry) === "overdue");
    const soon = entries.filter((entry) => ["today", "tomorrow"].includes(bucketOf(entry)));
    const next30 = entries.filter((entry) => {
      const days = Math.round(
        (new Date(`${String(entry.dueDate || "").slice(0, 10)}T12:00:00Z`)
          - new Date(`${today}T12:00:00Z`)) / 86400000,
      );
      return Number.isFinite(days) && days >= 0 && days <= 30;
    });
    const unavailable = entries.some((entry) => entry.unavailable);
    const card = (label, list, tone) => `<article class="finance-accounts-summary-card${tone ? ` is-${tone}` : ""}">
      <span>${label}</span>
      <strong>${escapeHtml(formatCurrency(sum(list) / 100))}</strong>
      <small>${list.length} ${list.length === 1 ? "conta" : "contas"}${unavailable ? " · parte em UYU sem cotação" : ""}</small>
    </article>`;
    if (!entries.length) {
      return `<article class="finance-accounts-summary-card is-empty"><span>${emptyLabel}</span><strong>${escapeHtml(formatCurrency(0))}</strong><small>Nada em aberto</small></article>`;
    }
    return card("Vencidas", overdue, overdue.length ? "overdue" : "")
      + card("Vence hoje ou amanhã", soon, soon.length ? "urgent" : "")
      + card("Próximos 30 dias", next30, "");
  };

  if (activeFinanceAccountView === "payable") {
    summary.innerHTML = urgencyCards(payables, "A pagar em aberto");
  } else if (activeFinanceAccountView === "receivable") {
    summary.innerHTML = urgencyCards(receivables, "A receber em aberto");
  } else {
    const active = recurrences.filter((entry) => entry.status === "active");
    const paused = recurrences.filter((entry) => entry.status === "paused");
    summary.innerHTML = `<article class="finance-accounts-summary-card"><span>Recorrências ativas</span><strong>${active.length}</strong><small>Geram ocorrências sob demanda</small></article>`
      + `<article class="finance-accounts-summary-card"><span>Pausadas</span><strong>${paused.length}</strong><small>Retome quando quiser</small></article>`
      + `<article class="finance-accounts-summary-card"><span>Contas a pagar em aberto</span><strong>${payables.length}</strong><small>Inclui ocorrências já geradas</small></article>`;
  }
  updateFinanceAccountView();
}

function renderFinanceOverviewHero() {
  const hero = document.querySelector("#finance-hero");
  if (!hero) return;
  const companies = accessibleFinancialCompanies();
  hero.hidden = !hasPermission("finance.view") || companies.length === 0;
  if (hero.hidden) return;
  if (!companies.includes(financeOverviewCompany)) {
    financeOverviewCompany = companies.includes(COMPANY_CENOURA_TECH)
      ? COMPANY_CENOURA_TECH : companies[0];
  }
  const company = financeOverviewCompany;
  const select = document.querySelector("#finance-overview-company");
  select.innerHTML = companies.map((entry) =>
    `<option value="${escapeHtml(entry)}">${escapeHtml(companyLabel(entry))}</option>`).join("");
  select.value = company;
  select.disabled = companies.length < 2;

  const today = todayDateValue();
  const balance = companyWalletBalanceCentsBRL(company);
  const payables = openPayablesForCompany(company);
  const exchangeRate = currentExchangeRate(company);
  let payableCents = 0;
  let payableUnavailable = false;
  payables.forEach((account) => {
    const converted = amountInBRL(account.balanceCents / 100, account.currency, exchangeRate);
    if (converted === null) payableUnavailable = true;
    else payableCents += Math.round(converted * 100);
  });
  const receivables = accountsReceivable.filter((entry) =>
    entry.company === company && Number(entry.balanceDue) > 0);
  const receivableCents = receivables.reduce(
    (total, entry) => total + Math.round(Number(entry.balanceDue) * 100), 0,
  );

  // Entradas: movimentações de receita recebida da empresa, convertidas
  // para BRL pelo snapshot de cotação de cada lançamento.
  let incomeUnavailable = 0;
  const incomeEntries = financialTransactions.flatMap((transaction) => {
    if (transaction.kind !== "receita" || transaction.payableReversalOf) return [];
    if (financeTransactionCompany(transaction) !== company) return [];
    const rate = transaction.fxSnapshotRate ? { rate: transaction.fxSnapshotRate } : null;
    const value = amountInBRL(transaction.amount, transaction.currency || "BRL", rate);
    if (value === null) {
      incomeUnavailable += 1;
      return [];
    }
    return [{ date: transaction.date, amountCents: Math.round(value * 100) }];
  });
  const buckets = weeklyIncomeBuckets(incomeEntries, today, 4);
  const currentWeek = buckets[buckets.length - 1];
  const previousWeek = buckets[buckets.length - 2];

  const setText = (selector, text) => { document.querySelector(selector).textContent = text; };
  setText("#finance-hero-balance", balance.unavailable
    ? "Indisponível" : formatCurrency(balance.totalCents / 100));
  setText("#finance-hero-balance-note", balance.unavailable
    ? "Configure a cotação para converter UYU"
    : `Total das carteiras · ${companyLabel(company)}`);
  setText("#finance-hero-week-income", formatCurrency(currentWeek.amountCents / 100));
  const weekRange = `${formatDate(currentWeek.start)} a ${formatDate(currentWeek.end)}`;
  let weekNote = weekRange;
  if (previousWeek && previousWeek.amountCents > 0) {
    const change = Math.round(
      ((currentWeek.amountCents - previousWeek.amountCents) / previousWeek.amountCents) * 100,
    );
    weekNote = `${weekRange} · ${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs. semana anterior`;
  }
  setText("#finance-hero-week-note", weekNote);
  setText("#finance-hero-payable", formatCurrency(payableCents / 100));
  setText("#finance-hero-payable-note", payables.length === 0
    ? "Nenhuma conta em aberto"
    : `${payables.length} ${payables.length === 1 ? "conta em aberto" : "contas em aberto"}${payableUnavailable ? " · parte em UYU sem cotação" : ""}`);
  setText("#finance-hero-receivable", formatCurrency(receivableCents / 100));
  setText("#finance-hero-receivable-note", receivables.length === 0
    ? "Nenhum saldo pendente"
    : `${receivables.length} ${receivables.length === 1 ? "saldo pendente" : "saldos pendentes"}`);

  const maxCents = Math.max(...buckets.map((bucket) => bucket.amountCents), 1);
  const chart = document.querySelector("#finance-week-chart");
  chart.innerHTML = buckets.map((bucket) => {
    const height = Math.max(3, Math.round((bucket.amountCents / maxCents) * 100));
    const label = bucket.isCurrent ? "Semana atual" : formatDate(bucket.start);
    return `<div class="finance-week-bar${bucket.isCurrent ? " is-current" : ""}">
      <strong>${escapeHtml(formatCurrency(bucket.amountCents / 100))}</strong>
      <div class="finance-week-bar-track"><span style="height:${height}%"></span></div>
      <small>${escapeHtml(label)}</small>
    </div>`;
  }).join("");
  chart.setAttribute("aria-label",
    `Entradas por semana: ${buckets.map((bucket) =>
      `${formatDate(bucket.start)} a ${formatDate(bucket.end)}: ${formatCurrency(bucket.amountCents / 100)}`).join("; ")}`);
  setText("#finance-week-chart-note", incomeUnavailable
    ? `${incomeUnavailable} ${incomeUnavailable === 1 ? "entrada em UYU ficou" : "entradas em UYU ficaram"} fora do gráfico por falta de cotação histórica.`
    : "Receitas recebidas registradas nas movimentações, convertidas para BRL.");

  const dueList = document.querySelector("#finance-hero-due-list");
  dueList.innerHTML = payables.slice(0, 5).map((account) => {
    const badge = financeDueBadge(account.dueDate, today);
    return `<li class="finance-hero-due-item">
      <div><strong>${escapeHtml(account.description)}</strong>
      <span class="finance-hero-due-badge is-${badge.tone}">${escapeHtml(badge.label)}</span></div>
      <strong class="finance-hero-due-amount">${escapeHtml(formatCurrency(account.balanceCents / 100, account.currency))}</strong>
    </li>`;
  }).join("");
  document.querySelector("#finance-hero-due-empty").hidden = payables.length > 0;

  const alert = document.querySelector("#finance-margin-alert");
  const margin = financeMarginAlert(balance.totalCents, payableCents);
  alert.hidden = balance.unavailable || payableUnavailable || !margin.show;
  if (!alert.hidden) {
    alert.textContent = margin.differenceCents >= 0
      ? `⚠️ Margem apertada: o saldo está apenas ${formatCurrency(margin.differenceCents / 100)} acima do total a pagar (${formatCurrency(payableCents / 100)}).`
      : `⚠️ Margem negativa: o saldo está ${formatCurrency(Math.abs(margin.differenceCents) / 100)} abaixo do total a pagar (${formatCurrency(payableCents / 100)}).`;
  }
}

function renderFinance() {
  updateFinanceTabs();
  renderFinanceOverviewHero();
  renderFinanceWallets();
  renderWalletHistory();
  renderDemoPayables();
  renderFinanceDueAlerts();
  renderCashFlow();
  renderFinancialReconciliation();
  renderFinancialPeriodClosures();
  renderFinancialReports();
  renderOrderMargins();
  const selectedMonth = elements.financeMonth.value;
  const selectedKind = elements.financeKindFilter.value || "todos";
  const monthTransactions = financialTransactions.filter((transaction) => !selectedMonth || transaction.date.startsWith(selectedMonth));
  const movementSearch = financeMovementSearch.trim().toLocaleLowerCase("pt-BR");
  const matchesMovementSearch = (transaction) => {
    if (!movementSearch) return true;
    const linkedOrder = orders.find((order) => order.id === transaction.serviceOrderId);
    const linkedClient = clients.find((client) => client.id === transaction.clientId);
    return [transaction.description, transaction.category,
      companyLabel(financeTransactionCompany(transaction)),
      linkedOrder?.client, linkedClient?.name]
      .some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(movementSearch));
  };
  const baseTransactions = monthTransactions.filter((transaction) =>
    hasCompanyAccess(financeTransactionCompany(transaction))
    && (elements.financeCompanyFilter.value === "todas" || financeTransactionCompany(transaction) === elements.financeCompanyFilter.value)
    && matchesMovementSearch(transaction));
  const visibleTransactions = baseTransactions.filter((transaction) =>
    selectedKind === "todos" || (transaction.payableReversalOf ? "despesa" : transaction.kind) === selectedKind);
  const overviewChartGroups = new Map();
  monthTransactions.filter((transaction) => hasCompanyAccess(financeTransactionCompany(transaction))
    && (elements.financeCompanyFilter.value === "todas"
      || financeTransactionCompany(transaction) === elements.financeCompanyFilter.value))
    .forEach((transaction) => {
      const company = financeTransactionCompany(transaction);
      const currency = transaction.currency || "BRL";
      const typeLabel = transaction.payableReversalOf ? "Estornos"
        : transaction.kind === "receita" ? "Receitas" : "Despesas";
      const key = `${company}|${currency}|${typeLabel}`;
      if (!overviewChartGroups.has(key)) {
        overviewChartGroups.set(key, {
          title: companyLabel(company), currency, subtitle: typeLabel,
          totalLabel: `Total de ${typeLabel.toLocaleLowerCase("pt-BR")}`, segments: [],
        });
      }
      const category = transaction.category || "Sem categoria";
      const segments = overviewChartGroups.get(key).segments;
      const segment = segments.find((entry) => entry.label === category);
      const amountCents = Math.round(Number(transaction.amount) * 100);
      if (segment) segment.valueCents += amountCents;
      else segments.push({ label: category, valueCents: amountCents });
    });
  renderFinancePieCharts(
    document.querySelector("#finance-overview-charts"),
    Array.from(overviewChartGroups.values()),
    "Ainda não há movimentações para montar os gráficos.",
  );
  const movementChartGroups = new Map();
  visibleTransactions.forEach((transaction) => {
    const company = financeTransactionCompany(transaction);
    const currency = transaction.currency || "BRL";
    const typeLabel = transaction.payableReversalOf ? "Estorno"
      : transaction.kind === "receita" ? "Receita" : "Despesa";
    const seriesLabel = typeLabel === "Receita" ? "Receitas" : typeLabel === "Despesa" ? "Despesas" : "Estornos";
    const key = `${company}|${currency}|${seriesLabel}`;
    if (!movementChartGroups.has(key)) {
      movementChartGroups.set(key, {
        title: companyLabel(company), currency, subtitle: seriesLabel,
        totalLabel: `Total de ${seriesLabel.toLocaleLowerCase("pt-BR")}`, segments: [],
      });
    }
    const category = transaction.category || "Sem categoria";
    const segments = movementChartGroups.get(key).segments;
    const segment = segments.find((entry) => entry.label === category);
    const amountCents = Math.round(Number(transaction.amount) * 100);
    if (segment) segment.valueCents += amountCents;
    else segments.push({ label: category, valueCents: amountCents });
  });
  renderFinancePieCharts(
    document.querySelector("#finance-movement-charts"),
    Array.from(movementChartGroups.values()),
    "Nenhum lançamento nos filtros selecionados.",
  );
  [COMPANY_CENOURA_TECH, COMPANY_ACEGUA_SECURITY].forEach((company) => {
    const summary = document.querySelector(`[data-company-summary="${company}"]`);
    summary.hidden = !hasCompanyAccess(company);
    if (!hasCompanyAccess(company)) return;
    summary.querySelector(".finance-company-period").textContent = selectedMonth
      ? `Resultado de ${selectedMonth.slice(5, 7)}/${selectedMonth.slice(0, 4)} (BRL)`
      : "Resultado de todos os períodos (BRL)";
    const companyTransactions = monthTransactions.filter((transaction) => financeTransactionCompany(transaction) === company);
    const totals = { receita: 0, despesa: 0 };
    const missingRate = { receita: false, despesa: false };
    companyTransactions.forEach((transaction) => {
      const rate = transaction.fxSnapshotRate ? { rate: transaction.fxSnapshotRate } : null;
      const value = amountInBRL(transaction.amount, transaction.currency || "BRL", rate);
      const kind = transaction.payableReversalOf ? "despesa" : transaction.kind;
      if (value === null) missingRate[kind] = true;
      else totals[kind] += Math.round(value * 100) * (transaction.payableReversalOf ? -1 : 1);
    });
    const prefix = company === COMPANY_CENOURA_TECH ? "Cenoura" : "Acegua";
    const incomeElement = elements[`finance${prefix}Income`];
    const expenseElement = elements[`finance${prefix}Expenses`];
    const balanceElement = elements[`finance${prefix}Balance`];
    const balanceCents = totals.receita - totals.despesa;
    incomeElement.textContent = missingRate.receita ? "Indisponível: cotação histórica ausente" : formatCurrency(totals.receita / 100);
    expenseElement.textContent = missingRate.despesa ? "Indisponível: cotação histórica ausente" : formatCurrency(totals.despesa / 100);
    balanceElement.textContent = missingRate.receita || missingRate.despesa
      ? "Indisponível: cotação histórica ausente" : formatCurrency(balanceCents / 100);
    balanceElement.classList.toggle("finance-balance-negative", !missingRate.receita && !missingRate.despesa && balanceCents < 0);
  });
  elements.financeTransactionCount.textContent = `${visibleTransactions.length} ${visibleTransactions.length === 1 ? "lançamento" : "lançamentos"} no período`;
  document.querySelectorAll("[data-finance-kind-chip]").forEach((chip) => {
    const isSelected = chip.dataset.financeKindChip === selectedKind;
    chip.classList.toggle("is-selected", isSelected);
    chip.setAttribute("aria-pressed", String(isSelected));
  });
  // Resumo do período (mês + empresa + busca; o chip de tipo não altera o
  // resumo). Valores em BRL pelo snapshot de cotação de cada lançamento.
  const toBRLCents = (transaction) => {
    const rate = transaction.fxSnapshotRate ? { rate: transaction.fxSnapshotRate } : null;
    const value = amountInBRL(transaction.amount, transaction.currency || "BRL", rate);
    return value === null ? null : Math.round(value * 100);
  };
  let summaryUnavailable = 0;
  const summaryEntries = baseTransactions.flatMap((transaction) => {
    const amountCents = toBRLCents(transaction);
    if (amountCents === null) { summaryUnavailable += 1; return []; }
    return [{
      kind: transaction.kind === "receita" && !transaction.payableReversalOf ? "income" : "expense",
      amountCents,
      reversal: Boolean(transaction.payableReversalOf),
    }];
  });
  const movementTotals = financeMovementTotals(summaryEntries);
  const periodLabel = selectedMonth
    ? `${FINANCE_MONTH_NAMES[Number(selectedMonth.slice(5, 7)) - 1]} de ${selectedMonth.slice(0, 4)}`
    : "Todos os períodos";
  document.querySelector("#finance-movement-summary").innerHTML = `
    <article class="finance-movement-summary-card is-income"><span>Entradas · ${escapeHtml(periodLabel)}</span><strong>${escapeHtml(formatCurrency(movementTotals.incomeCents / 100))}</strong><small>${movementTotals.incomeCount} ${movementTotals.incomeCount === 1 ? "lançamento" : "lançamentos"}</small></article>
    <article class="finance-movement-summary-card is-expense"><span>Saídas · ${escapeHtml(periodLabel)}</span><strong>${escapeHtml(formatCurrency(movementTotals.expenseCents / 100))}</strong><small>${movementTotals.expenseCount} ${movementTotals.expenseCount === 1 ? "lançamento" : "lançamentos"}</small></article>
    <article class="finance-movement-summary-card is-result"><span>Resultado · ${escapeHtml(periodLabel)}</span><strong class="${movementTotals.resultCents < 0 ? "is-negative" : ""}">${escapeHtml(formatCurrency(movementTotals.resultCents / 100))}</strong><small>${summaryUnavailable ? `${summaryUnavailable} lançamento(s) em UYU fora do resumo por falta de cotação histórica` : "Entradas menos saídas, em BRL"}</small></article>`;
  const movementCard = (transaction) => {
    const linkedOrder = hasPermission("orders.view")
      ? orders.find((order) => order.id === transaction.serviceOrderId)
      : null;
    const orderClientId = linkedOrder
      && linkedOrder.clientId
      && (!transaction.clientId || transaction.clientId === linkedOrder.clientId)
      ? linkedOrder.clientId
      : null;
    const orderLabel = linkedOrder
      ? ` · ${clientProfileLinkMarkup(orderClientId, linkedOrder.client)} · ${escapeHtml(linkedOrder.id)}`
      : "";
    const managedPosting = transaction.financialTransferId || transaction.payablePaymentId || transaction.payableReversalOf
      || transaction.id.startsWith("OS-DECL-")
      || transaction.id.startsWith("OS-PAY-");
    const actions = managedPosting
      ? '<span class="module-muted">Automático</span>'
      : [
        hasPermission("finance.edit") ? `<button class="row-action-text" type="button" data-edit-transaction="${escapeHtml(transaction.id)}">Editar</button>` : "",
        hasPermission("finance.delete") ? `<button class="row-action-text" type="button" data-delete-transaction="${escapeHtml(transaction.id)}">Excluir</button>` : "",
      ].filter(Boolean).join("");
    const isIncome = transaction.kind === "receita" && !transaction.payableReversalOf;
    const kindLabel = transaction.payableReversalOf ? "Estorno de despesa" : isIncome ? "Receita recebida" : "Despesa";
    const company = financeTransactionCompany(transaction);
    const wallet = financialWallets.find((entry) => entry.id === transaction.walletId);
    return `<article class="finance-movement-card">
      <span class="finance-movement-icon ${isIncome ? "is-income" : "is-expense"}" aria-hidden="true">${isIncome ? "↓" : "↑"}</span>
      <div class="finance-movement-main">
        <strong class="finance-description">${escapeHtml(transaction.description)}</strong>
        <small class="finance-category">${escapeHtml(transaction.category || "Sem categoria")} · ${escapeHtml(wallet ? wallet.name : "Sem carteira (registro antigo)")} · ${kindLabel}${orderLabel}</small>
      </div>
      <span class="finance-company-badge">${escapeHtml(companyLabel(company))}</span>
      <strong class="finance-movement-amount ${isIncome ? "is-income" : "is-expense"}">${isIncome ? "+" : "−"}${escapeHtml(formatCurrency(Number(transaction.amount), transaction.currency || "BRL"))}</strong>
      <div class="module-row-actions">${actions || '<span class="module-muted">—</span>'}</div>
    </article>`;
  };
  const groupedMovements = groupFinanceMovementsByDay(
    visibleTransactions.slice()
      .sort((left, right) => String(right.date).localeCompare(String(left.date)))
      .map((transaction) => {
        const cents = toBRLCents(transaction);
        const isIncome = transaction.kind === "receita" && !transaction.payableReversalOf;
        return {
          date: transaction.date,
          signedCents: cents === null ? null : cents * (isIncome || transaction.payableReversalOf ? 1 : -1),
          unavailable: cents === null,
          transaction,
        };
      }),
    todayDateValue(),
  );
  elements.financeTable.innerHTML = groupedMovements.map((group) => `
    <section class="finance-movement-day" aria-label="${escapeHtml(group.label)}">
      <header class="finance-group-heading">
        <h3>${escapeHtml(group.label)}</h3>
        <span>${group.count} ${group.count === 1 ? "lançamento" : "lançamentos"} · <strong class="${group.totalCents < 0 ? "is-expense" : "is-income"}">${group.totalCents < 0 ? "−" : "+"}${escapeHtml(formatCurrency(Math.abs(group.totalCents) / 100))}</strong>${group.items.some((item) => item.unavailable) ? " (parcial, sem cotação)" : ""}</span>
      </header>
      <div class="finance-movement-cards">${group.items.map((item) => movementCard(item.transaction)).join("")}</div>
    </section>`).join("");

  elements.financeEmpty.hidden = visibleTransactions.length > 0;
  elements.financeTableElement.hidden = visibleTransactions.length === 0;
  renderFinanceWalletOptions(elements.financeForm.elements.walletId.value);
  renderFinancialTransfers();
  renderFinancialWorkflow();
  renderFinanceAccountsShell();
  renderHomeMoney();
  renderHomePriorities();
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
    renderClientSelectors();
    const shouldUseOrderClient = selectedOrder.clientId
      && (!transaction || transaction.serviceOrderId !== selectedOrder.id);
    if (shouldUseOrderClient) {
      if (hasPermission("clients.view") && clients.some((client) => client.id === selectedOrder.clientId)) {
        const linked = clients.find((client) => client.id === selectedOrder.clientId);
        if (!Array.from(elements.financeClientSelect.options).some((option) => option.value === linked.id)) {
          elements.financeClientSelect.add(new Option(`${linked.name} (vínculo existente)`, linked.id));
        }
        elements.financeClientSelect.value = selectedOrder.clientId;
      }
      elements.financeClientSelect.disabled = true;
    } else {
      elements.financeClientSelect.disabled = false;
    }
    renderFinanceWalletOptions(elements.financeForm.elements.walletId.value);
    return;
  }
  elements.financeClientSelect.disabled = false;
  elements.financeCompanySelect.disabled = Boolean(
    transaction && transaction.serviceOrderId && !hasPermission("orders.view"),
  );
  renderFinanceWalletOptions(elements.financeForm.elements.walletId.value);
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
  form.elements.walletId.value = transaction ? transaction.walletId || "" : "";
  elements.financeCompanySelect.value = transaction ? financeTransactionCompany(transaction) : "";
  renderClientSelectors();
  renderFinanceWalletOptions(transaction ? transaction.walletId || "" : "");
  const linkedOrder = transaction
    ? orders.find((order) => order.id === transaction.serviceOrderId)
    : null;
  const selectedClientId = transaction ? transaction.clientId || "" : "";
  const historicalClient = clients.find((client) => client.id === selectedClientId);
  if (historicalClient && !Array.from(elements.financeClientSelect.options).some((option) => option.value === selectedClientId)) {
    elements.financeClientSelect.add(new Option(`${historicalClient.name} (vínculo existente)`, selectedClientId));
  }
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

function openFinanceWalletModal(wallet = null) {
  if (wallet ? !hasPermission("finance.edit") : !hasPermission("finance.create")) return;
  const form = elements.financeWalletForm;
  form.reset();
  form.elements.id.value = wallet ? wallet.id : "";
  form.elements.name.value = wallet ? wallet.name : "";
  form.elements.company.value = wallet ? wallet.company : "";
  form.elements.currency.value = wallet ? wallet.currency : "BRL";
  form.elements.kind.value = wallet ? wallet.kind || "" : "";
  form.elements.icon.value = wallet ? wallet.icon || "" : "";
  form.elements.color.value = wallet ? wallet.color || "#a40a10" : "#a40a10";
  form.elements.openingBalance.value = wallet ? Number(wallet.openingBalance).toFixed(2) : "0.00";
  form.elements.openingDate.value = wallet ? wallet.openingDate : todayDateValue();
  form.elements.description.value = wallet ? wallet.description || "" : "";
  document.querySelector("#finance-wallet-modal-title").textContent = wallet ? "Editar carteira" : "Nova carteira";
  form.querySelector('button[type="submit"]').textContent = wallet ? "Salvar alterações" : "Salvar carteira";
  elements.financeWalletModal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeFinanceWalletModal() {
  elements.financeWalletModal.hidden = true;
  elements.financeWalletForm.reset();
  document.body.style.overflow = "";
}

async function saveFinanceWallet(event) {
  event.preventDefault();
  const form = elements.financeWalletForm;
  const formData = new FormData(form);
  const existingId = String(formData.get("id") || "");
  const existing = financialWallets.find((wallet) => wallet.id === existingId);
  if (!hasPermission(existingId ? "finance.edit" : "finance.create")) {
    announce("Seu cargo não permite esta ação no financeiro.");
    return;
  }
  const company = String(formData.get("company") || "");
  const currency = String(formData.get("currency") || "");
  const openingBalance = Number(formData.get("openingBalance"));
  const openingDate = String(formData.get("openingDate") || "");
  const hasMovements = existing && financialTransactions.some((transaction) => transaction.walletId === existing.id);
  if (!isCompany(company) || !hasCompanyAccess(company)
    || !["BRL", "UYU"].includes(currency)
    || !Number.isFinite(openingBalance)
    || !/^\d{4}-\d{2}-\d{2}$/.test(openingDate)) {
    announce("Confira a empresa, a moeda, o saldo inicial e a data da carteira.");
    return;
  }
  if (existing && hasMovements && (
    company !== existing.company
    || currency !== existing.currency
    || openingBalance !== Number(existing.openingBalance)
    || openingDate !== existing.openingDate
  )) {
    announce("Empresa, moeda e saldo inicial não podem ser alterados após movimentações. Crie outra carteira ou ajuste o saldo por uma conciliação.");
    return;
  }
  const wallet = {
    id: existingId || nextRecordId(financialWallets, "WAL-"),
    company,
    name: String(formData.get("name") || "").trim(),
    description: String(formData.get("description") || "").trim(),
    kind: String(formData.get("kind") || "").trim(),
    currency,
    icon: String(formData.get("icon") || "").trim(),
    color: /^#[0-9a-f]{6}$/i.test(String(formData.get("color") || "")) ? String(formData.get("color")) : "#a40a10",
    openingBalance,
    openingDate,
    status: existing ? existing.status : "active",
    createdBy: existing ? existing.createdBy || null : currentAuthUser && currentAuthUser.id || null,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!wallet.name) {
    announce("Informe um nome para a carteira.");
    return;
  }
  const nextWallets = existing
    ? financialWallets.map((entry) => entry.id === existingId ? wallet : entry)
    : [...financialWallets, wallet];
  if (!await saveCollection(FINANCE_WALLETS_STORAGE_KEY, nextWallets, "a carteira financeira", {
    record: wallet,
    isUpdate: Boolean(existingId),
  })) return;
  financialWallets = nextWallets;
  closeFinanceWalletModal();
  renderFinance();
  announce(existing ? "Carteira atualizada." : "Carteira criada.");
}

async function registerFinanceExchangeRate(event) {
  event.preventDefault();
  if (!hasPermission("finance.edit")) {
    announce("Seu cargo não permite alterar cotações cambiais.");
    return;
  }
  const formData = new FormData(elements.financeExchangeRateForm);
  const company = String(formData.get("company") || "");
  const rateValue = Number(formData.get("rate"));
  const effectiveAt = String(formData.get("effectiveAt") || "");
  if (!isCompany(company) || !hasCompanyAccess(company)
    || !Number.isFinite(rateValue) || rateValue <= 0 || rateValue > 99999999.999999
    || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveAt)) {
    announce("Informe uma empresa autorizada, uma cotação positiva e uma data de vigência válida.");
    return;
  }
  const rate = {
    id: nextRecordId(financialExchangeRates, "FX-"),
    company,
    sourceCurrency: "BRL",
    targetCurrency: "UYU",
    rate: Number(rateValue.toFixed(6)),
    effectiveAt,
    createdBy: currentAuthUser && currentAuthUser.id || null,
    createdByName: currentActorName(),
    createdAt: new Date().toISOString(),
  };
  const nextRates = [...financialExchangeRates, rate];
  if (!await saveCollection(FINANCE_EXCHANGE_RATES_STORAGE_KEY, nextRates, "a cotação cambial", {
    record: rate,
  })) return;
  financialExchangeRates = nextRates;
  elements.financeExchangeRateForm.elements.rate.value = rate.rate.toFixed(6);
  renderFinance();
  announce("Nova cotação registrada. Os snapshots históricos dos lançamentos permanecem inalterados.");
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
  if (!image) {
    elements.catalogImagePreviewImage.removeAttribute("src");
    return;
  }
  if (isStoragePhotoRef(image)) {
    const path = storagePhotoPath(image);
    elements.catalogImagePreviewImage.src = catalogPhotoSignedUrlCache.get(path) || ORDER_PHOTO_PLACEHOLDER;
    if (isCloudEnvironment() && supabaseClient) {
      signedStoragePhotoUrl(CATALOG_PHOTO_BUCKET, catalogPhotoSignedUrlCache, path)
        .then((signedUrl) => {
          if (signedUrl && selectedCatalogImage === image) {
            elements.catalogImagePreviewImage.src = signedUrl;
          }
        });
    }
    return;
  }
  elements.catalogImagePreviewImage.src = image;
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
    form.elements.company.value = record ? record.company : "";
    form.elements.isActive.value = String(record ? record.isActive : true);
    form.elements.tracksStock.value = String(Boolean(record && record.tracksStock));
    form.elements.minimumStock.value = record && record.minimumStock != null ? String(record.minimumStock) : "";
    syncCatalogStockField(form);
    const canViewCatalogCost = hasPermission("finance.view");
    form.elements.costPrice.value = canViewCatalogCost ? Number(record && record.costPrice || 0).toFixed(2) : "0";
    form.elements.costPrice.disabled = !canViewCatalogCost;
    form.elements.costPrice.closest(".form-field").hidden = !canViewCatalogCost;
    renderCatalogOptions(form.elements.company.value);
  }
  if (modal === elements.clientModal) {
    form.elements.company.value = record ? record.company : "";
    form.elements.company.disabled = Boolean(record);
    form.elements.isActive.value = String(record ? record.isActive : true);
    form.elements.recoveryStatus.value = record ? record.recoveryStatus : "nao_contatado";
    syncClientRecoveryFields();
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
  form.elements.minimumStock.closest(".catalog-minimum-field").hidden = isService;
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
    : user ? (loginLabel && loginLabel !== displayName ? loginLabel : "Conta conectada") : "Neste dispositivo";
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
  clearStockWorkspace();
  setAccountMenuOpen(false);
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
  clearStockWorkspace();
  currentAuthUser = null;
  currentProfile = null;
  currentPermissions = new Set();
  currentCompanies = new Set(ALL_COMPANIES);
  orders = [];
  completionOverrides = [];
  clients = [];
  catalogItems = [];
  financialTransactions = [];
  financialWallets = [];
  financialExchangeRates = [];
  financialTransfers = [];
  demoAccountsPayable = [];
  demoPayablePayments = [];
  demoPayableRecurrences = [];
  demoPayableAudit = [];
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
  activeCatalogCompany = accessibleCompanies().length > 1 ? "all" : defaultCompany();
  activeTeamTab = "users";
  activeFinanceTab = "overview";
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
  document.querySelector("#period-close-month").value = currentMonthValue();
  document.querySelector("#reconciliation-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#reconciliation-to").value = todayDateValue();
  document.querySelector("#report-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#report-to").value = todayDateValue();
  document.querySelector("#margin-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#margin-to").value = todayDateValue();
  elements.financeKindFilter.value = "todos";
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

function readLocalRecords(key, snapshot) {
  const savedRecords = snapshot.get(key);
  if (!savedRecords) return [];
  const parsedRecords = JSON.parse(savedRecords);
  if (!Array.isArray(parsedRecords)) throw new Error("Os dados locais não estão no formato esperado.");
  return parsedRecords;
}

function hasImportableLocalData(snapshot) {
  return [
      STORAGE_KEY,
      CLIENT_STORAGE_KEY,
      CATALOG_STORAGE_KEY,
      FINANCE_STORAGE_KEY,
      FINANCE_WALLETS_STORAGE_KEY,
      FINANCE_EXCHANGE_RATES_STORAGE_KEY,
      FINANCIAL_DECLARATIONS_STORAGE_KEY,
      RECEIVABLES_STORAGE_KEY,
      RECEIVABLE_PAYMENTS_STORAGE_KEY,
      STOCK_MOVEMENTS_STORAGE_KEY,
      PURCHASE_LIST_STORAGE_KEY,
    ]
    .some((key) => readLocalRecords(key, snapshot).length > 0);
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
    estoque: "stock.view",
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
  syncNavSections();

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
  document.querySelector("#stock-open-catalog").hidden = !hasPermission("catalog.view");
  document.querySelector("#new-client-button").hidden = !hasPermission("clients.create");
  document.querySelector("#import-clients-button").hidden = !hasPermission("clients.create") || !hasPermission("clients.view");
  document.querySelector("#new-catalog-item-button").hidden = !hasPermission("catalog.create");
  elements.newFinanceButton.hidden = !hasPermission("finance.create");
  elements.newFinanceWallet.hidden = !hasPermission("finance.create");
  elements.financeExchangeRateForm.querySelectorAll("input, select, button").forEach((control) => {
    control.disabled = !hasPermission("finance.edit");
  });
  document.querySelector("#new-team-user-button").hidden = isDemoEnvironment() || !hasPermission("users.manage");
  document.querySelector("#new-role-button").hidden = !hasPermission("roles.manage");
  document.querySelector(".command-banner").hidden = !hasPermission("dashboard.view");
  document.querySelector(".orders-panel").hidden = !hasPermission("orders.view");
  renderHome();
  const importAllowed = !isDemoEnvironment()
    && ["orders.create", "clients.create", "catalog.create", "finance.create"].every(hasPermission);
  elements.importLocalData.hidden = !importAllowed
    || orders.length + clients.length + catalogItems.length + financialTransactions.length
      + financialWallets.length + financialExchangeRates.length + financialTransfers.length > 0;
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
    : "id,kind,description,category,amount,company,transaction_date,service_order_id,wallet_id,currency,financial_transfer_id,fx_snapshot_rate,fx_snapshot_effective_at,payable_payment_id,payable_reversal_of,payable_reversal_request_id,payable_fee";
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
  if (!["dashboard.view", "orders.view", "clients.view", "catalog.view", "stock.view", "finance.view", "team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission)) {
    throw new Error("Seu cargo ainda não tem acesso a nenhuma área do sistema.");
  }

  const [ordersResult, clientsResult, catalogResult, financeResult, walletsResult, ratesResult, transfersResult, completionOverridesResult, declarationsResult, receivablesResult, paymentsResult, payablesResult, payablePaymentsResult, payableRecurrencesResult, payableAuditResult, reconciliationsResult, closuresResult] = await Promise.all([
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
    hasPermission("finance.view")
      ? supabaseClient.from("financial_wallets").select("*").order("name", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("financial_exchange_rates").select("*").order("effective_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("financial_transfers").select("*").order("transferred_at", { ascending: false })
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
      ? supabaseClient.from("accounts_receivable_payments").select("id,receivable_id,wallet_id,amount,payment_date,payment_method,notes,reported_by_name,created_at").order("payment_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("accounts_payable").select("*").order("due_date", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("payable_payments").select("*").order("payment_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("payable_recurrences").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("payable_audit_log").select("*").order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("financial_reconciliations").select("*").order("period_start", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    hasPermission("finance.view")
      ? supabaseClient.from("financial_period_closures").select("*").order("period_start", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  const failedResult = [ordersResult, clientsResult, catalogResult, financeResult, walletsResult, ratesResult, transfersResult, completionOverridesResult, declarationsResult, receivablesResult, paymentsResult, payablesResult, payablePaymentsResult, payableRecurrencesResult, payableAuditResult, reconciliationsResult, closuresResult].find((result) => result.error);
  if (failedResult) throw failedResult.error;

  orders = ordersResult.data.map(orderFromCloud);
  completionOverrides = completionOverridesResult.data.map(completionOverrideFromCloud);
  clients = clientsResult.data.map((record) => collectionFromCloud(CLIENT_STORAGE_KEY, record));
  catalogItems = catalogResult.data.map((record) => collectionFromCloud(CATALOG_STORAGE_KEY, record));
  if (hasPermission("orders.view")) await loadServiceOrderItems();
  financialTransactions = financeResult.data
    .map((record) => collectionFromCloud(FINANCE_STORAGE_KEY, record))
    .map(normalizeFinanceTransaction);
  financialWallets = walletsResult.data.map((record) => collectionFromCloud(FINANCE_WALLETS_STORAGE_KEY, record));
  financialExchangeRates = ratesResult.data.map((record) => collectionFromCloud(FINANCE_EXCHANGE_RATES_STORAGE_KEY, record));
  financialTransfers = transfersResult.data.map(financialTransferFromCloud);
  financialDeclarations = declarationsResult.data.map(financialDeclarationFromCloud);
  accountsReceivable = receivablesResult.data.map(receivableFromCloud);
  receivablePayments = paymentsResult.data.map(receivablePaymentFromCloud);
  demoAccountsPayable = payablesResult.data.map(payableFromCloud);
  demoPayablePayments = payablePaymentsResult.data.map(payablePaymentFromCloud);
  demoPayableRecurrences = payableRecurrencesResult.data.map(payableRecurrenceFromCloud);
  demoPayableAudit = payableAuditResult.data.map(payableAuditFromCloud);
  financialReconciliations = reconciliationsResult.data
    .map((record) => collectionFromCloud(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, record));
  financialPeriodClosures = closuresResult.data
    .map((record) => collectionFromCloud(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, record));
  if (["team.view", "users.manage", "users.delete", "roles.manage", "roles.delete"].some(hasPermission)) await loadTeamData();
  applyPermissionsToInterface();
  loadStockAlerts();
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
  migrateCatalogPhotosToStorage();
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
  const [loadedOrders, loadedClients, loadedCatalog, loadedTransactions, loadedWallets, loadedExchangeRates, loadedTransfers, loadedDeclarations, loadedReceivables, loadedPayments, loadedOverrides, loadedPayables, loadedPayablePayments, loadedPayableRecurrences, loadedReconciliations, loadedClosures] = await Promise.all([
    can("orders.view")
      ? runDemoProviderOperation(() => provider.readOrders({ company: visibleCompanies }))
      : Promise.resolve([]),
    can("clients.view") ? read(CLIENT_STORAGE_KEY) : Promise.resolve([]),
    can("catalog.view") ? read(CATALOG_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCE_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCE_WALLETS_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCE_EXCHANGE_RATES_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCIAL_TRANSFERS_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCIAL_DECLARATIONS_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(RECEIVABLES_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(RECEIVABLE_PAYMENTS_STORAGE_KEY) : Promise.resolve([]),
    can("orders.view") ? read("completionOverrides") : Promise.resolve([]),
    can("finance.view") ? read("accountsPayable") : Promise.resolve([]),
    can("finance.view") ? read("payablePayments") : Promise.resolve([]),
    can("finance.view") ? read("payableRecurrences") : Promise.resolve([]),
    can("finance.view") ? read(FINANCIAL_RECONCILIATIONS_STORAGE_KEY) : Promise.resolve([]),
    can("finance.view") ? read(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY) : Promise.resolve([]),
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
    financialWallets: loadedWallets,
    financialExchangeRates: loadedExchangeRates,
    financialTransfers: loadedTransfers,
    financialDeclarations: loadedDeclarations,
    accountsReceivable: loadedReceivables,
    receivablePayments: loadedPayments,
    completionOverrides: loadedOverrides,
    accountsPayable: loadedPayables,
    payablePayments: loadedPayablePayments,
    payableRecurrences: loadedPayableRecurrences,
    financialReconciliations: loadedReconciliations,
    financialPeriodClosures: loadedClosures,
  };
}

function showDemoWorkspace(workspace) {
  clearStockWorkspace();
  document.querySelector("#demo-payable-form").hidden = true;
  document.querySelector("#demo-payable-payment-form").hidden = true;
  document.querySelector("#demo-payable-reversal-form").hidden = true;
  document.querySelector("#demo-payable-cancellation-form").hidden = true;
  document.querySelector("#demo-recurrence-action-form").hidden = true;
  document.querySelector("#demo-payable-history").textContent = "";
  currentAuthUser = null;
  currentProfile = workspace.profile;
  currentPermissions = workspace.permissions;
  currentCompanies = workspace.companies;
  demoViewCompany = workspace.viewCompany;
  demoProfiles = workspace.profiles;
  teamRoles = workspace.roles;
  teamUsers = workspace.teamUsers;
  orders = workspace.orders;
  clients = workspace.clients.map(normalizeClient);
  catalogItems = workspace.catalogItems;
  financialTransactions = workspace.financialTransactions;
  financialWallets = workspace.financialWallets;
  financialExchangeRates = workspace.financialExchangeRates;
  financialTransfers = workspace.financialTransfers;
  financialDeclarations = workspace.financialDeclarations;
  accountsReceivable = workspace.accountsReceivable;
  receivablePayments = workspace.receivablePayments;
  completionOverrides = workspace.completionOverrides;
  demoAccountsPayable = workspace.accountsPayable;
  demoPayablePayments = workspace.payablePayments;
  demoPayableRecurrences = workspace.payableRecurrences;
  financialReconciliations = workspace.financialReconciliations;
  financialPeriodClosures = workspace.financialPeriodClosures;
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
  loadStockAlerts();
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
  if (stockBusy || stockAttempt) {
    announce("Conclua ou descarte a tentativa de estoque antes de entrar no DEMO.");
    return;
  }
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
  if (stockBusy || stockAttempt) {
    elements.demoProfileSelect.value = currentProfileUserId();
    announce("Conclua ou descarte a tentativa de estoque antes de trocar de perfil.");
    return;
  }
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
  if (stockBusy || stockAttempt) {
    elements.demoCompanySelect.value = demoViewCompany || "all";
    announce("Conclua ou descarte a tentativa de estoque antes de trocar de empresa.");
    return;
  }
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
  if (stockBusy || stockAttempt) {
    announce("Conclua ou descarte a tentativa de estoque antes de sair do DEMO.");
    return;
  }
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
    weatherForecastError = "";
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
  document.querySelector("#period-close-month").value = currentMonthValue();
  document.querySelector("#reconciliation-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#reconciliation-to").value = todayDateValue();
  document.querySelector("#report-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#report-to").value = todayDateValue();
  document.querySelector("#margin-from").value = `${currentMonthValue()}-01`;
  document.querySelector("#margin-to").value = todayDateValue();
  elements.financeExchangeRateForm.elements.effectiveAt.value = todayDateValue();
  const config = window.ACEGUA_SUPABASE_CONFIG || {};
  const projectUrl = String(config.projectUrl || "").trim();
  const publishableKey = String(config.publishableKey || "").trim();

  if (!projectUrl && !publishableKey) {
    selectDataEnvironment(DATA_ENVIRONMENTS.LEGACY_LOCAL);
    try {
      legacySnapshot = await getLegacyStorage().read();
      orders = await loadOrders();
      clients = (await loadCollection(CLIENT_STORAGE_KEY, demoClients)).map(normalizeClient);
      catalogItems = (await loadCollection(CATALOG_STORAGE_KEY, demoCatalog)).map(normalizeCatalogItem);
      attachLocalQuoteItems();
      financialTransactions = (await loadCollection(FINANCE_STORAGE_KEY, [])).map(normalizeFinanceTransaction);
      financialWallets = await loadCollection(FINANCE_WALLETS_STORAGE_KEY, []);
      financialExchangeRates = await loadCollection(FINANCE_EXCHANGE_RATES_STORAGE_KEY, []);
      financialTransfers = await loadCollection(FINANCIAL_TRANSFERS_STORAGE_KEY, []);
      financialDeclarations = await loadCollection(FINANCIAL_DECLARATIONS_STORAGE_KEY, []);
      accountsReceivable = await loadCollection(RECEIVABLES_STORAGE_KEY, []);
      receivablePayments = await loadCollection(RECEIVABLE_PAYMENTS_STORAGE_KEY, []);
      demoAccountsPayable = await loadCollection(PAYABLES_STORAGE_KEY, []);
      demoPayablePayments = await loadCollection(PAYABLE_PAYMENTS_STORAGE_KEY, []);
      demoPayableRecurrences = await loadCollection(PAYABLE_RECURRENCES_STORAGE_KEY, []);
      financialReconciliations = await loadCollection(FINANCIAL_RECONCILIATIONS_STORAGE_KEY, []);
      financialPeriodClosures = await loadCollection(FINANCIAL_PERIOD_CLOSURES_STORAGE_KEY, []);
    } catch (error) {
      console.error("Não foi possível recuperar os dados locais.", error);
      showStartupError(`Não foi possível recuperar os dados locais. ${error.message || "Tente novamente."}`);
      return;
    }
    elements.financeMonth.value = currentMonthValue();
    renderAccountProfile();
    elements.dataModeLabel.textContent = "DADOS NESTE DISPOSITIVO";
    elements.cloudSignOut.hidden = true;
    elements.enterDemo.hidden = false;
    elements.exitDemo.hidden = true;
    elements.demoProfileSelect.hidden = true;
    elements.enterDemoAuth.hidden = true;
    elements.exportLocalData.hidden = false;
    syncCompanySelectors();
    applyPermissionsToInterface();
    loadStockAlerts();
    document.querySelector('.nav-link[data-page="equipe"]').hidden = true;
    syncNavSections();
    elements.importLocalData.hidden = true;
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
  form.elements.company.value = quote ? normalizeCompany(quote.company) : client ? client.company : "";
  renderClientSelectors();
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
    form.elements.scheduledTime.value = normalizeScheduledTime(quote.scheduledTime) || "";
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
  form.elements.company.value = order ? normalizeCompany(order.company) : client ? client.company : "";
  renderClientSelectors();
  prepareClientFields(form, order);
  if (client && clients.some((record) => record.id === client.id)) {
    form.elements.clientSelector.value = client.id;
    form.elements.clientSelector.dispatchEvent(new Event("change"));
  }
  form.elements.date.value = order ? order.date : daysFromToday(0);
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
          <img src="assets/images/acegua-logo-light.svg" alt="Acegua Security" />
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
  document.querySelector("#today-date").textContent = today.toLocaleUpperCase("pt-BR");
}

document.querySelectorAll(".filter-tab[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-tab[data-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
    const quotesPage = document.querySelector(".orders-panel").classList.contains("is-quotes-view");
    const hash = quotesPage
      ? activeFilter === "orcamento_pendente" ? "orcamentos/pendentes" : "orcamentos"
      : activeFilter === "todas" ? "ordens" : `ordens/${activeFilter}`;
    replaceLocationHash(hash);
    renderOrders();
  });
});

elements.search.addEventListener("input", renderOrders);
document.querySelector("#orders-summary")?.addEventListener("click", (event) => {
  const card = event.target.closest("[data-summary-filter]");
  if (!card) return;
  document.querySelector(`.filter-tab[data-filter="${card.dataset.summaryFilter}"]`)?.click();
});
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
  agendaSelectedDate = todayDateValue();
  agendaMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  renderAgenda();
});
document.querySelector("#agenda-show-all").addEventListener("click", () => {
  navigateToPage("agenda", document.querySelector('.nav-link[data-page="agenda"]'));
  replaceLocationHash("agenda");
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
window.setInterval(() => {
  if (!document.hidden) renderFinanceDueAlerts();
}, 30 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) renderFinanceDueAlerts();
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
document.querySelector("#agenda-summary")?.addEventListener("click", (event) => {
  const card = event.target.closest("[data-agenda-summary-date]");
  if (card) selectAgendaDate(card.dataset.agendaSummaryDate);
});
elements.agendaDayList.addEventListener("click", (event) => {
  const orderButton = event.target.closest("[data-agenda-order]");
  if (!orderButton) return;
  const order = orders.find((item) => item.id === orderButton.dataset.agendaOrder);
  if (order) openOrderDetails(order);
});
document.querySelectorAll("[data-dashboard-page]").forEach((shortcut) => {
  shortcut.addEventListener("click", (event) => {
    event.preventDefault();
    const page = shortcut.dataset.dashboardPage;
    const filter = shortcut.dataset.dashboardFilter;
    const todayOnly = shortcut.dataset.dashboardToday === "true";
    if (shortcut.classList.contains("stat-card") && page === "clientes") elements.clientSearch.value = "";
    if (shortcut.classList.contains("stat-card") && page === "catalogo") {
      activeCatalogFilter = "todos";
      activeCatalogStatus = "ativos";
      if (Array.from(elements.catalogCompanyFilter.options).some((option) => option.value === "all")) {
        activeCatalogCompany = "all";
        elements.catalogCompanyFilter.value = "all";
      }
      elements.catalogSearch.value = "";
      document.querySelectorAll("[data-catalog-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.catalogFilter === activeCatalogFilter));
      document.querySelectorAll("[data-catalog-status]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.catalogStatus === activeCatalogStatus));
    }
    if (!navigateToPage(page, document.querySelector(`.nav-link[data-page="${page}"]`), null, { filter, todayOnly })) return;
    const hash = todayOnly ? "agenda/hoje"
      : filter === "orcamento_pendente" ? "orcamentos/pendentes"
        : filter ? `${page}/${filter}` : page;
    replaceLocationHash(hash);
  });
});

// Nova Visão geral: cliques dos blocos (conteúdo dinâmico, delegação).
document.querySelector('.app-page[data-page="inicio"]').addEventListener("click", (event) => {
  const openButton = event.target.closest("[data-home-open-order]");
  if (openButton) {
    const order = orders.find((item) => item.id === openButton.dataset.homeOpenOrder);
    if (order && hasPermission("orders.view")) openOrderDetails(order);
    return;
  }
  const financeButton = event.target.closest("[data-home-finance]");
  if (financeButton) {
    if (!hasPermission("finance.view")) return;
    if (!navigateToPage("financeiro", document.querySelector('.nav-link[data-page="financeiro"]'))) return;
    replaceLocationHash("financeiro");
    if (financeButton.dataset.homeFinance === "overview") {
      activeFinanceTab = "overview";
      updateFinanceTabs();
      renderFinance();
    } else {
      openFinanceAccountSection(financeButton.dataset.homeFinance);
    }
    return;
  }
  const priorityButton = event.target.closest("[data-home-priority]");
  if (priorityButton) {
    const key = priorityButton.dataset.homePriority;
    if (key === "overdue-orders") {
      if (navigateToPage("ordens", null, null, { filter: "atrasadas" })) replaceLocationHash("ordens/atrasadas");
    } else if (key === "due-overdue" || key === "due-soon") {
      if (!hasPermission("finance.view")) return;
      if (navigateToPage("financeiro", null)) {
        replaceLocationHash("financeiro");
        openFinanceAccountSection("payable");
      }
    } else if (key === "quotes-expired" || key === "quotes-pending") {
      if (navigateToPage("orcamentos", null, null, { filter: "orcamento_pendente" })) replaceLocationHash("orcamentos/pendentes");
    } else if (key === "recovery") {
      activeClientStatus = "inactive";
      document.querySelectorAll("[data-client-status]").forEach((tab) =>
        tab.classList.toggle("is-selected", tab.dataset.clientStatus === "inactive"));
      if (navigateToPage("clientes", null)) {
        replaceLocationHash("clientes");
        renderClients();
      }
    } else if (key === "stock-low" || key === "stock-near") {
      if (navigateToPage("estoque", null)) replaceLocationHash("estoque");
    }
    return;
  }
  const navButton = event.target.closest("[data-home-nav]");
  if (navButton) {
    const page = navButton.dataset.homeNav;
    const filter = navButton.dataset.homeFilter;
    if (page === "catalogo") {
      activeCatalogFilter = "todos";
      activeCatalogStatus = "ativos";
      if (Array.from(elements.catalogCompanyFilter.options).some((option) => option.value === "all")) {
        activeCatalogCompany = "all";
        elements.catalogCompanyFilter.value = "all";
      }
      elements.catalogSearch.value = "";
    }
    if (page === "clientes") elements.clientSearch.value = "";
    if (!navigateToPage(page, null, null, { filter })) return;
    replaceLocationHash(filter ? `${page}/${filter}` : page);
    if (page === "clientes") renderClients();
    if (page === "catalogo") renderCatalog();
  }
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
  clientInput.addEventListener("focus", () => {
    const company = form.elements.company.value;
    document.querySelector("#client-options").innerHTML = clients
      .filter((client) => client.isActive && client.company === company && hasCompanyAccess(company))
      .map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("");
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
    scheduledTime: normalizeScheduledTime(formData.get("scheduledTime")),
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

  const quotesPageIsOpen = !document.querySelector(".orders-page").hidden && document.querySelector(".orders-panel").classList.contains("is-quotes-view");
  activeFilter = quotesPageIsOpen ? "orcamento" : "todas";
  document.querySelectorAll(".filter-tab[data-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
  if (!document.querySelector(".orders-page").hidden) replaceLocationHash(quotesPageIsOpen ? "orcamentos" : "ordens");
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
    document.querySelectorAll(".filter-tab[data-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
    if (!document.querySelector(".orders-page").hidden) replaceLocationHash(quotesPageIsOpen ? "orcamentos" : "ordens");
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
initOrderSignaturePad();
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
elements.addOrderMaterialButton.addEventListener("click", addUsedServiceOrderMaterial);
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
  const order = orders.find((entry) => entry.id === elements.orderDetailsForm.elements.id.value);
  if (!order) {
    announce("Esta ordem não está mais disponível. Atualize a página.");
    return;
  }
  const state = hasPermission("finance.view")
    ? window.AceguaFinancialWorkflows.orderPaymentState(order, financialDeclarations, accountsReceivable) : null;
  if (["pending", "partial"].includes(state)) {
    const declaration = financialDeclarations.find((entry) => entry.serviceOrderId === order.id
      && entry.company === order.company && entry.status === "approved");
    const receivable = declaration && accountsReceivable.find((entry) => entry.serviceOrderId === order.id
      && entry.company === order.company && String(entry.declarationId) === String(declaration.id));
    if (!receivable || !canConfirmFinancialEntries()) {
      announce("Não é possível registrar este pagamento com as permissões ou os dados disponíveis.");
      return;
    }
    closeOrderDetails();
    openReceivablePaymentModal(receivable.id);
    return;
  }
  if (state && state !== "unreported") {
    announce("A situação financeira já foi informada. Consulte o financeiro para mais detalhes.");
    return;
  }
  openFinancialClosureModal(order.id);
});
document.querySelector("#show-receivables").addEventListener("click", () => openFinanceAccountSection("receivable"));
document.querySelector("#show-payables").addEventListener("click", () => openFinanceAccountSection("payable"));
document.querySelector("#finance-due-notification-button").addEventListener("click", toggleFinanceDueNotifications);
document.querySelector("#finance-due-alert-groups").addEventListener("click", (event) => {
  const button = event.target.closest("[data-finance-due-open]");
  if (button) openFinanceAccountSection(button.dataset.financeDueOpen);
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
    walletId: String(form.elements.walletId.value || ""),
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

function navSectionVisible(visibleLinkCount) {
  return visibleLinkCount > 0;
}

function syncNavSections() {
  document.querySelectorAll("[data-nav-section]").forEach((section) => {
    const visible = [...section.querySelectorAll(".nav-link[data-page]")].filter((link) => !link.hidden).length;
    section.hidden = !navSectionVisible(visible);
  });
}

function setMobileMenuOpen(isOpen) {
  if (!isOpen) setAccountMenuOpen(false);
  elements.sidebar.classList.toggle("is-open", isOpen);
  elements.appShell.classList.toggle("is-menu-open", isOpen);
  elements.mobileMenu.setAttribute("aria-expanded", String(isOpen));
  elements.mobileMenu.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
}

function setAccountMenuOpen(isOpen) {
  if (isOpen) {
    const profile = currentProfile;
    document.querySelector("#account-menu-name").textContent = elements.accountName.textContent;
    document.querySelector("#account-menu-email").textContent = currentAuthUser && currentAuthUser.email
      || (isDemoEnvironment() && profile && profile.email) || elements.accountEmail.textContent;
    document.querySelector("#account-menu-role").textContent = profile && profile.roles && profile.roles.name
      ? `Perfil: ${profile.roles.name}` : (isCloudEnvironment() ? "Perfil indisponível" : isDemoEnvironment() ? "Perfil fictício" : "Neste dispositivo");
    document.querySelector("#account-menu-version").textContent = document.querySelector("#sidebar-version").textContent;
    document.querySelector("#account-change-password").hidden = !isCloudEnvironment() || !currentAuthUser;
  }
  elements.accountMenu.hidden = !isOpen;
  elements.accountMenuToggle.setAttribute("aria-expanded", String(isOpen));
}

function closeAccountPasswordModal() {
  if (elements.accountPasswordForm.querySelector('button[type="submit"]').disabled) return;
  elements.accountPasswordModal.hidden = true;
  elements.accountPasswordForm.reset();
  elements.accountPasswordError.hidden = true;
  document.body.style.overflow = "";
  (elements.accountMenuToggle.getClientRects().length ? elements.accountMenuToggle : elements.mobileMenu).focus();
}

elements.accountMenuToggle.addEventListener("click", () => {
  setAccountMenuOpen(elements.accountMenu.hidden);
});

document.querySelector("#account-change-password").addEventListener("click", () => {
  if (!isCloudEnvironment() || !supabaseClient || !currentAuthUser) return;
  setAccountMenuOpen(false);
  setMobileMenuOpen(false);
  elements.accountPasswordForm.reset();
  elements.accountPasswordError.hidden = true;
  elements.accountPasswordModal.hidden = false;
  document.body.style.overflow = "hidden";
  elements.accountPasswordForm.elements.password.focus();
});

["#account-password-close", "#account-password-cancel"].forEach((selector) => {
  document.querySelector(selector).addEventListener("click", closeAccountPasswordModal);
});
elements.accountPasswordModal.addEventListener("click", (event) => {
  if (event.target === elements.accountPasswordModal) closeAccountPasswordModal();
});
elements.accountPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isCloudEnvironment() || !supabaseClient || !currentAuthUser) {
    elements.accountPasswordError.textContent = "Sua sessão não está disponível. Entre novamente.";
    elements.accountPasswordError.hidden = false;
    return;
  }
  const password = elements.accountPasswordForm.elements.password.value;
  const confirmation = elements.accountPasswordForm.elements.passwordConfirmation.value;
  if (password.length < 8 || password.length > 72 || password !== confirmation) {
    elements.accountPasswordError.textContent = password !== confirmation
      ? "As senhas não coincidem." : "A senha deve ter entre 8 e 72 caracteres.";
    elements.accountPasswordError.hidden = false;
    return;
  }
  const submitButton = elements.accountPasswordForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  elements.accountPasswordError.hidden = true;
  try {
    const { error } = await supabaseClient.auth.updateUser({ password });
    if (error) throw error;
    submitButton.disabled = false;
    closeAccountPasswordModal();
    announce("Senha atualizada.");
  } catch (error) {
    console.error("Não foi possível alterar a senha.", error);
    elements.accountPasswordError.textContent = error.message || "Não foi possível alterar a senha. Tente novamente.";
    elements.accountPasswordError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});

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
  if (!elements.accountMenu.hidden && !elements.accountMenu.contains(event.target) && !elements.accountMenuToggle.contains(event.target)) {
    setAccountMenuOpen(false);
  }
  if (!elements.sidebar.classList.contains("is-open") || !(event.target instanceof Node)) return;
  if (!elements.sidebar.contains(event.target) && !elements.mobileMenu.contains(event.target)) {
    setMobileMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!elements.accountPasswordModal.hidden) {
    closeAccountPasswordModal();
  } else if (!elements.accountMenu.hidden) {
    setAccountMenuOpen(false);
    elements.accountMenuToggle.focus();
  } else {
    setMobileMenuOpen(false);
  }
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

elements.enterDemo.addEventListener("click", () => {
  setAccountMenuOpen(false);
  void enterDemoEnvironment();
});
elements.enterDemoAuth.addEventListener("click", enterDemoEnvironment);
elements.enterDemoStartup.addEventListener("click", enterDemoEnvironment);
elements.demoRetry.addEventListener("click", enterDemoEnvironment);
elements.exitDemo.addEventListener("click", () => {
  setAccountMenuOpen(false);
  void exitDemoEnvironment();
});
elements.demoProfileSelect.addEventListener("change", (event) => {
  void switchDemoProfile(event.target.value);
});
elements.demoCompanySelect.addEventListener("change", (event) => {
  void switchDemoCompany(event.target.value);
});

elements.cloudSignOut.addEventListener("click", async () => {
  if (!isCloudEnvironment()) return;
  if (!supabaseClient) return;
  if (stockBusy || stockAttempt) {
    announce("Conclua ou descarte a tentativa de estoque antes de sair da conta.");
    return;
  }
  setAccountMenuOpen(false);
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
    financialWallets,
    financialExchangeRates,
    financialTransfers,
    financialDeclarations,
    accountsReceivable,
    receivablePayments,
    accountsPayable: demoAccountsPayable,
    payablePayments: demoPayablePayments,
    payableRecurrences: demoPayableRecurrences,
    stockMovements: isLegacyLocalEnvironment()
      ? window.AceguaLegacyStock.parseList(legacySnapshot.get(STOCK_MOVEMENTS_STORAGE_KEY), "Histórico de estoque")
      : [],
    purchaseListItems: isLegacyLocalEnvironment() ? readLocalRecords(PURCHASE_LIST_STORAGE_KEY, legacySnapshot) : [],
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
  if (!Array.isArray(importedData.stockMovements || [])) throw new Error("O histórico de estoque da cópia é inválido.");
  if (!Array.isArray(importedData.purchaseListItems || [])) throw new Error("A lista de compras da cópia é inválida.");
  if (importedData.purchaseListItems && importedData.purchaseListItems.length) {
    throw new Error("A importação da lista de compras ainda não é suportada. Preserve o arquivo de cópia.");
  }
  if (importedData.stockMovements && importedData.stockMovements.length) {
    throw new Error("A importação de movimentações de estoque ainda não é suportada. Preserve o arquivo de cópia.");
  }
  if ([importedData.accountsPayable, importedData.payablePayments, importedData.payableRecurrences]
    .some((records) => Array.isArray(records) && records.length > 0)) {
    throw new Error("A importação inicial de contas a pagar, pagamentos e recorrências ainda não é suportada.");
  }
  const importedOrdersData = importedData.orders || [];
  const importedClients = importedData.clients || [];
  const importedCatalog = Array.isArray(importedData.catalogItems)
    ? importedData.catalogItems.map(normalizeCatalogItem)
    : importedData.catalogItems || [];
  const importedTransactions = importedData.financialTransactions || [];
  const importedWallets = importedData.financialWallets || [];
  const importedExchangeRates = importedData.financialExchangeRates || [];
  const importedTransfers = importedData.financialTransfers || [];
  const importedDeclarations = importedData.financialDeclarations || [];
  const importedReceivables = importedData.accountsReceivable || [];
  const importedReceivablePayments = importedData.receivablePayments || [];
  if (![importedOrdersData, importedClients, importedCatalog, importedTransactions, importedWallets, importedExchangeRates, importedTransfers, importedDeclarations, importedReceivables, importedReceivablePayments].every(Array.isArray)) {
    throw new Error("O arquivo não contém listas válidas de ordens, clientes, catálogo e movimentações financeiras.");
  }
  if (importedDeclarations.length || importedReceivables.length || importedReceivablePayments.length || importedTransfers.length) {
    throw new Error("O banco da equipe não importa declarações, contas a receber, pagamentos de saldo ou transferências. Preserve esses registros no arquivo de cópia e registre-os pelos fluxos financeiros apropriados antes de importar os demais dados.");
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
  if (!window.confirm(`Importar ${importedOrders.length} ordens, ${importedOrderItems.length} itens de OS, ${importedClients.length} clientes, ${importedCatalog.length} itens de catálogo, ${importedWallets.length} carteiras, ${importedExchangeRates.length} cotações e ${importedTransactions.length} movimentações financeiras para o banco da equipe?`)) return;

  if (importedClients.length) {
    const { error } = await supabaseClient.from("clients").insert(importedClients.map((record) => collectionToCloud(CLIENT_STORAGE_KEY, record)));
    if (error) throw error;
  }
  if (importedCatalog.length) {
    const { error } = await supabaseClient.from("catalog_items").insert(importedCatalog.map((record) => collectionToCloud(CATALOG_STORAGE_KEY, record)));
    if (error) throw error;
  }
  if (importedWallets.length) {
    const { error } = await supabaseClient.from("financial_wallets").insert(importedWallets.map((record) =>
      collectionToCloud(FINANCE_WALLETS_STORAGE_KEY, { ...record, createdBy: null })));
    if (error) throw error;
  }
  if (importedExchangeRates.length) {
    const { error } = await supabaseClient.from("financial_exchange_rates").insert(importedExchangeRates.map((record) =>
      collectionToCloud(FINANCE_EXCHANGE_RATES_STORAGE_KEY, { ...record, createdBy: null })));
    if (error) throw error;
  }
  if (importedOrders.length) {
    if (originalOrders.length) {
      await insertCloudOrders(originalOrders.map(orderToCloud));
    }
    if (convertedOrders.length) {
      await insertCloudOrders(convertedOrders.map(orderToCloud));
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
    const snapshot = await getLegacyStorage().read();
    if (hasImportableLocalData(snapshot)) {
      await importRecordsToCloud({
        orders: readLocalRecords(STORAGE_KEY, snapshot),
        clients: readLocalRecords(CLIENT_STORAGE_KEY, snapshot),
        catalogItems: readLocalRecords(CATALOG_STORAGE_KEY, snapshot),
        financialTransactions: readLocalRecords(FINANCE_STORAGE_KEY, snapshot),
        financialWallets: readLocalRecords(FINANCE_WALLETS_STORAGE_KEY, snapshot),
        financialExchangeRates: readLocalRecords(FINANCE_EXCHANGE_RATES_STORAGE_KEY, snapshot),
        financialTransfers: readLocalRecords(FINANCIAL_TRANSFERS_STORAGE_KEY, snapshot),
        financialDeclarations: readLocalRecords(FINANCIAL_DECLARATIONS_STORAGE_KEY, snapshot),
        accountsReceivable: readLocalRecords(RECEIVABLES_STORAGE_KEY, snapshot),
        receivablePayments: readLocalRecords(RECEIVABLE_PAYMENTS_STORAGE_KEY, snapshot),
        stockMovements: readLocalRecords(STOCK_MOVEMENTS_STORAGE_KEY, snapshot),
        purchaseListItems: readLocalRecords(PURCHASE_LIST_STORAGE_KEY, snapshot),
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

function navigateToPage(page, activeLink, clientId = null, options = {}) {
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
  if (page === "ordens" && ["andamento", "agendada", "atrasadas", "concluida"].includes(options.filter)) {
    activeFilter = options.filter;
  } else if (isQuotePage && options.filter === "orcamento_pendente") {
    activeFilter = options.filter;
  }
  agendaTodayOnly = page === "agenda" && options.todayOnly === true;
  if (agendaTodayOnly) {
    agendaSelectedDate = todayDateValue();
    agendaMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  }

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
  document.querySelectorAll(".filter-tab[data-filter]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === activeFilter));
  elements.search.value = "";
  if (["inicio", "ordens", "orcamentos"].includes(page)) renderOrders();
  if (page === "inicio") loadStockAlerts();
  if (page === "agenda") renderAgenda();
  if (["inicio", "agenda"].includes(page)) loadWeatherForecast();
  if (page === "financeiro") renderFinance();
  if (page === "estoque") {
    loadStockWorkspace();
    loadPurchaseList();
  }

  currentPage = page;
  const resolvedActiveLink = document.querySelector(`.nav-link[data-page="${page}"]`) || activeLink;
  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    const isActive = link === resolvedActiveLink;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const labels = { inicio: "Visão geral", ordens: "Ordens de serviço", agenda: "Agenda", orcamentos: "Orçamentos", clientes: "Clientes", catalogo: "Catálogo", estoque: "Estoque", equipe: "Equipe", financeiro: "Financeiro" };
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

function updateFinanceTabs() {
  const activeButton = document.querySelector(`[data-finance-tab-button="${activeFinanceTab}"]`);
  if (!activeButton) throw new Error(`A aba financeira "${activeFinanceTab}" não existe.`);

  document.querySelectorAll("[data-finance-tab-button]").forEach((button) => {
    const isSelected = button === activeButton;
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });
  document.querySelectorAll("[data-finance-tab-section]").forEach((section) => {
    section.classList.toggle("finance-tab-section-hidden", section.dataset.financeTabSection !== activeFinanceTab);
  });
  document.querySelector("#finance-tab-panel").setAttribute("aria-labelledby", activeButton.id);
  updateFinanceAccountView();
}

function openFinanceAccountSection(type) {
  activeFinanceTab = "accounts";
  activeFinanceAccountView = type === "payable" ? "payable" : "receivable";
  updateFinanceTabs();
  renderFinanceAccountsShell();
  const section = type === "payable"
    ? document.querySelector("#demo-payables-section")
    : elements.receivablesSection;
  section.scrollIntoView({ behavior: "smooth", block: "start" });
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
    "stock.view": ["stock.move"],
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
  const teamSummary = teamReorgSummary(userRows, visibleRoles);
  document.querySelector("#team-summary").innerHTML = `
    <article class="reorg-summary-card"><span>Usuários</span><strong>${teamSummary.users}</strong><small>Pessoas com acesso ao sistema</small></article>
    <article class="reorg-summary-card"><span>Cargos</span><strong>${teamSummary.roles}</strong><small>${teamSummary.rolesInUse} em uso pela equipe</small></article>
    <article class="reorg-summary-card${teamSummary.withoutRole ? " is-urgent" : ""}"><span>Sem cargo</span><strong>${teamSummary.withoutRole}</strong><small>${teamSummary.withoutRole ? "Precisam de um cargo atribuído" : "Todos com cargo atribuído"}</small></article>`;
  const teamUserRow = (user) => {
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
      canEdit ? `<button class="row-action-text reorg-primary-action" type="button" data-edit-team-user="${escapeHtml(user.user_id)}">Alterar acesso</button>` : "",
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
  };
  elements.teamUsersTable.innerHTML = groupTeamUsersForList(userRows, (user) => {
    const role = Array.isArray(user.roles) ? user.roles[0] : user.roles;
    return role && role.name ? role.name : "";
  }).map((group) => `
    <tr class="reorg-group-row"><td colspan="5">
      <div class="reorg-group-heading"><h3>${escapeHtml(group.label)}</h3>
      <span>${group.count} ${group.count === 1 ? "usuário" : "usuários"}</span></div>
    </td></tr>` + group.items.map(teamUserRow).join("")).join("");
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

document.querySelectorAll("[data-finance-tab-button]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFinanceTab = button.dataset.financeTabButton;
    updateFinanceTabs();
  });
});
document.querySelectorAll("[data-finance-account-view]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFinanceAccountView = button.dataset.financeAccountView;
    renderFinanceAccountsShell();
  });
});
document.querySelectorAll("[data-finance-kind-chip]").forEach((chip) => {
  chip.addEventListener("click", () => {
    elements.financeKindFilter.value = chip.dataset.financeKindChip;
    renderFinance();
  });
});
document.querySelector("#finance-movement-search").addEventListener("input", (event) => {
  financeMovementSearch = event.target.value;
  renderFinance();
});
document.querySelector("#new-finance-transaction-movements")
  .addEventListener("click", () => openFinanceModal());
document.querySelectorAll("[data-finance-analysis-target]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.financeAnalysisTarget)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      .filter((input) => !input.dataset.permission.startsWith("stock.") || input.checked)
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
    "stock.view": ["stock.move"],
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

const demoPayableForm = document.querySelector("#demo-payable-form");
const demoPayablePaymentForm = document.querySelector("#demo-payable-payment-form");
const demoPayableReversalForm = document.querySelector("#demo-payable-reversal-form");
const demoPayableCancellationForm = document.querySelector("#demo-payable-cancellation-form");
const demoRecurrenceActionForm = document.querySelector("#demo-recurrence-action-form");
const demoRecurrenceEditForm = document.querySelector("#demo-recurrence-edit-form");
let demoPayableEditSnapshot = null;
let demoPayableCancellationSnapshot = null;
function renderDemoPayableHistory(account) {
  const records = demoPayablePayments.filter((entry) => entry.payableId === account.id);
  document.querySelector("#demo-payable-history").innerHTML = `<h3>Histórico · ${escapeHtml(account.description)}</h3>`
    + demoPayableAudit.filter((entry) => entry.payableId === account.id).map((entry) =>
      `<p>${escapeHtml(formatDateTime(entry.createdAt))} · ${escapeHtml(entry.actorName)} · ${escapeHtml(entry.action)}${entry.reason ? ` · ${escapeHtml(entry.reason)}` : ""}</p>`,
    ).join("")
    + (account.cancelled ? `<p>Cancelado${account.cancelledAmount ? ` ${escapeHtml(formatCurrency(Number(account.cancelledAmount), account.currency))}` : ""} por ${escapeHtml(account.cancelledByName || "responsável não informado")}${account.cancelledAt ? ` · ${escapeHtml(formatDateTime(account.cancelledAt))}` : ""} · ${escapeHtml(account.cancellationReason || "justificativa não registrada")}</p>` : "")
    + ((account.history || []).map((item) =>
      `<p>${escapeHtml(formatDateTime(item.at))} · ${escapeHtml(item.by || "Responsável não informado")} · ${escapeHtml(item.action || "alteração")}${item.reason ? ` · ${escapeHtml(item.reason)}` : ""}</p>`,
    ).join(""))
    + (records.length ? records.map((entry) => {
      const reversal = financialTransactions.find((transaction) => transaction.payableReversalOf === entry.id);
      const reversalAudit = demoPayableAudit.find((record) => record.paymentId === entry.id && record.action === "payment_reversed");
      return `<p>${escapeHtml(formatDate(entry.paymentDate))} · principal ${escapeHtml(formatCurrency(Number(entry.principal), account.currency))} · pago ${escapeHtml(formatCurrency(Number(entry.walletAmount), entry.walletCurrency))} · tarifa ${escapeHtml(formatCurrency(Number(entry.fee), entry.walletCurrency))} · ${escapeHtml(entry.createdByName)}
        ${reversal ? `<br>Estornado em ${escapeHtml(formatDate(reversal.date))} por ${escapeHtml(reversalAudit ? reversalAudit.actorName : reversal.payableReversedByName || "Responsável não informado")} · ${escapeHtml(reversalAudit ? reversalAudit.reason : reversal.payableReversalReason || "Justificativa não informada")}. Tarifa mantida.`
          : hasPermission("finance.edit") ? `<button type="button" class="row-action-text" data-demo-payable-reverse="${escapeHtml(entry.id)}">Estornar</button>` : ""}</p>`;
    }).join("") : "<p>Nenhum pagamento registrado.</p>");
}
function updateDemoPayableSuppliers() {
  const company = demoPayableForm.elements.company.value;
  const suppliers = clients.filter((client) => client.isActive && client.company === company);
  const existingSupplier = demoPayableEditSnapshot && demoPayableEditSnapshot.company === company
    ? demoPayableEditSnapshot.supplierId : null;
  demoPayableForm.elements.supplierId.innerHTML = '<option value="">Sem fornecedor</option>' + suppliers.map((client) =>
    `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("")
    + (existingSupplier && !suppliers.some((client) => client.id === existingSupplier)
      ? `<option value="${escapeHtml(existingSupplier)}">Fornecedor vinculado indisponível</option>` : "");
}
document.querySelector("#demo-payable-new").addEventListener("click", () => {
  if (!hasPermission("finance.create")) return;
  demoPayableForm.reset();
  demoPayableEditSnapshot = null;
  demoPayableForm.elements.company.disabled = false;
  document.querySelector("#demo-payable-recurrence-field").hidden = false;
  document.querySelector("#demo-payable-recurrence-end-field").hidden = false;
  document.querySelector("#demo-payable-form-title").textContent = "Nova conta";
  demoPayableForm.querySelector('button[type="submit"]').textContent = "Cadastrar conta";
  demoPayableForm.elements.company.innerHTML = '<option value="">Selecione a empresa</option>' + payableCompanyScope().map((company) =>
    `<option value="${escapeHtml(company)}">${escapeHtml(companyLabel(company))}</option>`).join("");
  demoPayableForm.elements.company.value = "";
  demoPayableForm.elements.issueDate.value = todayDateValue();
  demoPayableForm.elements.dueDate.value = todayDateValue();
  updateDemoPayableSuppliers();
  demoPayableForm.hidden = false;
});
demoPayableForm.elements.company.addEventListener("change", updateDemoPayableSuppliers);
document.querySelector("#demo-payable-cancel").addEventListener("click", () => { demoPayableForm.hidden = true; });
document.querySelector("#demo-payable-payment-cancel").addEventListener("click", () => { demoPayablePaymentForm.hidden = true; });
demoPayableForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const isEdit = Boolean(demoPayableForm.elements.payableId.value);
  if (!hasPermission(isEdit ? "finance.edit" : "finance.create") || !demoPayableForm.reportValidity()) return;
  const form = demoPayableForm;
  const company = form.elements.company.value;
  if (!payableCompanyScope().includes(company)) {
    announce("Empresa fora do escopo atual.");
    return;
  }
  if (!isEdit && !form.elements.frequency.value && form.elements.recurrenceEnd.value) {
    announce("Selecione uma frequência para definir o fim da recorrência.");
    return;
  }
  const generation = demoGeneration;
  const account = {
    ...(isEdit && demoPayableEditSnapshot ? demoPayableEditSnapshot : {}),
    id: isEdit ? form.elements.payableId.value : newPayableRecordId("AP-", demoAccountsPayable), company,
    description: form.elements.description.value.trim(), category: form.elements.category.value.trim(),
    supplierId: form.elements.supplierId.value || null, currency: form.elements.currency.value,
    amount: form.elements.amount.value, issueDate: form.elements.issueDate.value, dueDate: form.elements.dueDate.value,
    documentNumber: form.elements.documentNumber.value.trim(), notes: form.elements.notes.value.trim(),
    status: isEdit && demoPayableEditSnapshot ? demoPayableEditSnapshot.status || "pending" : "pending",
    cancelled: false,
    createdByName: isEdit && demoPayableEditSnapshot ? demoPayableEditSnapshot.createdByName : currentActorName(),
    createdAt: isEdit && demoPayableEditSnapshot ? demoPayableEditSnapshot.createdAt : new Date().toISOString(),
  };
  if (!isEdit && !isDemoEnvironment()) {
    account.history = [{ action: "created", at: account.createdAt, by: currentActorName() }];
  }
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    if (isEdit) {
      if (!demoPayableEditSnapshot || demoPayableEditSnapshot.id !== account.id) throw new Error("A conta selecionada para edição não está disponível.");
      if (isDemoEnvironment()) {
        await runDemoProviderOperation(() => currentDataProvider().updatePendingPayable(demoPayableEditSnapshot,
          { ...account, updatedByName: currentActorName() }, { companyScope: demoCompanyScope() }));
      } else if (isCloudEnvironment()) {
        await callPayableRpc("update_account_payable", {
          p_id: account.id, p_company: account.company, p_description: account.description, p_category: account.category,
          p_supplier_id: account.supplierId, p_currency: account.currency, p_amount: account.amount,
          p_issue_date: account.issueDate, p_due_date: account.dueDate, p_document_number: account.documentNumber, p_notes: account.notes,
        });
      } else {
        const payments = activePayablePayments(account.id);
        const paid = payments.reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0);
        if (paid > Math.round(Number(account.amount) * 100)
          || (paid > 0 && demoPayableEditSnapshot.currency !== account.currency)) {
          throw new Error("O valor editado não pode ser inferior aos pagamentos preservados nem alterar a moeda.");
        }
        account.history = [...(demoPayableEditSnapshot.history || []), {
          action: "updated", at: new Date().toISOString(), by: currentActorName(),
          before: demoPayableEditSnapshot, after: { ...account },
        }];
        const nextAccounts = demoAccountsPayable.map((entry) => entry.id === account.id ? account : entry);
        await persistLocalWorkflowCollections({ [PAYABLES_STORAGE_KEY]: nextAccounts });
        demoAccountsPayable = nextAccounts;
      }
    } else if (form.elements.frequency.value) {
      const recurrence = {
        ...account, id: newPayableRecordId("APR-", demoPayableRecurrences), frequency: form.elements.frequency.value,
        startDate: account.dueDate, endDate: form.elements.recurrenceEnd.value || null, nextIndex: 1,
        status: "active", history: [], createdByName: currentActorName(), createdAt: new Date().toISOString(),
      };
      account.recurrenceId = recurrence.id;
      account.recurrenceIndex = 0;
      account.recurrenceDate = account.dueDate;
      if (isDemoEnvironment()) {
        await runDemoProviderOperation(() => currentDataProvider().createPayableRecurrence({
          ...account, id: recurrence.id, firstAccountId: account.id, frequency: recurrence.frequency,
          startDate: recurrence.startDate, endDate: recurrence.endDate,
        }, { companyScope: demoCompanyScope() }));
      } else if (isCloudEnvironment()) {
        await callPayableRpc("create_payable_recurrence", {
          p_id: recurrence.id, p_first_account_id: account.id, p_company: company,
          p_description: account.description, p_category: account.category, p_supplier_id: account.supplierId,
          p_currency: account.currency, p_amount: account.amount, p_issue_date: account.issueDate,
          p_start_date: recurrence.startDate, p_end_date: recurrence.endDate,
          p_document_number: account.documentNumber, p_notes: account.notes, p_frequency: recurrence.frequency,
        });
      } else {
        await persistLocalWorkflowCollections({
          [PAYABLES_STORAGE_KEY]: [...demoAccountsPayable, account],
          [PAYABLE_RECURRENCES_STORAGE_KEY]: [...demoPayableRecurrences, recurrence],
        });
        demoAccountsPayable = [...demoAccountsPayable, account];
        demoPayableRecurrences = [...demoPayableRecurrences, recurrence];
      }
    } else if (isDemoEnvironment()) {
      if (!await saveCollection("accountsPayable", [...demoAccountsPayable, account], "a conta", { record: account, isUpdate: false })) return;
    } else if (isCloudEnvironment()) {
      await callPayableRpc("create_account_payable", {
        p_id: account.id, p_company: company, p_description: account.description, p_category: account.category,
        p_supplier_id: account.supplierId, p_currency: account.currency, p_amount: account.amount,
        p_issue_date: account.issueDate, p_due_date: account.dueDate,
        p_document_number: account.documentNumber, p_notes: account.notes,
      });
    } else {
      await persistLocalWorkflowCollections({ [PAYABLES_STORAGE_KEY]: [...demoAccountsPayable, account] });
      demoAccountsPayable = [...demoAccountsPayable, account];
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) {
      announce(isEdit ? "Conta atualizada; pagamentos anteriores foram preservados." : "Conta cadastrada; nenhuma saída foi registrada.");
    }
  } catch (error) {
    console.error("Não foi possível atualizar as contas fictícias.", error);
    announce(saved ? "Conta salva, mas não foi possível atualizar a lista. Recarregue a página." : error.message || "Não foi possível atualizar as contas.");
  } finally {
    submit.disabled = false;
  }
});
document.querySelector("#demo-payable-list").addEventListener("click", (event) => {
  const pay = event.target.closest("[data-demo-payable-pay]");
  const history = event.target.closest("[data-demo-payable-history]");
  const edit = event.target.closest("[data-demo-payable-edit]");
  const cancel = event.target.closest("[data-demo-payable-cancel-account]");
  const accountId = pay ? pay.dataset.demoPayablePay : history ? history.dataset.demoPayableHistory
    : edit ? edit.dataset.demoPayableEdit : cancel && cancel.dataset.demoPayableCancelAccount;
  const account = demoAccountsPayable.find((entry) => entry.id === accountId);
  if (!account || !hasPermission("finance.view") || !hasCompanyAccess(account.company)) return;
  if (history) {
    demoPayableReversalForm.hidden = true;
    renderDemoPayableHistory(account);
    return;
  }
  if (edit && hasPermission("finance.edit")) {
    demoPayableForm.reset();
    demoPayableEditSnapshot = { ...account };
    demoPayableForm.elements.payableId.value = account.id;
    demoPayableForm.elements.company.innerHTML = `<option value="${escapeHtml(account.company)}">${escapeHtml(companyLabel(account.company))}</option>`;
    demoPayableForm.elements.company.disabled = true;
    document.querySelector("#demo-payable-recurrence-field").hidden = true;
    document.querySelector("#demo-payable-recurrence-end-field").hidden = true;
    ["description", "category", "currency", "amount", "issueDate", "dueDate", "documentNumber", "notes"].forEach((name) => {
      demoPayableForm.elements[name].value = account[name] || "";
    });
    updateDemoPayableSuppliers();
    demoPayableForm.elements.supplierId.value = account.supplierId || "";
    document.querySelector("#demo-payable-form-title").textContent = "Editar conta pendente";
    demoPayableForm.querySelector('button[type="submit"]').textContent = "Salvar alterações";
    demoPayableForm.hidden = false;
    return;
  }
  if (cancel && hasPermission("finance.edit")) {
    demoPayableCancellationForm.reset();
    demoPayableCancellationSnapshot = {
      account: { ...account },
      paidCents: activePayablePayments(account.id)
        .reduce((sum, payment) => sum + Math.round(Number(payment.principal) * 100), 0),
    };
    demoPayableCancellationForm.elements.payableId.value = account.id;
    demoPayableCancellationForm.hidden = false;
    return;
  }
  if (!pay || !hasPermission("finance.create")) return;
  demoPayablePaymentForm.reset();
  demoPayablePaymentForm.elements.payableId.value = account.id;
  demoPayablePaymentForm.elements.requestId.value = isDemoEnvironment()
    ? currentDataProvider().generateId("request") : createRequestUuid();
  demoPayablePaymentForm.elements.paymentDate.value = todayDateValue();
  demoPayablePaymentForm.elements.interest.value = "0";
  demoPayablePaymentForm.elements.discount.value = "0";
  demoPayablePaymentForm.elements.fee.value = "0";
  demoPayablePaymentForm.elements.walletId.innerHTML = '<option value="">Selecione</option>' + financialWallets
    .filter((wallet) => wallet.company === account.company && wallet.status === "active")
    .map((wallet) => `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)} · ${escapeHtml(wallet.currency)}</option>`).join("");
  document.querySelector("#demo-payable-payment-description").textContent = `${account.description} · moeda da conta ${account.currency}`;
  demoPayablePaymentForm.hidden = false;
});
document.querySelector("#demo-recurrences-list").addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-recurrence-edit-scope]");
  if (editButton) {
    if (!hasPermission("finance.edit")) return;
    const recurrence = demoPayableRecurrences.find((entry) => entry.id === editButton.dataset.recurrenceId);
    if (!recurrence || !payableCompanyScope().includes(recurrence.company) || recurrence.status === "cancelled") return;
    const occurrences = editablePayableOccurrences(recurrence, payablePaidCentsById());
    if (!occurrences.length) {
      announce("Não há ocorrências futuras pendentes para editar.");
      return;
    }
    const seed = occurrences[0];
    demoRecurrenceEditForm.reset();
    demoRecurrenceEditForm.elements.recurrenceId.value = recurrence.id;
    demoRecurrenceEditForm.elements.scope.value = editButton.dataset.recurrenceEditScope;
    demoRecurrenceEditForm.elements.description.value = seed.description;
    demoRecurrenceEditForm.elements.category.value = seed.category;
    demoRecurrenceEditForm.elements.amount.value = seed.amount;
    demoRecurrenceEditForm.elements.documentNumber.value = seed.documentNumber || "";
    demoRecurrenceEditForm.elements.notes.value = seed.notes || "";
    demoRecurrenceEditForm.elements.supplierId.innerHTML = '<option value="">Sem fornecedor</option>' + clients.filter((client) => client.company === seed.company && (client.isActive || client.id === seed.supplierId))
      .map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("");
    demoRecurrenceEditForm.elements.supplierId.value = seed.supplierId || "";
    document.querySelector("#demo-recurrence-edit-title").textContent = editButton.dataset.recurrenceEditScope === "next"
      ? `Editar próxima ocorrência · ${recurrence.description}`
      : `Editar ocorrências futuras · ${recurrence.description}`;
    demoRecurrenceActionForm.hidden = true;
    demoRecurrenceEditForm.hidden = false;
    return;
  }
  const button = event.target.closest("[data-recurrence-action]");
  if (!button) return;
  const action = button.dataset.recurrenceAction;
  if (!hasPermission(action === "generate" ? "finance.create" : "finance.edit")) return;
  const recurrence = demoPayableRecurrences.find((entry) => entry.id === button.dataset.recurrenceId);
  if (!recurrence || !payableCompanyScope().includes(recurrence.company)) return;
  demoRecurrenceActionForm.reset();
  demoRecurrenceActionForm.elements.recurrenceId.value = recurrence.id;
  demoRecurrenceActionForm.elements.action.value = action;
  const generate = action === "generate";
  document.querySelector("#demo-recurrence-action-title").textContent = `${generate ? "Gerar ocorrências" : "Alterar situação"} · ${recurrence.description}`;
  document.querySelector("#demo-recurrence-through-field").hidden = !generate;
  document.querySelector("#demo-recurrence-reason-field").hidden = generate;
  demoRecurrenceActionForm.elements.throughDate.required = generate;
  demoRecurrenceActionForm.elements.reason.required = !generate;
  demoRecurrenceActionForm.elements.throughDate.value = todayDateValue();
  demoRecurrenceActionForm.hidden = false;
});
document.querySelector("#demo-recurrence-action-close").addEventListener("click", () => { demoRecurrenceActionForm.hidden = true; });
document.querySelector("#demo-recurrence-edit-close").addEventListener("click", () => { demoRecurrenceEditForm.hidden = true; });
demoRecurrenceEditForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasPermission("finance.edit") || !demoRecurrenceEditForm.reportValidity()) return;
  const form = demoRecurrenceEditForm;
  const recurrence = demoPayableRecurrences.find((entry) => entry.id === form.elements.recurrenceId.value);
  if (!recurrence || recurrence.status === "cancelled" || !payableCompanyScope().includes(recurrence.company)) {
    announce("Recorrência fora do escopo atual.");
    return;
  }
  const input = {
    recurrenceId: recurrence.id,
    company: recurrence.company,
    scope: form.elements.scope.value,
    description: form.elements.description.value.trim(),
    category: form.elements.category.value.trim(),
    amount: form.elements.amount.value,
    supplierId: form.elements.supplierId.value || null,
    documentNumber: form.elements.documentNumber.value.trim(),
    notes: form.elements.notes.value.trim(),
    todayDate: todayDateValue(),
    createdByName: currentActorName(),
  };
  const generation = demoGeneration;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    let result;
    if (isDemoEnvironment()) {
      result = await runDemoProviderOperation(() => currentDataProvider()
        .editPayableRecurrenceOccurrences(input, { companyScope: demoCompanyScope() }));
    } else if (isCloudEnvironment()) {
      result = await callPayableRpc("edit_payable_recurrence_occurrences", {
        p_recurrence_id: input.recurrenceId,
        p_company: input.company,
        p_scope: input.scope,
        p_description: input.description,
        p_category: input.category,
        p_amount: input.amount,
        p_supplier_id: input.supplierId,
        p_document_number: input.documentNumber,
        p_notes: input.notes,
      });
    } else {
      const occurrences = editablePayableOccurrences(recurrence, payablePaidCentsById());
      const targets = input.scope === "next" ? occurrences.slice(0, 1) : occurrences;
      if (!targets.length) throw new Error("Nenhuma ocorrência futura pendente pode ser editada.");
      const fields = ["description", "category", "amount", "supplierId", "documentNumber", "notes"];
      const snapshots = targets.map((account) => ({
        id: account.id,
        ...Object.fromEntries(fields.map((field) => [field, account[field] == null ? null : account[field]])),
      }));
      const updatedAccounts = demoAccountsPayable.map((account) => targets.some((target) => target.id === account.id)
        ? { ...account, description: input.description, category: input.category, amount: input.amount,
          supplierId: input.supplierId, documentNumber: input.documentNumber, notes: input.notes }
        : account);
      const updatedRecurrence = {
        ...recurrence,
        history: [...(recurrence.history || []), {
          action: "occurrences_edited", scope: input.scope, count: targets.length,
          by: input.createdByName, at: new Date().toISOString(), before: snapshots,
          after: updatedAccounts.filter((account) => targets.some((target) => target.id === account.id))
            .map((account) => ({ id: account.id, ...Object.fromEntries(fields.map((field) =>
              [field, account[field] == null ? null : account[field]])) })),
        }],
      };
      await persistLocalWorkflowCollections({
        [PAYABLES_STORAGE_KEY]: updatedAccounts,
        [PAYABLE_RECURRENCES_STORAGE_KEY]: demoPayableRecurrences.map((entry) =>
          entry.id === updatedRecurrence.id ? updatedRecurrence : entry),
      });
      demoAccountsPayable = updatedAccounts;
      demoPayableRecurrences = demoPayableRecurrences.map((entry) =>
        entry.id === updatedRecurrence.id ? updatedRecurrence : entry);
      result = { updated: targets.length };
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) announce(`${result.updated} ocorrência(s) futura(s) atualizada(s).`);
  } catch (error) {
    console.error("Não foi possível editar as ocorrências futuras.", error);
    announce(saved ? "Alteração salva, mas não foi possível atualizar a lista. Recarregue a página."
      : error.message || "Não foi possível editar as ocorrências.");
  } finally {
    submit.disabled = false;
  }
});
demoRecurrenceActionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = demoRecurrenceActionForm;
  const action = form.elements.action.value;
  if (!hasPermission(action === "generate" ? "finance.create" : "finance.edit") || !form.reportValidity()) return;
  const recurrence = demoPayableRecurrences.find((entry) => entry.id === form.elements.recurrenceId.value);
  if (!recurrence || !payableCompanyScope().includes(recurrence.company)) {
    announce("Recorrência fora do escopo atual.");
    return;
  }
  const generation = demoGeneration;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    let result;
    if (isDemoEnvironment()) {
      result = await runDemoProviderOperation(() => action === "generate"
        ? currentDataProvider().generatePayableOccurrences({
          recurrenceId: recurrence.id, company: recurrence.company, throughDate: form.elements.throughDate.value, createdByName: currentActorName(),
        }, { companyScope: demoCompanyScope() })
        : currentDataProvider().setPayableRecurrenceStatus({
          recurrenceId: recurrence.id, company: recurrence.company, status: action, expectedStatus: recurrence.status,
          reason: form.elements.reason.value, createdByName: currentActorName(),
        }, { companyScope: demoCompanyScope() }));
    } else if (isCloudEnvironment()) {
      result = action === "generate"
        ? await callPayableRpc("generate_payable_occurrences", {
          p_recurrence_id: recurrence.id, p_company: recurrence.company, p_through_date: form.elements.throughDate.value,
        })
        : await callPayableRpc("set_payable_recurrence_status", {
          p_recurrence_id: recurrence.id, p_company: recurrence.company, p_status: action,
          p_expected_status: recurrence.status, p_reason: form.elements.reason.value,
        });
    } else if (action === "generate") {
      const accounts = [...demoAccountsPayable];
      const updated = { ...recurrence };
      let count = 0;
      let iterations = 0;
      while (updated.nextIndex < 12000) {
        const dueDate = window.AceguaAccountsPayableRules.occurrenceDate(updated.startDate, updated.frequency, updated.nextIndex);
        if (dueDate > form.elements.throughDate.value || (updated.endDate && dueDate > updated.endDate)) break;
        if (iterations >= 500) throw new Error("Gere no máximo 500 ocorrências por vez.");
        if (!accounts.some((entry) => entry.recurrenceId === updated.id && entry.recurrenceIndex === updated.nextIndex)) {
          accounts.push({
            id: nextRecordId(accounts, "AP-"), company: updated.company, description: updated.description,
            category: updated.category, supplierId: updated.supplierId, currency: updated.currency,
            amount: updated.amount, issueDate: dueDate, dueDate, documentNumber: updated.documentNumber,
            notes: updated.notes, cancelled: false, recurrenceId: updated.id, recurrenceIndex: updated.nextIndex,
            recurrenceDate: dueDate, createdByName: currentActorName(), createdAt: new Date().toISOString(),
          });
          count += 1;
        }
        updated.nextIndex += 1;
        iterations += 1;
      }
      if (count > 0) updated.history = [...(updated.history || []), {
        count, through: form.elements.throughDate.value, by: currentActorName(), at: new Date().toISOString(),
      }];
      result = { count };
      await persistLocalWorkflowCollections({
        [PAYABLES_STORAGE_KEY]: accounts,
        [PAYABLE_RECURRENCES_STORAGE_KEY]: demoPayableRecurrences.map((entry) => entry.id === updated.id ? updated : entry),
      });
      demoAccountsPayable = accounts;
      demoPayableRecurrences = demoPayableRecurrences.map((entry) => entry.id === updated.id ? updated : entry);
    } else {
      const reason = form.elements.reason.value.trim();
      const updated = {
        ...recurrence, status: action, nextIndex: action === "cancelled" ? 12000 : recurrence.nextIndex,
        history: [...(recurrence.history || []), {
          from: recurrence.status, to: action, reason, by: currentActorName(), at: new Date().toISOString(),
        }],
      };
      await persistLocalWorkflowCollections({
        [PAYABLE_RECURRENCES_STORAGE_KEY]: demoPayableRecurrences.map((entry) => entry.id === updated.id ? updated : entry),
      });
      demoPayableRecurrences = demoPayableRecurrences.map((entry) => entry.id === updated.id ? updated : entry);
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) announce(action === "generate"
      ? `${result.count} ocorrência(s) gerada(s), sem pagamentos automáticos.` : "Situação da recorrência atualizada.");
  } catch (error) {
    console.error("Não foi possível atualizar a recorrência fictícia.", error);
    announce(saved ? "Alteração salva, mas não foi possível atualizar a lista. Recarregue a página." : error.message || "Não foi possível atualizar a recorrência.");
  } finally {
    submit.disabled = false;
  }
});
document.querySelector("#demo-payable-cancellation-close").addEventListener("click", () => { demoPayableCancellationForm.hidden = true; });
demoPayableCancellationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasPermission("finance.edit") || !demoPayableCancellationForm.reportValidity()) return;
  const form = demoPayableCancellationForm;
  const account = demoAccountsPayable.find((entry) => entry.id === form.elements.payableId.value);
  if (!account || !payableCompanyScope().includes(account.company)) {
    announce("Conta fora do escopo atual.");
    return;
  }
  const generation = demoGeneration;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    if (!demoPayableCancellationSnapshot || demoPayableCancellationSnapshot.account.id !== account.id) {
      throw new Error("A conta selecionada para cancelamento não está disponível.");
    }
    if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().cancelPayable({
        payableId: account.id, company: account.company, reason: form.elements.reason.value, createdByName: currentActorName(),
        expectedAccount: demoPayableCancellationSnapshot.account, expectedPaidCents: demoPayableCancellationSnapshot.paidCents,
      }, { companyScope: demoCompanyScope() }));
    } else if (isCloudEnvironment()) {
      await callPayableRpc("cancel_account_payable", {
        p_id: account.id, p_company: account.company, p_reason: form.elements.reason.value,
      });
    } else {
      const updated = {
        ...account, cancelled: true, cancellationReason: form.elements.reason.value.trim(),
        cancelledByName: currentActorName(), cancelledAt: new Date().toISOString(),
        history: [...(account.history || []), {
          action: "cancelled", at: new Date().toISOString(), by: currentActorName(),
          reason: form.elements.reason.value.trim(),
        }],
      };
      await persistLocalWorkflowCollections({
        [PAYABLES_STORAGE_KEY]: demoAccountsPayable.map((entry) => entry.id === account.id ? updated : entry),
      });
      demoAccountsPayable = demoAccountsPayable.map((entry) => entry.id === account.id ? updated : entry);
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) {
      renderDemoPayableHistory(demoAccountsPayable.find((entry) => entry.id === account.id));
      announce("Saldo pendente cancelado; pagamentos e lançamentos foram preservados.");
    }
  } catch (error) {
    console.error("Não foi possível cancelar a conta fictícia.", error);
    announce(saved ? "Cancelamento salvo, mas não foi possível atualizar a lista. Recarregue a página." : error.message || "Não foi possível cancelar a conta.");
  } finally {
    submit.disabled = false;
  }
});
document.querySelector("#demo-payable-history").addEventListener("click", (event) => {
  const button = event.target.closest("[data-demo-payable-reverse]");
  if (!button || !hasPermission("finance.edit")) return;
  const payment = demoPayablePayments.find((entry) => entry.id === button.dataset.demoPayableReverse);
  if (!payment || !hasCompanyAccess(payment.company)) return;
  demoPayableReversalForm.reset();
  demoPayableReversalForm.elements.paymentId.value = payment.id;
  demoPayableReversalForm.elements.requestId.value = isDemoEnvironment()
    ? currentDataProvider().generateId("request") : createRequestUuid();
  demoPayableReversalForm.elements.reversalDate.value = todayDateValue();
  demoPayableReversalForm.hidden = false;
});
document.querySelector("#demo-payable-reversal-cancel").addEventListener("click", () => { demoPayableReversalForm.hidden = true; });
demoPayableReversalForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasPermission("finance.edit") || !demoPayableReversalForm.reportValidity()) return;
  const form = demoPayableReversalForm;
  const payment = demoPayablePayments.find((entry) => entry.id === form.elements.paymentId.value);
  if (!payment || !payableCompanyScope().includes(payment.company)) {
    announce("Pagamento fora do escopo atual.");
    return;
  }
  const generation = demoGeneration;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().reversePayablePayment({
        requestId: form.elements.requestId.value, paymentId: payment.id, company: payment.company,
        reversalDate: form.elements.reversalDate.value, reason: form.elements.reason.value, createdByName: currentActorName(),
      }, { companyScope: demoCompanyScope() }));
    } else if (isCloudEnvironment()) {
      await callPayableRpc("reverse_account_payable_payment", {
        p_request_id: form.elements.requestId.value, p_payment_id: payment.id,
        p_reversal_date: form.elements.reversalDate.value, p_reason: form.elements.reason.value,
      });
    } else {
      const requestReplay = financialTransactions.find((entry) =>
        entry.payableReversalRequestId === form.elements.requestId.value);
      if (requestReplay) {
        if (requestReplay.payableReversalOf !== payment.id
          || requestReplay.date !== form.elements.reversalDate.value
          || requestReplay.payableReversalReason !== form.elements.reason.value.trim()) {
          throw new Error("Identificador de estorno reutilizado com outros dados.");
        }
      } else if (financialTransactions.some((entry) => entry.payableReversalOf === payment.id)) {
        throw new Error("Este pagamento já foi estornado.");
      } else {
        const account = demoAccountsPayable.find((entry) => entry.id === payment.payableId);
        if (!account) throw new Error("A conta vinculada ao pagamento não está disponível.");
        const reversal = normalizeFinanceTransaction({
          id: `AP-REV-${form.elements.requestId.value}`, kind: "receita",
          description: `Estorno: ${account.description}`, category: account.category,
          amount: payment.walletAmount, company: payment.company, date: form.elements.reversalDate.value,
          walletId: payment.walletId, currency: payment.walletCurrency, payableReversalOf: payment.id,
          payableReversalRequestId: form.elements.requestId.value,
          payableReversalReason: form.elements.reason.value.trim(), payableReversedByName: currentActorName(),
          fxSnapshotRate: payment.fxSnapshotRate, fxSnapshotEffectiveAt: payment.fxSnapshotEffectiveAt,
        });
        const nextTransactions = [...financialTransactions, reversal];
        const stillPaid = activePayablePayments(account.id)
          .filter((entry) => entry.id !== payment.id)
          .reduce((sum, entry) => sum + Math.round(Number(entry.principal) * 100), 0);
        const settled = settleLocalPayable(account, stillPaid, currentActorName());
        await persistLocalWorkflowCollections({
          [FINANCE_STORAGE_KEY]: nextTransactions,
          [PAYABLES_STORAGE_KEY]: settled.accounts,
          [PAYABLE_RECURRENCES_STORAGE_KEY]: settled.recurrences,
        });
        financialTransactions = nextTransactions;
        demoAccountsPayable = settled.accounts;
        demoPayableRecurrences = settled.recurrences;
      }
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) {
      const account = demoAccountsPayable.find((entry) => entry.id === payment.payableId);
      if (account) renderDemoPayableHistory(account);
      announce("Pagamento estornado; a tarifa permanece como despesa.");
    }
  } catch (error) {
    console.error("Não foi possível estornar o pagamento fictício.", error);
    announce(saved ? "Estorno salvo, mas não foi possível atualizar a lista. Recarregue a página." : error.message || "Não foi possível estornar o pagamento.");
  } finally {
    submit.disabled = false;
  }
});
// Baixa a conta paga no registro original e, ao quitar uma ocorrência de
// recorrência ativa, gera a próxima ocorrência (mesma regra do banco).
function settleLocalPayable(account, paidCents, actorName) {
  const totalCents = Math.round(Number(account.amount) * 100);
  const status = account.cancelled ? "cancelled"
    : paidCents >= totalCents ? "paid" : paidCents > 0 ? "partial" : "pending";
  let accounts = demoAccountsPayable.map((entry) => entry.id === account.id
    ? { ...entry, status, updatedAt: new Date().toISOString() } : entry);
  let recurrences = demoPayableRecurrences;
  if (status === "paid" && account.recurrenceId) {
    const recurrence = demoPayableRecurrences.find((entry) => entry.id === account.recurrenceId
      && entry.company === account.company && entry.status === "active");
    if (recurrence && recurrence.nextIndex < 12000
      && account.recurrenceIndex === recurrence.nextIndex - 1
      && !accounts.some((entry) => entry.recurrenceId === recurrence.id
        && entry.recurrenceIndex === recurrence.nextIndex)) {
      const date = window.AceguaAccountsPayableRules.occurrenceDate(
        recurrence.startDate, recurrence.frequency, recurrence.nextIndex);
      if (!recurrence.endDate || date <= recurrence.endDate) {
        accounts = [...accounts, {
          id: newPayableRecordId("AP-", accounts), company: recurrence.company,
          description: recurrence.description, category: recurrence.category,
          supplierId: recurrence.supplierId || null, currency: recurrence.currency,
          amount: recurrence.amount, issueDate: date, dueDate: date,
          documentNumber: recurrence.documentNumber || "", notes: recurrence.notes || "",
          status: "pending", cancelled: false, recurrenceId: recurrence.id,
          recurrenceIndex: recurrence.nextIndex, recurrenceDate: date,
          createdByName: actorName, createdAt: new Date().toISOString(),
          history: [{ action: "recurrence_generated", at: new Date().toISOString(), by: actorName }],
        }];
        recurrences = demoPayableRecurrences.map((entry) => entry.id === recurrence.id
          ? { ...entry, nextIndex: recurrence.nextIndex + 1 } : entry);
      }
    }
  }
  return { accounts, recurrences };
}

demoPayablePaymentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!hasPermission("finance.create") || !demoPayablePaymentForm.reportValidity()) return;
  const form = demoPayablePaymentForm;
  const account = demoAccountsPayable.find((entry) => entry.id === form.elements.payableId.value);
  if (!account || !payableCompanyScope().includes(account.company)) {
    announce("Conta fora do escopo atual.");
    return;
  }
  const generation = demoGeneration;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  let saved = false;
  try {
    const input = {
      requestId: form.elements.requestId.value, company: account.company, payableId: account.id,
      walletId: form.elements.walletId.value, principal: form.elements.principal.value,
      interest: form.elements.interest.value, discount: form.elements.discount.value, fee: form.elements.fee.value,
      paymentDate: form.elements.paymentDate.value, paymentMethod: form.elements.paymentMethod.value,
      notes: form.elements.notes.value, conversionReason: form.elements.conversionReason.value,
      createdByName: currentActorName(),
    };
    if (isDemoEnvironment()) {
      await runDemoProviderOperation(() => currentDataProvider().recordPayablePayment(input, { companyScope: demoCompanyScope() }));
    } else if (isCloudEnvironment()) {
      await callPayableRpc("record_account_payable_payment", {
        p_request_id: input.requestId, p_company: input.company, p_payable_id: input.payableId,
        p_wallet_id: input.walletId, p_principal: input.principal, p_interest: input.interest,
        p_discount: input.discount, p_fee: input.fee, p_payment_date: input.paymentDate,
        p_payment_method: input.paymentMethod, p_notes: input.notes, p_conversion_reason: input.conversionReason,
      });
    } else {
      const existing = demoPayablePayments.find((entry) => entry.requestId === input.requestId);
      const signature = JSON.stringify([
        input.company, input.payableId, input.walletId, input.principal, input.interest,
        input.discount, input.fee, input.paymentDate, input.paymentMethod, input.notes, input.conversionReason,
      ]);
      if (existing) {
        if (existing.requestSignature !== signature) throw new Error("Solicitação já utilizada com outros dados.");
      } else {
        if (account.cancelled) throw new Error("Não é possível pagar uma conta cancelada.");
        const wallet = financialWallets.find((entry) => entry.id === input.walletId);
        const paid = activePayablePayments(account.id).reduce((sum, entry) => sum + Math.round(Number(entry.principal) * 100), 0);
        const balance = (Math.round(Number(account.amount) * 100) - paid) / 100;
        if (!wallet || wallet.company !== account.company || wallet.status !== "active"
          || wallet.openingDate > input.paymentDate) throw new Error("Carteira inválida para o pagamento.");
        const needsRate = account.currency !== wallet.currency || wallet.currency === "UYU";
        const rate = needsRate ? currentExchangeRate(account.company, input.paymentDate) : null;
        if (needsRate && !rate) throw new Error("Não há cotação histórica vigente para o pagamento.");
        const quote = window.AceguaAccountsPayableRules.paymentQuote({
          accountCurrency: account.currency, walletCurrency: wallet.currency,
          balance: balance.toFixed(2), principal: input.principal, interest: input.interest,
          discount: input.discount, fee: input.fee,
          rate: account.currency !== wallet.currency ? String(rate.rate) : null,
          conversionReason: input.conversionReason,
        });
        if (Math.round(walletBalance(wallet) * 100) < Math.round(Number(quote.walletDebit) * 100)) {
          throw new Error("Saldo insuficiente na carteira.");
        }
        const payment = {
          id: nextRecordId(demoPayablePayments, "APP-"), requestId: input.requestId, requestSignature: signature,
          company: account.company, payableId: account.id, walletId: wallet.id, payableCurrency: account.currency,
          walletCurrency: wallet.currency,
          principal: Number(quote.principal), interest: Number(input.interest), discount: Number(input.discount),
          fee: Number(quote.fee), walletAmount: Number(quote.walletAmount), paymentDate: input.paymentDate,
          paymentMethod: input.paymentMethod.trim(), notes: input.notes.trim(),
          conversionReason: input.conversionReason.trim(), fxSnapshotRate: rate ? Number(rate.rate) : null,
          fxSnapshotEffectiveAt: rate ? rate.effectiveAt : "", createdByName: currentActorName(),
          createdAt: new Date().toISOString(),
        };
        const transaction = (amount, payableFee) => normalizeFinanceTransaction({
          id: nextRecordId(financialTransactions, payableFee ? "APF-" : "APPAY-"),
          kind: "despesa", description: payableFee ? `Tarifa: ${account.description}` : account.description,
          category: payableFee ? "Tarifa bancária ou de conversão" : account.category, amount,
          company: account.company, date: input.paymentDate, walletId: wallet.id, currency: wallet.currency,
          payablePaymentId: payment.id, payableFee, fxSnapshotRate: rate ? Number(rate.rate) : null,
          fxSnapshotEffectiveAt: rate ? rate.effectiveAt : "",
        });
        const nextPayments = [...demoPayablePayments, payment];
        const nextTransactions = [...financialTransactions, transaction(payment.walletAmount, false)];
        if (payment.fee > 0) nextTransactions.push(transaction(payment.fee, true));
        const settled = settleLocalPayable(
          account, paid + Math.round(Number(quote.principal) * 100), currentActorName());
        await persistLocalWorkflowCollections({
          [PAYABLE_PAYMENTS_STORAGE_KEY]: nextPayments,
          [FINANCE_STORAGE_KEY]: nextTransactions,
          [PAYABLES_STORAGE_KEY]: settled.accounts,
          [PAYABLE_RECURRENCES_STORAGE_KEY]: settled.recurrences,
        });
        demoPayablePayments = nextPayments;
        financialTransactions = nextTransactions;
        demoAccountsPayable = settled.accounts;
        demoPayableRecurrences = settled.recurrences;
      }
    }
    saved = true;
    form.hidden = true;
    if (await reloadDemoPayables(generation)) {
      announce("Pagamento fictício registrado; tarifa lançada separadamente.");
    }
  } catch (error) {
    console.error("Não foi possível registrar o pagamento fictício.", error);
    announce(saved ? "Pagamento salvo, mas não foi possível atualizar a lista. Recarregue a página." : error.message || "Não foi possível registrar o pagamento.");
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#new-client-button").addEventListener("click", () => openEntityModal(elements.clientModal, elements.clientForm, "cliente", null, "cliente"));
document.querySelector("#new-catalog-item-button").addEventListener("click", () => openEntityModal(elements.catalogModal, elements.catalogForm, "item", null, "item"));
elements.newFinanceButton.addEventListener("click", () => openFinanceModal());
elements.newFinanceWallet.addEventListener("click", () => openFinanceWalletModal());
elements.newFinancialTransfer.addEventListener("click", openFinancialTransferModal);
elements.financeWalletForm.addEventListener("submit", saveFinanceWallet);
elements.financeExchangeRateForm.addEventListener("submit", registerFinanceExchangeRate);
elements.financialTransferForm.addEventListener("submit", saveFinancialTransfer);
elements.financialTransferForm.addEventListener("input", updateFinancialTransferPreview);
elements.financialTransferForm.addEventListener("change", (event) => {
  if (event.target === elements.financialTransferForm.elements.company) {
    populateTransferFormWallets();
  }
  updateFinancialTransferPreview();
});
document.querySelectorAll("[data-close-financial-transfer]").forEach((button) => {
  button.addEventListener("click", closeFinancialTransferModal);
});
document.querySelectorAll("[data-close-financial-transfer-detail]").forEach((button) => {
  button.addEventListener("click", closeFinancialTransferDetail);
});
elements.financialTransferModal.addEventListener("click", (event) => {
  if (event.target === elements.financialTransferModal) closeFinancialTransferModal();
});
elements.financialTransferDetailModal.addEventListener("click", (event) => {
  if (event.target === elements.financialTransferDetailModal) closeFinancialTransferDetail();
});
elements.financialTransferReverseButton.addEventListener("click", reverseFinancialTransfer);
elements.financialTransfersList.addEventListener("click", (event) => {
  const detailButton = event.target.closest("[data-view-financial-transfer]");
  if (detailButton) openFinancialTransferDetail(detailButton.dataset.viewFinancialTransfer);
});
[
  elements.financialTransferCompanyFilter,
  elements.financialTransferWalletFilter,
  elements.financialTransferCurrencyFilter,
  elements.financialTransferFromFilter,
  elements.financialTransferToFilter,
].forEach((filter) => filter.addEventListener("change", renderFinancialTransfers));
["#cash-flow-from", "#cash-flow-to", "#cash-flow-company", "#cash-flow-wallet", "#cash-flow-currency"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderCashFlow);
});
["#reconciliation-company", "#reconciliation-wallet", "#reconciliation-from", "#reconciliation-to",
  "#reconciliation-opening", "#reconciliation-closing", "#reconciliation-adjustment-amount",
  "#reconciliation-adjustment-reason"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderFinancialReconciliation);
  if (selector.endsWith("opening") || selector.endsWith("closing") || selector.endsWith("amount")) {
    document.querySelector(selector).addEventListener("input", renderFinancialReconciliation);
  }
});
document.querySelector("#reconciliation-movements").addEventListener("change", () => {
  reconciliationDraftMatches = Array.from(document.querySelectorAll("[data-reconciliation-match]:checked"))
    .map((checkbox) => checkbox.dataset.reconciliationMatch);
  renderFinancialReconciliation();
});
document.querySelector("#save-reconciliation").addEventListener("click", () => saveFinancialReconciliation("open"));
document.querySelector("#finalize-reconciliation").addEventListener("click", () => saveFinancialReconciliation("reconciled"));
document.querySelector("#reopen-reconciliation").addEventListener("click", reopenFinancialReconciliation);
document.querySelector("#reconciliation-history").addEventListener("click", (event) => {
  const button = event.target.closest("[data-load-reconciliation]");
  if (!button) return;
  const record = financialReconciliations.find((entry) => entry.id === button.dataset.loadReconciliation);
  if (!record) return;
  reconciliationDraftKey = "";
  document.querySelector("#reconciliation-company").value = record.company;
  document.querySelector("#reconciliation-wallet").value = record.walletId;
  document.querySelector("#reconciliation-from").value = record.periodStart;
  document.querySelector("#reconciliation-to").value = record.periodEnd;
  renderFinancialReconciliation();
});
document.querySelector("#period-close-company").addEventListener("change", renderFinancialPeriodClosures);
document.querySelector("#period-close-month").addEventListener("change", renderFinancialPeriodClosures);
document.querySelector("#close-financial-period").addEventListener("click", closeFinancialPeriod);
document.querySelector("#period-closures-history").addEventListener("click", async (event) => {
  const reopenButton = event.target.closest("[data-reopen-period]");
  if (reopenButton) {
    await reopenFinancialPeriod(reopenButton.dataset.reopenPeriod);
    return;
  }
  const detailButton = event.target.closest("[data-view-period-closure]");
  if (!detailButton) return;
  const entry = financialPeriodClosures.find((closure) => closure.id === detailButton.dataset.viewPeriodClosure);
  if (entry) {
    document.querySelector("#period-close-company").value = entry.company;
    document.querySelector("#period-close-month").value = entry.periodStart.slice(0, 7);
    document.querySelector("#period-close-preview").textContent = JSON.stringify(entry.snapshot, null, 2);
  }
});
["#report-from", "#report-to", "#report-company", "#report-wallet", "#report-currency",
  "#report-compare-from", "#report-compare-to"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderFinancialReports);
});
document.querySelector("#export-financial-report").addEventListener("click", exportFinancialReport);
document.querySelector("#export-financial-report-image").addEventListener("click", exportFinancialReportImage);
document.querySelector("#export-financial-report-pdf").addEventListener("click", exportFinancialReportPdf);
["#margin-from", "#margin-to", "#margin-company"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderOrderMargins);
});
["#payable-filter-from", "#payable-filter-to", "#payable-filter-company", "#payable-filter-status",
  "#payable-filter-supplier", "#payable-filter-wallet", "#payable-filter-currency"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderDemoPayables);
});
elements.financeExchangeRateForm.elements.company.addEventListener("change", renderFinanceWallets);
elements.financeCompanySelect.addEventListener("change", () => {
  elements.financeClientSelect.value = "";
  renderClientSelectors();
  renderFinanceWalletOptions();
});
elements.financeWalletSelect.addEventListener("change", () => {
  const wallet = financialWallets.find((entry) => entry.id === elements.financeWalletSelect.value);
  elements.financeTransactionCurrency.value = wallet ? wallet.currency : "";
});
elements.financeWalletList.addEventListener("click", async (event) => {
  const historyButton = event.target.closest("[data-history-finance-wallet]");
  const editButton = event.target.closest("[data-edit-finance-wallet]");
  const toggleButton = event.target.closest("[data-toggle-finance-wallet]");
  if (historyButton) {
    selectedWalletHistoryId = historyButton.dataset.historyFinanceWallet;
    document.querySelector("#wallet-history-from").value = "";
    document.querySelector("#wallet-history-to").value = "";
    document.querySelector("#wallet-history-kind").value = "all";
    renderWalletHistory();
    return;
  }
  if (editButton) {
    const wallet = financialWallets.find((entry) => entry.id === editButton.dataset.editFinanceWallet);
    if (wallet) openFinanceWalletModal(wallet);
    return;
  }
  if (!toggleButton) return;
  const wallet = financialWallets.find((entry) => entry.id === toggleButton.dataset.toggleFinanceWallet);
  if (!wallet || !hasPermission("finance.edit")) return;
  const nextStatus = wallet.status === "active" ? "archived" : "active";
  if (nextStatus === "archived" && !window.confirm(`Arquivar "${wallet.name}"? O histórico será preservado e novas movimentações serão bloqueadas.`)) return;
  const updatedWallet = { ...wallet, status: nextStatus, updatedAt: new Date().toISOString() };
  const nextWallets = financialWallets.map((entry) => entry.id === wallet.id ? updatedWallet : entry);
  if (!await saveCollection(FINANCE_WALLETS_STORAGE_KEY, nextWallets, "a carteira financeira", {
    record: updatedWallet,
    isUpdate: true,
  })) return;
  financialWallets = nextWallets;
  renderFinance();
  announce(nextStatus === "archived" ? "Carteira arquivada." : "Carteira reativada.");
});
document.querySelector("#close-finance-wallet-history").addEventListener("click", () => {
  selectedWalletHistoryId = "";
  renderWalletHistory();
});
["#wallet-history-from", "#wallet-history-to", "#wallet-history-kind"].forEach((selector) => {
  document.querySelector(selector).addEventListener("change", renderWalletHistory);
});
document.querySelectorAll("[data-close-wallet-modal]").forEach((button) => {
  button.addEventListener("click", closeFinanceWalletModal);
});
elements.financeWalletModal.addEventListener("click", (event) => {
  if (event.target === elements.financeWalletModal) closeFinanceWalletModal();
});
elements.financeMonth.addEventListener("change", renderFinance);
elements.financeKindFilter.addEventListener("change", renderFinance);
elements.financeCompanyFilter.addEventListener("change", renderFinance);
document.querySelector("#finance-overview-company").addEventListener("change", (event) => {
  financeOverviewCompany = event.target.value;
  renderFinance();
});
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
const recoveryOptions = Object.entries(recoveryLabels).map(([value, label]) =>
  `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
elements.clientForm.elements.recoveryStatus.innerHTML = recoveryOptions;
document.querySelector("#client-recovery-filter").insertAdjacentHTML("beforeend", recoveryOptions);
elements.clientForm.elements.isActive.addEventListener("change", syncClientRecoveryFields);
document.querySelectorAll("[data-client-status]").forEach((button) => button.addEventListener("click", () => {
  activeClientStatus = button.dataset.clientStatus;
  document.querySelectorAll("[data-client-status]").forEach((tab) => tab.classList.toggle("is-selected", tab === button));
  renderClients();
}));
document.querySelector("#client-company-filter").addEventListener("change", renderClients);
document.querySelector("#client-recovery-filter").addEventListener("change", renderClients);

const clientImportModal = document.querySelector("#client-import-modal");
const clientImportForm = document.querySelector("#client-import-form");
const clientImportMapping = document.querySelector("#client-import-mapping");
const clientImportPreview = document.querySelector("#client-import-preview");
const clientImportSummary = document.querySelector("#client-import-summary");
const clientImportConfirm = document.querySelector("#client-import-confirm");
const clientImportFields = {
  name: "Nome", phone: "Telefone", documentNumber: "CPF/CNPJ", email: "E-mail",
  address: "Endereço", city: "Cidade",
};

function closeClientImport() {
  if (clientImportBusy) return;
  clientImportModal.hidden = true;
  document.body.style.overflow = "";
  clientImportForm.reset();
  clientImportData = null;
  clientImportMapping.replaceChildren();
  clientImportPreview.replaceChildren();
  clientImportSummary.textContent = "Selecione um arquivo para revisar os dados.";
  clientImportConfirm.disabled = true;
}

function renderClientImportPreview() {
  if (!clientImportData) return;
  const company = clientImportForm.elements.company.value;
  const fields = Object.keys(clientImportFields);
  const indexes = Object.fromEntries(fields.map((field) => [field, Number(clientImportMapping.querySelector(`[name="${field}"]`).value)]));
  const used = Object.values(indexes).filter((index) => index >= 0);
  if (new Set(used).size !== used.length || indexes.name < 0) {
    clientImportPreview.replaceChildren();
    clientImportSummary.textContent = "Mapeie o nome e use cada coluna em apenas um campo.";
    clientImportConfirm.disabled = true;
    clientImportData.preview = [];
    return;
  }
  const seen = clients.filter((client) => client.company === company);
  clientImportData.preview = clientImportData.rows.map((row, index) => {
    const record = Object.fromEntries(fields.map((field) => [field, indexes[field] < 0 ? "" : String(row[indexes[field]] || "").trim()]));
    const errors = window.AceguaClientImport.validate(record);
    if (row.length > clientImportData.headers.length) errors.push("Linha contém colunas além do cabeçalho");
    const match = seen.find((item) => window.AceguaClientImport.duplicate(record, item));
    if (!errors.length && !match) seen.push(record);
    return { record, errors, match, line: index + 2 };
  });
  clientImportPreview.innerHTML = clientImportData.preview.map((item, index) => {
    const result = item.errors.length ? item.errors.join("; ") : item.match ? `Possível duplicado: ${item.match.name}${item.match.isActive === true ? " (ativo)" : ""}` : "Pronto para importar";
    return `<tr><td><input type="checkbox" data-import-row="${index}" ${item.errors.length || item.match ? "disabled" : "checked"} aria-label="Importar linha ${item.line}"></td><td>${item.line} · ${escapeHtml(item.record.name || "(sem nome)")}</td><td>${escapeHtml(result)}</td></tr>`;
  }).join("");
  const ready = clientImportData.preview.filter((item) => !item.errors.length && !item.match).length;
  clientImportSummary.textContent = `${ready} prontos; ${clientImportData.preview.filter((item) => item.match).length} possíveis duplicados; ${clientImportData.preview.filter((item) => item.errors.length).length} com erros. Desmarque os registros que não deseja importar.`;
  clientImportConfirm.disabled = ready === 0;
}

document.querySelector("#import-clients-button").addEventListener("click", () => {
  if (!hasPermission("clients.create") || !hasPermission("clients.view")) return;
  clientImportForm.elements.company.value = "";
  clientImportModal.hidden = false;
  document.body.style.overflow = "hidden";
});
document.querySelector("#client-import-close").addEventListener("click", closeClientImport);
document.querySelector("#client-import-cancel").addEventListener("click", closeClientImport);
clientImportForm.elements.company.addEventListener("change", renderClientImportPreview);
clientImportMapping.addEventListener("change", renderClientImportPreview);
clientImportForm.elements.file.addEventListener("change", async () => {
  clientImportData = null;
  clientImportMapping.replaceChildren();
  clientImportPreview.replaceChildren();
  clientImportConfirm.disabled = true;
  const file = clientImportForm.elements.file.files[0];
  if (!file) return;
  try {
    if (!/\.csv$/i.test(file.name)) throw new Error("Selecione um arquivo CSV.");
    const text = await file.text();
    if (clientImportForm.elements.file.files[0] !== file || clientImportModal.hidden) return;
    clientImportData = window.AceguaClientImport.parseCsv(text);
    const aliases = { name: ["nome", "cliente", "name"], phone: ["telefone", "celular", "phone"], documentNumber: ["cpf", "cnpj", "cpfcnpj", "documento"], email: ["email", "e-mail"], address: ["endereco", "endereço", "address"], city: ["cidade", "city"] };
    clientImportMapping.innerHTML = Object.entries(clientImportFields).map(([field, label]) => {
      const match = clientImportData.headers.findIndex((header) => aliases[field].includes(header.trim().toLowerCase()));
      return `<label class="form-field">${escapeHtml(label)}<select name="${field}"><option value="-1">Não importar</option>${clientImportData.headers.map((header, index) => `<option value="${index}"${index === match ? " selected" : ""}>${escapeHtml(header || `Coluna ${index + 1}`)}</option>`).join("")}</select></label>`;
    }).join("");
    renderClientImportPreview();
  } catch (error) {
    console.error("Não foi possível ler o CSV de clientes.", error);
    clientImportSummary.textContent = error.message || "Não foi possível ler o arquivo.";
  }
});
clientImportForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (clientImportBusy || !clientImportData || !hasPermission("clients.create") || !hasPermission("clients.view")) return;
  const company = clientImportForm.elements.company.value;
  if (!hasCompanyAccess(company) || (isDemoEnvironment() && demoViewCompany && company !== demoViewCompany)) {
    announce("Empresa fora do escopo permitido."); return;
  }
  const selected = Array.from(clientImportPreview.querySelectorAll("[data-import-row]:checked")).map((input) => clientImportData.preview[Number(input.dataset.importRow)]);
  if (!selected.length) { announce("Selecione ao menos um cliente válido."); return; }
  const available = [...clients];
  const records = [];
  for (const item of selected) {
    if (item.errors.length || item.match || available.some((client) => client.company === company && window.AceguaClientImport.duplicate(item.record, client))) {
      announce("A lista mudou ou contém duplicidades. Revise a prévia."); renderClientImportPreview(); return;
    }
    const record = clientWithAudit(normalizeClient({ ...item.record, id: nextRecordId(available, "CL-"), company, isActive: false,
      kind: window.AceguaClientImport.digits(item.record.documentNumber).length === 14 ? "pj" : "pf" }), null);
    available.push(record); records.push(record);
  }
  clientImportBusy = true;
  clientImportConfirm.disabled = true;
  try {
    if (isCloudEnvironment()) {
      const { error } = await supabaseClient.rpc("import_inactive_clients", { p_company: company, p_rows: records });
      if (error) throw error;
      try { await refreshCloudClients(); } catch (error) {
        console.error("Importação concluída, mas a atualização falhou.", error);
        clientImportBusy = false; closeClientImport();
        announce(`${records.length} clientes importados. Recarregue para atualizar a lista; não repita a importação.`);
        return;
      }
    } else {
      if (!await saveCollection(CLIENT_STORAGE_KEY, available, "a importação de clientes",
        isDemoEnvironment() ? { importRecords: records } : undefined)) return;
      if (isDemoEnvironment()) {
        try {
          clients = (await runDemoProviderOperation(() => currentDataProvider().readCollection(
            CLIENT_STORAGE_KEY, [], { company: demoCompanyScope() }))).map(normalizeClient);
        } catch (error) {
          console.error("Importação concluída, mas a atualização falhou.", error);
          clientImportBusy = false; closeClientImport();
          announce(`${records.length} clientes importados. Recarregue para atualizar a lista; não repita a importação.`);
          return;
        }
      } else clients = available;
    }
    const ignored = clientImportData.preview.length - records.length;
    clientImportBusy = false;
    closeClientImport();
    activeClientStatus = "inactive";
    document.querySelectorAll("[data-client-status]").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.clientStatus === "inactive"));
    renderClients();
    announce(`${records.length} clientes inativos importados; ${ignored} linhas não importadas.`);
  } catch (error) {
    console.error("Falha na importação de clientes.", error);
    announce(`Importação não realizada: ${error.message || "erro desconhecido"}`);
  } finally {
    clientImportBusy = false;
    if (!clientImportModal.hidden) clientImportConfirm.disabled = false;
  }
});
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
  form.elements.company.addEventListener("change", () => {
    renderCatalogOptions(form.elements.company.value);
    if (form.elements.clientSelector) form.elements.clientSelector.value = "";
    renderClientSelectors();
  });
});

elements.clientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.clientForm);
  const existingId = String(formData.get("id"));
  if (!hasPermission(existingId ? "clients.edit" : "clients.create")) {
    announce("Seu cargo não permite esta ação nos clientes.");
    return;
  }
  const existing = existingId ? clients.find((record) => record.id === existingId) : null;
  if (existingId && !existing) { announce("Cliente não encontrado."); return; }
  let client = normalizeClient({
    ...existing,
    id: existingId || nextRecordId(clients, "CL-"),
    name: String(formData.get("name")).trim(),
    kind: String(formData.get("kind")),
    phone: String(formData.get("phone")).trim(),
    email: String(formData.get("email")).trim(),
    address: String(formData.get("address")).trim(),
    company: existing ? existing.company : String(formData.get("company") || ""),
    isActive: String(formData.get("isActive")) === "true",
    documentNumber: String(formData.get("documentNumber") || "").trim(),
    city: String(formData.get("city") || "").trim(),
    recoveryStatus: String(formData.get("recoveryStatus") || "nao_contatado"),
    recoveryNotes: String(formData.get("recoveryNotes") || "").trim(),
  });
  const errors = window.AceguaClientImport.validate(client);
  if (errors.length || !hasCompanyAccess(client.company) || !isCompany(client.company)
    || !Object.prototype.hasOwnProperty.call(recoveryLabels, client.recoveryStatus)) {
    announce(errors.join("; ") || "Confira a empresa e o status de recuperação.");
    return;
  }

  client = clientWithAudit(client, existing);
  const previousClients = clients;
  clients = existingId
    ? clients.map((record) => record.id === existingId ? client : record)
    : [client, ...clients];
  if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cliente", { record: client, isUpdate: Boolean(existingId) })) {
    clients = previousClients;
    return;
  }

  if (isCloudEnvironment()) {
    try { await refreshCloudClients(); } catch (error) {
      console.error("Cliente salvo, mas a atualização do histórico falhou.", error);
      announce("Cliente salvo, mas não foi possível atualizar o histórico. Recarregue a página.");
      closeEntityModal(elements.clientModal, elements.clientForm);
      return;
    }
  }
  closeEntityModal(elements.clientModal, elements.clientForm);
  renderClients();
  announce(existingId ? "Cadastro do cliente atualizado." : "Cliente cadastrado com sucesso.");
});

elements.catalogForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (catalogRefreshRequired) {
    announce("Recarregue a página para atualizar o catálogo antes de salvá-lo.");
    return;
  }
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
    const minimumInput = String(formData.get("minimumStock") || "").trim();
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
      minimumStock: minimumInput === "" ? null : Number(minimumInput),
      description: String(formData.get("description")).trim(),
      image: selectedCatalogImage,
    };
    if (!item.name || !item.category || !item.unit || item.unit.length > 30 || !isCompany(item.company)
      || !hasCompanyAccess(item.company) || !["servico", "produto", "material", "ferramenta"].includes(item.kind)
      || !Number.isFinite(item.costPrice) || item.costPrice < 0
      || !Number.isFinite(item.price) || item.price < 0 || item.reference.length > 80) {
      announce("Confira o nome, tipo, empresa, unidade, custo e preço do item.");
      return;
    }
    if (item.minimumStock !== null) {
      try {
        window.AceguaStockRules.stockLevel(0, item.minimumStock);
      } catch (error) {
        announce(error.message);
        return;
      }
    }

    let uploadedCatalogPhotoPath = "";
    try {
      const uploaded = await uploadCatalogImage(item);
      item.image = uploaded.image;
      uploadedCatalogPhotoPath = uploaded.uploadedPath;
    } catch (error) {
      announce(error.message || "Não foi possível enviar a foto do item. Nada foi salvo.");
      return;
    }
    const previousItems = catalogItems;
    catalogItems = existingId
      ? catalogItems.map((record) => record.id === existingId ? item : record)
      : [item, ...catalogItems];
    if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o item do catálogo", { record: item, isUpdate: Boolean(existingId) })) {
      catalogItems = previousItems;
      if (uploadedCatalogPhotoPath) {
        await deleteStoragePhotos([uploadedCatalogPhotoPath], CATALOG_PHOTO_BUCKET);
      }
      return;
    }
    if (existingItem && isStoragePhotoRef(existingItem.image)
      && existingItem.image !== item.image) {
      await deleteStoragePhotos([storagePhotoPath(existingItem.image)], CATALOG_PHOTO_BUCKET);
    }

    closeEntityModal(elements.catalogModal, elements.catalogForm);
    revealCatalogItem(item);
    renderCatalog();
    if (purchaseReceiveId) await Promise.all([loadPurchaseList(), loadStockWorkspace()]);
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
  const walletId = String(formData.get("walletId") || "");
  const wallet = financialWallets.find((entry) => entry.id === walletId) || null;
  const currency = wallet ? wallet.currency : existingTransaction && existingTransaction.currency || "BRL";
  const exchangeRate = currency === "UYU"
    ? existingTransaction
      && existingTransaction.currency === currency
      && existingTransaction.date === date
      && existingTransaction.fxSnapshotRate
      ? {
        rate: existingTransaction.fxSnapshotRate,
        effectiveAt: existingTransaction.fxSnapshotEffectiveAt,
      }
      : currentExchangeRate(company, date)
    : null;
  const transaction = {
    id: existingId || nextRecordId(financialTransactions, "FIN-"),
    kind: String(formData.get("kind") || ""),
    description: String(formData.get("description") || "").trim(),
    category: String(formData.get("category") || "").trim(),
    amount,
    company,
    date,
    walletId: wallet ? wallet.id : existingTransaction && existingTransaction.walletId || null,
    currency,
    fxSnapshotRate: exchangeRate ? Number(exchangeRate.rate) : null,
    fxSnapshotEffectiveAt: exchangeRate ? exchangeRate.effectiveAt : "",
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
  if ((!existingTransaction && !wallet)
    || wallet && (wallet.company !== company || wallet.currency !== currency)
    || existingTransaction && wallet && wallet.currency !== existingTransaction.currency
    || wallet && wallet.status !== "active" && (!existingTransaction || existingTransaction.walletId !== wallet.id)
    || existingTransaction && existingTransaction.walletId && !wallet
    || currency === "UYU" && !exchangeRate) {
    announce(currency === "UYU" && !exchangeRate
      ? "Configure uma cotação vigente 1 BRL = X UYU para a data do lançamento."
      : "Selecione uma carteira ativa da mesma empresa e moeda do lançamento.");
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
  renderFinanceWalletOptions();
  announce(existingId ? "Movimentação atualizada." : "Movimentação registrada.");
});

elements.financeTable.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-transaction]");
  const deleteButton = event.target.closest("[data-delete-transaction]");
  if (editButton) {
    if (!hasPermission("finance.edit")) return;
    const transaction = financialTransactions.find((record) => record.id === editButton.dataset.editTransaction);
    if (transaction && (transaction.payablePaymentId || transaction.payableReversalOf)) {
      announce("Pagamentos de contas a pagar não podem ser alterados diretamente.");
      return;
    }
    if (transaction) openFinanceModal(transaction);
    return;
  }
  if (deleteButton) {
    if (!hasPermission("finance.delete")) return;
    const transaction = financialTransactions.find((record) => record.id === deleteButton.dataset.deleteTransaction);
    if (transaction && (transaction.payablePaymentId || transaction.payableReversalOf)) {
      announce("Pagamentos de contas a pagar não podem ser excluídos diretamente.");
      return;
    }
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
  const reactivateButton = event.target.closest("[data-reactivate-client]");
  const deleteButton = event.target.closest("[data-delete-client]");
  if (reactivateButton) {
    const previous = clients.find((record) => record.id === reactivateButton.dataset.reactivateClient);
    if (!hasPermission("clients.edit") || !previous || previous.isActive || !hasCompanyAccess(previous.company)) return;
    const updated = clientWithAudit({ ...previous, isActive: true }, previous);
    const oldClients = clients;
    clients = clients.map((record) => record.id === updated.id ? updated : record);
    if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cliente", { record: updated, isUpdate: true })) { clients = oldClients; return; }
    if (isCloudEnvironment()) {
      try { await refreshCloudClients(); } catch (error) { console.error(error); announce("Cliente reativado; recarregue para atualizar o histórico."); renderClients(); return; }
    }
    renderClients();
    announce("Cliente reativado.");
    return;
  }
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
  if ((editButton || statusButton || deleteButton) && catalogRefreshRequired) {
    announce("Aguarde a atualização do catálogo ou recarregue a página.");
    return;
  }
  if (editButton) {
    if (!hasPermission("catalog.edit")) return;
    const item = catalogItems.find((record) => record.id === editButton.dataset.editItem);
    if (item) openEntityModal(elements.catalogModal, elements.catalogForm, "item", item, "item");
    return;
  }
  if (deleteButton) {
    const item = catalogItems.find((record) => record.id === deleteButton.dataset.deleteCatalogItem);
    if (!item || !isDeveloper() || !hasCompanyAccess(item.company)) return;
    if (!window.confirm(`Excluir "${item.name}" (${item.id}) do catálogo? O histórico será preservado. O saldo de estoque deve ser zero.`)) return;
    deleteButton.disabled = true;
    try {
      if (isDemoEnvironment()) {
        const provider = currentDataProvider();
        if (typeof provider.archiveCatalogItem !== "function") {
          throw new Error("A versão local do DEMO está desatualizada. Recarregue a aplicação.");
        }
        const generation = demoGeneration;
        const actorId = currentProfileUserId();
        const archived = await runDemoProviderOperation(() => provider.archiveCatalogItem({
          id: item.id, actorId,
        }, { companyScope: demoCompanyScope() }));
        if (generation !== demoGeneration || currentProfileUserId() !== actorId) return;
        catalogItems = catalogItems.map((record) => record.id === item.id ? normalizeCatalogItem(archived) : record);
      } else if (isCloudEnvironment()) {
        const { error } = await supabaseClient.rpc("archive_catalog_item", { p_id: item.id });
        if (error) throw error;
        catalogItems = catalogItems.filter((record) => record.id !== item.id);
        if (isStoragePhotoRef(item.image)) {
          await deleteStoragePhotos([storagePhotoPath(item.image)], CATALOG_PHOTO_BUCKET);
        }
      } else {
        throw new Error("A exclusão está disponível apenas para Developer no Cloud ou no DEMO.");
      }
      renderCatalog();
      if (hasPermission("stock.view")) await loadStockWorkspace();
      announce(`Item "${item.name}" excluído do catálogo; o histórico foi preservado.`);
    } catch (error) {
      console.error("Não foi possível excluir o item do catálogo.", error);
      announce(error.message || "Não foi possível excluir o item do catálogo.");
      deleteButton.disabled = false;
    }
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
