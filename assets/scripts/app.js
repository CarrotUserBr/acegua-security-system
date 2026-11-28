const STORAGE_KEY = "acegua-service-orders-v1";
const CLIENT_STORAGE_KEY = "acegua-clients-v1";
const CATALOG_STORAGE_KEY = "acegua-catalog-v1";
const THEME_STORAGE_KEY = "acegua-theme";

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
  authScreen: document.querySelector("#auth-screen"),
  cloudLoginForm: document.querySelector("#cloud-login-form"),
  authError: document.querySelector("#auth-error"),
  authRetry: document.querySelector("#auth-retry"),
  cloudSignOut: document.querySelector("#cloud-sign-out"),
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
  schedule: document.querySelector("#schedule-list"),
  modal: document.querySelector("#order-modal"),
  form: document.querySelector("#order-form"),
  orderDetailsModal: document.querySelector("#order-details-modal"),
  orderDetailsForm: document.querySelector("#order-details-form"),
  arrivalPhotoInput: document.querySelector("#arrival-photo-input"),
  exitPhotoInput: document.querySelector("#exit-photo-input"),
  arrivalPhotoGrid: document.querySelector("#arrival-photo-grid"),
  exitPhotoGrid: document.querySelector("#exit-photo-grid"),
  completeOrderButton: document.querySelector("#complete-order-button"),
  clientModal: document.querySelector("#client-modal"),
  clientForm: document.querySelector("#client-form"),
  clientTable: document.querySelector("#clients-table"),
  clientSearch: document.querySelector("#client-search"),
  clientsEmpty: document.querySelector("#clients-empty"),
  catalogModal: document.querySelector("#catalog-modal"),
  catalogForm: document.querySelector("#catalog-form"),
  catalogGrid: document.querySelector("#catalog-grid"),
  catalogSearch: document.querySelector("#catalog-search"),
  catalogEmpty: document.querySelector("#catalog-empty"),
  catalogImageInput: document.querySelector("#catalog-image-input"),
  catalogImagePreview: document.querySelector("#catalog-image-preview"),
  catalogImagePreviewImage: document.querySelector("#catalog-image-preview-img"),
  themeToggle: document.querySelector("#theme-toggle"),
  toast: document.querySelector("#toast"),
};

let activeFilter = "todas";
let activeCatalogFilter = "todos";
let orders = [];
let clients = [];
let catalogItems = [];
let orderPhotoDraft = { arrival: [], exit: [] };
let selectedCatalogImage = "";
let supabaseClient = null;
let cloudMode = false;
let toastTimeout;

function loadCollection(key, defaults) {
  try {
    const savedItems = window.localStorage.getItem(key);
    if (!savedItems) return [...defaults];
    const parsedItems = JSON.parse(savedItems);
    if (!Array.isArray(parsedItems)) throw new Error("Os dados salvos não estão no formato esperado.");
    return parsedItems;
  } catch (error) {
    console.error(`Não foi possível carregar os dados de ${key}.`, error);
    announce("Não foi possível carregar alguns cadastros salvos neste navegador.");
    return [...defaults];
  }
}

function cloudCollectionName(key) {
  return key === CLIENT_STORAGE_KEY ? "clients" : "catalog_items";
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
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    category: record.category,
    price: record.price,
    description: record.description,
    image: record.image || "",
  };
}

function orderToCloud(order) {
  return {
    id: order.id,
    client: order.client,
    service: order.service,
    date: order.date,
    value: order.value,
    status: order.status,
    arrival_notes: order.arrivalNotes || "",
    work_performed: order.workPerformed || "",
    arrival_photos: Array.isArray(order.arrivalPhotos) ? order.arrivalPhotos : [],
    exit_photos: Array.isArray(order.exitPhotos) ? order.exitPhotos : [],
  };
}

function orderFromCloud(record) {
  return {
    id: record.id,
    client: record.client,
    service: record.service,
    date: record.date,
    value: Number(record.value),
    status: record.status,
    arrivalNotes: record.arrival_notes || "",
    workPerformed: record.work_performed || "",
    arrivalPhotos: Array.isArray(record.arrival_photos) ? record.arrival_photos : [],
    exitPhotos: Array.isArray(record.exit_photos) ? record.exit_photos : [],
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
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    category: record.category,
    price: Number(record.price),
    description: record.description || "",
    image: record.image || "",
  };
}

async function saveCollection(key, records, name, change) {
  if (cloudMode) {
    try {
      const request = change && change.deletedId
        ? supabaseClient.from(cloudCollectionName(key)).delete().eq("id", change.deletedId)
        : supabaseClient.from(cloudCollectionName(key)).upsert(collectionToCloud(key, change.record), { onConflict: "id" });
      const { error } = await request;
      if (error) throw error;
      return true;
    } catch (error) {
      console.error(`Não foi possível salvar ${name} no banco de dados.`, error);
      announce(`Não foi possível salvar ${name} no banco de dados.`);
      return false;
    }
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(records));
    return true;
  } catch (error) {
    console.error(`Não foi possível salvar ${name}.`, error);
    announce(`Não foi possível salvar ${name} neste navegador.`);
    return false;
  }
}

function loadOrders() {
  try {
    const savedOrders = window.localStorage.getItem(STORAGE_KEY);
    if (!savedOrders) return [...demoOrders];
    const parsedOrders = JSON.parse(savedOrders);
    if (!Array.isArray(parsedOrders)) throw new Error("Os dados salvos não estão no formato esperado.");
    return parsedOrders;
  } catch (error) {
    console.error("Não foi possível carregar as ordens salvas.", error);
    announce("Não foi possível carregar os dados salvos. Recarregue a página ou limpe os dados do site.");
    return [...demoOrders];
  }
}

async function saveOrders(order) {
  if (cloudMode) {
    try {
      const { error } = await supabaseClient.from("service_orders").upsert(orderToCloud(order), { onConflict: "id" });
      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Não foi possível salvar a ordem de serviço no banco de dados.", error);
      announce("Não foi possível salvar a ordem no banco de dados.");
      return false;
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch (error) {
    console.error("Não foi possível salvar as ordens de serviço.", error);
    announce("Não foi possível salvar a ordem neste navegador.");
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

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(date).replace(".", "");
}

function getVisibleOrders() {
  const query = elements.search.value.trim().toLocaleLowerCase("pt-BR");
  return orders.filter((order) => {
    const matchesFilter = activeFilter === "todas" || order.status === activeFilter;
    const searchable = `${order.id} ${order.client} ${order.service}`.toLocaleLowerCase("pt-BR");
    return matchesFilter && searchable.includes(query);
  });
}

function renderOrders() {
  const visibleOrders = getVisibleOrders();
  elements.table.innerHTML = visibleOrders.map((order, index) => {
    return `<tr>
      <td data-label="Cliente e serviço"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(order.client))}</span><span class="client-info"><strong>${escapeHtml(order.client)}</strong><small>${escapeHtml(order.service)}</small></span></div></td>
      <td class="order-date" data-label="Data">${escapeHtml(formatDate(order.date))}</td>
      <td class="order-value" data-label="Valor">${escapeHtml(formatCurrency(order.value))}</td>
      <td data-label="Status"><span class="status-pill ${statusClasses[order.status] || ""}">${escapeHtml(statusLabels[order.status] || "Indefinido")}</span></td>
      <td data-label="Ação"><button class="row-action-text order-open-button" type="button" data-open-order="${escapeHtml(order.id)}" aria-label="Abrir ordem ${escapeHtml(order.id)}">Abrir</button></td>
    </tr>`;
  }).join("");

  elements.empty.hidden = visibleOrders.length > 0;
  elements.table.closest(".table-wrap").querySelector("table").hidden = visibleOrders.length === 0;
  elements.summary.textContent = `Mostrando ${visibleOrders.length} ${visibleOrders.length === 1 ? "ordem" : "ordens"}`;
  elements.countAll.textContent = orders.length;
  elements.navOpenCount.textContent = orders.filter((order) => order.status === "andamento" || order.status === "agendada").length;
  renderStats();
  renderSchedule();
}

function renderStats() {
  const count = (status) => orders.filter((order) => order.status === status).length;
  document.querySelector("#stat-progress").textContent = count("andamento");
  document.querySelector("#stat-scheduled").textContent = count("agendada");
  document.querySelector("#stat-quotes").textContent = count("orcamento");
  document.querySelector("#stat-completed").textContent = count("concluida");
}

function renderSchedule() {
  const today = daysFromToday(0);
  const upcoming = orders
    .filter((order) => order.date >= today && order.status !== "concluida")
    .sort((first, second) => first.date.localeCompare(second.date))
    .slice(0, 4);

  if (upcoming.length === 0) {
    elements.schedule.innerHTML = '<div class="schedule-empty">Nenhum atendimento futuro cadastrado.<br>As próximas ordens aparecerão aqui.</div>';
    return;
  }

  elements.schedule.innerHTML = upcoming.map((order) => {
    const date = new Date(`${order.date}T12:00:00`);
    const offset = Math.round((date - new Date(`${today}T12:00:00`)) / 86400000);
    const dayLabel = offset === 0 ? "Hoje" : offset === 1 ? "Amanhã" : new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", "");
    return `<article class="schedule-item">
      <span class="schedule-date"><strong>${date.getDate().toString().padStart(2, "0")}</strong><small>${escapeHtml(dayLabel)}</small></span>
      <span class="schedule-copy"><strong>${escapeHtml(order.service)}</strong><span>${escapeHtml(order.client)} · ${escapeHtml(order.id)}</span></span>
    </article>`;
  }).join("");
}

function openOrderDetails(order) {
  const form = elements.orderDetailsForm;
  form.reset();
  form.elements.id.value = order.id;
  form.elements.client.value = order.client;
  form.elements.service.value = order.service;
  form.elements.date.value = order.date;
  form.elements.value.value = order.value;
  form.elements.status.value = order.status;
  form.elements.arrivalNotes.value = order.arrivalNotes || "";
  form.elements.workPerformed.value = order.workPerformed || "";
  orderPhotoDraft = {
    arrival: Array.isArray(order.arrivalPhotos) ? [...order.arrivalPhotos] : [],
    exit: Array.isArray(order.exitPhotos) ? [...order.exitPhotos] : [],
  };
  document.querySelector("#order-details-title").textContent = `Ordem ${order.id}`;
  document.querySelector("#order-details-kicker").textContent = statusLabels[order.status] || "ATENDIMENTO";
  elements.completeOrderButton.hidden = order.status === "concluida";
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

function renderOrderPhotoGallery(type) {
  const photos = orderPhotoDraft[type];
  const gallery = type === "arrival" ? elements.arrivalPhotoGrid : elements.exitPhotoGrid;
  const label = type === "arrival" ? "chegada" : "saída";
  gallery.innerHTML = photos.map((photo, index) => `<figure class="order-photo">
    <img src="${escapeHtml(photo)}" alt="Foto de ${label} ${index + 1}" />
    <button type="button" data-remove-order-photo="${type}" data-photo-index="${index}" aria-label="Remover foto de ${label} ${index + 1}">×</button>
  </figure>`).join("");
  gallery.hidden = photos.length === 0;
}

async function saveOrderDetails(markComplete = false) {
  const form = elements.orderDetailsForm;
  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const id = String(formData.get("id"));
  const currentOrder = orders.find((order) => order.id === id);
  if (!currentOrder) {
    announce("Esta ordem não está mais disponível. Atualize a página e tente novamente.");
    closeOrderDetails();
    return;
  }

  const workPerformed = String(formData.get("workPerformed")).trim();
  const status = markComplete ? "concluida" : String(formData.get("status"));
  if (status === "concluida" && !workPerformed) {
    announce("Descreva o serviço executado antes de concluir a ordem.");
    form.elements.workPerformed.focus();
    return;
  }

  const updatedOrder = {
    ...currentOrder,
    client: String(formData.get("client")).trim(),
    service: String(formData.get("service")).trim(),
    date: String(formData.get("date")),
    value: Number(formData.get("value")),
    status,
    arrivalNotes: String(formData.get("arrivalNotes")).trim(),
    workPerformed,
    arrivalPhotos: [...orderPhotoDraft.arrival],
    exitPhotos: [...orderPhotoDraft.exit],
  };
  const previousOrders = orders;
  orders = orders.map((order) => order.id === id ? updatedOrder : order);
  if (!await saveOrders(updatedOrder)) {
    orders = previousOrders;
    return;
  }

  renderOrders();
  closeOrderDetails();
  announce(markComplete ? `Ordem ${id} concluída com o relato do atendimento.` : `Alterações da ordem ${id} salvas.`);
}

function renderClients() {
  const query = elements.clientSearch.value.trim().toLocaleLowerCase("pt-BR");
  const visibleClients = clients.filter((client) => `${client.name} ${client.phone} ${client.email} ${client.address}`.toLocaleLowerCase("pt-BR").includes(query));

  elements.clientTable.innerHTML = visibleClients.map((client, index) => `<tr>
    <td data-label="Cliente"><div class="client-cell"><span class="client-avatar tone-${index % 5}">${escapeHtml(initials(client.name))}</span><span class="client-info"><strong>${escapeHtml(client.name)}</strong><small>${escapeHtml(client.id)}</small></span></div></td>
    <td data-label="Tipo"><span class="client-type ${client.kind === "pj" ? "type-pj" : "type-pf"}">${client.kind === "pj" ? "Pessoa jurídica" : "Pessoa física"}</span></td>
    <td data-label="Telefone">${client.phone ? escapeHtml(client.phone) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="E-mail">${client.email ? escapeHtml(client.email) : '<span class="module-muted">Não informado</span>'}</td>
    <td data-label="Ações"><div class="module-row-actions"><button class="row-action-text" type="button" data-edit-client="${escapeHtml(client.id)}">Editar</button><button class="row-action-text" type="button" data-delete-client="${escapeHtml(client.id)}">Excluir</button></div></td>
  </tr>`).join("");

  elements.clientsEmpty.hidden = visibleClients.length > 0;
  elements.clientTable.closest("table").hidden = visibleClients.length === 0;
  document.querySelector("#clients-summary").textContent = `Mostrando ${visibleClients.length} ${visibleClients.length === 1 ? "cliente" : "clientes"}`;
  document.querySelector("#client-total").textContent = clients.length;
  document.querySelector("#client-individual-total").textContent = clients.filter((client) => client.kind === "pf").length;
  document.querySelector("#client-business-total").textContent = clients.filter((client) => client.kind === "pj").length;
  document.querySelector("#client-options").innerHTML = clients.map((client) => `<option value="${escapeHtml(client.name)}"></option>`).join("");
}

function renderCatalog() {
  const query = elements.catalogSearch.value.trim().toLocaleLowerCase("pt-BR");
  const visibleItems = catalogItems.filter((item) => {
    const matchesType = activeCatalogFilter === "todos" || item.kind === activeCatalogFilter;
    const searchable = `${item.name} ${item.category} ${item.description}`.toLocaleLowerCase("pt-BR");
    return matchesType && searchable.includes(query);
  });

  elements.catalogGrid.innerHTML = visibleItems.map((item) => {
    const itemType = item.kind === "produto" ? "Produto" : "Serviço";
    const thumbnail = item.image
      ? `<img class="catalog-thumbnail-image" src="${escapeHtml(item.image)}" alt="" loading="lazy" />`
      : `<span class="catalog-placeholder-icon">${catalogIcon(item)}</span>`;
    return `<article class="catalog-card">
      <div class="catalog-thumbnail ${item.kind === "produto" ? "thumbnail-product" : "thumbnail-service"}">
        ${thumbnail}
        <span class="catalog-card-type">${itemType === "Produto" ? "PRODUTO" : "SERVIÇO"}</span>
        <span class="catalog-card-category">${escapeHtml(item.category)}</span>
      </div>
      <div class="catalog-card-content">
        <span class="catalog-card-id">${escapeHtml(item.id)}</span>
        <h3>${escapeHtml(item.name)}</h3>
        <p>${escapeHtml(item.description || item.category)}</p>
        <div class="catalog-card-footer">
          <strong>${escapeHtml(formatCurrency(Number(item.price)))}</strong>
          <div class="catalog-card-actions">
            <button class="row-action-text" type="button" data-edit-item="${escapeHtml(item.id)}">Editar</button>
            <button class="row-action-text" type="button" data-delete-item="${escapeHtml(item.id)}" aria-label="Excluir ${escapeHtml(item.name)}">Excluir</button>
          </div>
        </div>
      </div>
    </article>`;
  }).join("");

  elements.catalogEmpty.hidden = visibleItems.length > 0;
  elements.catalogGrid.hidden = visibleItems.length === 0;
  document.querySelector("#catalog-summary").textContent = `Mostrando ${visibleItems.length} ${visibleItems.length === 1 ? "item" : "itens"}`;
  document.querySelector("#catalog-total").textContent = catalogItems.length;
  document.querySelector("#catalog-service-total").textContent = catalogItems.filter((item) => item.kind === "servico").length;
  document.querySelector("#catalog-product-total").textContent = catalogItems.filter((item) => item.kind === "produto").length;
  document.querySelector("#service-options").innerHTML = catalogItems.filter((item) => item.kind === "servico").map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join("");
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
  return item.kind === "produto"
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
  }
  modal.querySelector(".modal-heading h2").textContent = record ? `Editar ${kind}` : `Novo ${kind}`;
  form.querySelector('button[type="submit"]').textContent = record ? `Salvar alterações` : `Salvar ${kind}`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  form.elements.name.focus();
}

function closeEntityModal(modal, form) {
  modal.hidden = true;
  document.body.style.overflow = "";
  form.reset();
  if (modal === elements.catalogModal) {
    selectedCatalogImage = "";
    showCatalogImagePreview("");
  }
}

function nextRecordId(records, prefix) {
  if (cloudMode) {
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

function renderAccountProfile(user = null) {
  const email = user && typeof user.email === "string" ? user.email.trim() : "";
  const metadata = user && user.user_metadata && typeof user.user_metadata === "object"
    ? user.user_metadata
    : {};
  const metadataName = [metadata.full_name, metadata.name, metadata.display_name]
    .find((value) => typeof value === "string" && value.trim());
  const displayName = metadataName ? metadataName.trim() : email || "Usuário conectado";
  const secondaryText = user ? (email && email !== displayName ? email : "Conta conectada") : "Modo local";
  const avatarSource = metadataName || (email ? email.split("@")[0] : "AS");
  const initials = avatarSource
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase() || "AS";

  elements.accountName.textContent = user ? displayName : "Acegua Security";
  elements.accountName.title = user ? displayName : "";
  elements.accountEmail.textContent = secondaryText;
  elements.accountEmail.title = secondaryText;
  elements.accountAvatar.textContent = initials;
}

function showAuthScreen(message) {
  elements.appShell.hidden = true;
  elements.authScreen.hidden = false;
  elements.cloudSignOut.hidden = true;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = true;
  showAuthError(message || "");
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

function readLocalRecords(key) {
  const savedRecords = window.localStorage.getItem(key);
  if (!savedRecords) return [];
  const parsedRecords = JSON.parse(savedRecords);
  if (!Array.isArray(parsedRecords)) throw new Error("Os dados locais não estão no formato esperado.");
  return parsedRecords;
}

function hasImportableLocalData() {
  try {
    return [STORAGE_KEY, CLIENT_STORAGE_KEY, CATALOG_STORAGE_KEY]
      .some((key) => readLocalRecords(key).length > 0);
  } catch (error) {
    console.error("Não foi possível verificar os dados locais para importação.", error);
    return false;
  }
}

async function loadCloudData() {
  const [ordersResult, clientsResult, catalogResult] = await Promise.all([
    supabaseClient.from("service_orders").select("*").order("date", { ascending: false }),
    supabaseClient.from("clients").select("*").order("name", { ascending: true }),
    supabaseClient.from("catalog_items").select("*").order("name", { ascending: true }),
  ]);
  const failedResult = [ordersResult, clientsResult, catalogResult].find((result) => result.error);
  if (failedResult) throw failedResult.error;

  orders = ordersResult.data.map(orderFromCloud);
  clients = clientsResult.data.map((record) => collectionFromCloud(CLIENT_STORAGE_KEY, record));
  catalogItems = catalogResult.data.map((record) => collectionFromCloud(CATALOG_STORAGE_KEY, record));
  cloudMode = true;
  elements.appShell.hidden = false;
  elements.authScreen.hidden = true;
  elements.dataModeLabel.textContent = "BANCO NA NUVEM";
  elements.cloudSignOut.hidden = false;
  elements.exportLocalData.hidden = true;
  elements.importLocalData.hidden = orders.length + clients.length + catalogItems.length > 0;
  renderOrders();
  renderClients();
  renderCatalog();
}

async function enterCloud(user) {
  try {
    await loadCloudData();
    renderAccountProfile(user);
    showAuthError("");
    elements.authRetry.hidden = true;
  } catch (error) {
    console.error("Não foi possível carregar os dados do Supabase.", error);
    cloudMode = false;
    showAuthScreen(`Não foi possível carregar os dados da nuvem. ${error.message}`);
    elements.authRetry.hidden = false;
  }
}

async function initializeApp() {
  updateDateHeading();
  initializeTheme();
  const config = window.ACEGUA_SUPABASE_CONFIG || {};
  const projectUrl = String(config.projectUrl || "").trim();
  const publishableKey = String(config.publishableKey || "").trim();

  if (!projectUrl && !publishableKey) {
    orders = loadOrders();
    clients = loadCollection(CLIENT_STORAGE_KEY, demoClients);
    catalogItems = loadCollection(CATALOG_STORAGE_KEY, demoCatalog);
    renderAccountProfile();
    elements.dataModeLabel.textContent = "DADOS NESTE DISPOSITIVO";
    elements.cloudSignOut.hidden = true;
    elements.exportLocalData.hidden = false;
    elements.importLocalData.hidden = true;
    renderOrders();
    renderClients();
    renderCatalog();
    return;
  }

  showAuthScreen("");
  if (!projectUrl || !publishableKey) {
    showAuthError("Preencha a URL do projeto e a chave pública no arquivo assets/scripts/supabase-config.js.");
    return;
  }

  try {
    await loadSupabaseSdk();
    supabaseClient = window.supabase.createClient(projectUrl, publishableKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session) await enterCloud(data.session.user);
  } catch (error) {
    console.error("Não foi possível inicializar o Supabase.", error);
    showAuthError(error.message);
    elements.authRetry.hidden = true;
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

function openModal() {
  elements.modal.hidden = false;
  document.body.style.overflow = "hidden";
  elements.form.elements.client.focus();
}

function closeModal() {
  elements.modal.hidden = true;
  document.body.style.overflow = "";
  elements.form.reset();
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
document.querySelector("#new-order-button").addEventListener("click", openModal);
document.querySelector("#close-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-modal").addEventListener("click", closeModal);

elements.modal.addEventListener("click", (event) => {
  if (event.target === elements.modal) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!elements.modal.hidden) closeModal();
  if (!elements.orderDetailsModal.hidden) closeOrderDetails();
  if (!elements.clientModal.hidden) closeEntityModal(elements.clientModal, elements.clientForm);
  if (!elements.catalogModal.hidden) closeEntityModal(elements.catalogModal, elements.catalogForm);
});

elements.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.form);
  const date = String(formData.get("date"));
  const newOrder = {
    id: nextRecordId(orders, "AS-"),
    client: String(formData.get("client")).trim(),
    service: String(formData.get("service")).trim(),
    date,
    value: Number(formData.get("value")),
    status: String(formData.get("status")),
  };

  if (!newOrder.client || !newOrder.service || !date || !Number.isFinite(newOrder.value) || newOrder.value < 0) {
    announce("Confira os campos do formulário antes de salvar.");
    return;
  }

  orders = [newOrder, ...orders];
  if (!await saveOrders(newOrder)) {
    orders = orders.filter((order) => order.id !== newOrder.id);
    renderOrders();
    return;
  }

  activeFilter = "todas";
  document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.toggle("is-selected", tab.dataset.filter === "todas"));
  elements.search.value = "";
  closeModal();
  renderOrders();
  announce(`Ordem ${newOrder.id} criada com sucesso.`);
});

elements.table.addEventListener("click", (event) => {
  const button = event.target.closest("[data-open-order]");
  if (!button) return;
  const order = orders.find((item) => item.id === button.dataset.openOrder);
  if (!order) return;
  openOrderDetails(order);
});

document.querySelector("#close-order-details").addEventListener("click", closeOrderDetails);
document.querySelector("#cancel-order-details").addEventListener("click", closeOrderDetails);
elements.orderDetailsModal.addEventListener("click", (event) => {
  if (event.target === elements.orderDetailsModal) closeOrderDetails();

  const removeButton = event.target.closest("[data-remove-order-photo]");
  if (!removeButton) return;
  const type = removeButton.dataset.removeOrderPhoto;
  const index = Number(removeButton.dataset.photoIndex);
  if (!Array.isArray(orderPhotoDraft[type]) || !Number.isInteger(index)) return;
  orderPhotoDraft[type].splice(index, 1);
  renderOrderPhotoGallery(type);
});
elements.orderDetailsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveOrderDetails();
});
elements.completeOrderButton.addEventListener("click", () => saveOrderDetails(true));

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
  if (!supabaseClient) {
    showAuthError("A conexão com o Supabase não está configurada. Confira as instruções de configuração.");
    return;
  }

  const submitButton = elements.cloudLoginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showAuthError("");
  try {
    const formData = new FormData(elements.cloudLoginForm);
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: String(formData.get("email")).trim(),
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

elements.authRetry.addEventListener("click", async () => {
  elements.authRetry.disabled = true;
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      showAuthError("Sua sessão expirou. Entre novamente para continuar.");
      elements.authRetry.hidden = true;
      return;
    }
    await enterCloud(data.session.user);
  } catch (error) {
    console.error("Não foi possível atualizar os dados da nuvem.", error);
    showAuthError(`Não foi possível atualizar os dados. ${error.message}`);
  } finally {
    elements.authRetry.disabled = false;
  }
});

elements.cloudSignOut.addEventListener("click", async () => {
  if (!supabaseClient) return;
  elements.cloudSignOut.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    cloudMode = false;
    orders = [];
    clients = [];
    catalogItems = [];
    showAuthScreen("");
    elements.cloudLoginForm.reset();
  } catch (error) {
    console.error("Não foi possível encerrar a sessão do Supabase.", error);
    announce("Não foi possível sair da conta. Tente novamente.");
  } finally {
    elements.cloudSignOut.disabled = false;
  }
});

elements.exportLocalData.addEventListener("click", () => {
  const exportData = {
    format: "acegua-security-data-v1",
    exportedAt: new Date().toISOString(),
    orders,
    clients,
    catalogItems,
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
  const importedOrders = importedData.orders || [];
  const importedClients = importedData.clients || [];
  const importedCatalog = importedData.catalogItems || [];
  if (![importedOrders, importedClients, importedCatalog].every(Array.isArray)) {
    throw new Error("O arquivo não contém listas válidas de ordens, clientes e catálogo.");
  }
  if (orders.length + clients.length + catalogItems.length > 0) {
    throw new Error("A importação só está disponível quando o banco da equipe está vazio.");
  }

  const total = importedOrders.length + importedClients.length + importedCatalog.length;
  if (total === 0) throw new Error("O arquivo não contém cadastros para importar.");
  if (!window.confirm(`Importar ${importedOrders.length} ordens, ${importedClients.length} clientes e ${importedCatalog.length} itens para o banco da equipe?`)) return;

  const requests = [];
  if (importedOrders.length) requests.push(supabaseClient.from("service_orders").upsert(importedOrders.map(orderToCloud), { onConflict: "id" }));
  if (importedClients.length) requests.push(supabaseClient.from("clients").upsert(importedClients.map((record) => collectionToCloud(CLIENT_STORAGE_KEY, record)), { onConflict: "id" }));
  if (importedCatalog.length) requests.push(supabaseClient.from("catalog_items").upsert(importedCatalog.map((record) => collectionToCloud(CATALOG_STORAGE_KEY, record)), { onConflict: "id" }));
  const results = await Promise.all(requests);
  const failedResult = results.find((result) => result.error);
  if (failedResult) throw failedResult.error;
  await loadCloudData();
  announce("Dados importados para o banco da equipe.");
}

elements.importLocalData.addEventListener("click", async () => {
  if (!cloudMode) return;
  elements.importLocalData.disabled = true;
  try {
    if (hasImportableLocalData()) {
      await importRecordsToCloud({
        orders: readLocalRecords(STORAGE_KEY),
        clients: readLocalRecords(CLIENT_STORAGE_KEY),
        catalogItems: readLocalRecords(CATALOG_STORAGE_KEY),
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

function navigateToPage(page, activeLink) {
  const visiblePage = page === "clientes" || page === "catalogo" ? page : "inicio";
  document.querySelectorAll(".app-page").forEach((section) => {
    section.hidden = section.dataset.page !== visiblePage;
  });
  document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
    const isActive = link === activeLink;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const labels = { inicio: "Visão geral", ordens: "Ordens de serviço", clientes: "Clientes", catalogo: "Catálogo" };
  document.querySelector("#current-page-label").textContent = labels[page] || labels.inicio;
  setMobileMenuOpen(false);

  if (page === "clientes") renderClients();
  if (page === "catalogo") renderCatalog();
  if (page === "ordens") {
    window.setTimeout(() => document.querySelector("#ordens").scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

document.querySelectorAll(".nav-link[data-page]").forEach((link) => {
  link.addEventListener("click", () => navigateToPage(link.dataset.page, link));
});

document.querySelectorAll(".is-disabled").forEach((link) => {
  link.addEventListener("click", (event) => event.preventDefault());
});

document.querySelector("#new-client-button").addEventListener("click", () => openEntityModal(elements.clientModal, elements.clientForm, "cliente", null, "cliente"));
document.querySelector("#new-catalog-item-button").addEventListener("click", () => openEntityModal(elements.catalogModal, elements.catalogForm, "item", null, "item"));

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => {
    const modal = button.closest(".modal-backdrop");
    closeEntityModal(modal, modal.querySelector("form"));
  });
});

[elements.clientModal, elements.catalogModal].forEach((modal) => {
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

elements.clientForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.clientForm);
  const existingId = String(formData.get("id"));
  const client = {
    id: existingId || nextRecordId(clients, "CL-"),
    name: String(formData.get("name")).trim(),
    kind: String(formData.get("kind")),
    phone: String(formData.get("phone")).trim(),
    email: String(formData.get("email")).trim(),
    address: String(formData.get("address")).trim(),
  };
  if (!client.name) {
    announce("Informe o nome do cliente antes de salvar.");
    return;
  }

  const previousClients = clients;
  clients = existingId
    ? clients.map((record) => record.id === existingId ? client : record)
    : [client, ...clients];
  if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cliente", { record: client })) {
    clients = previousClients;
    return;
  }

  closeEntityModal(elements.clientModal, elements.clientForm);
  renderClients();
  announce(existingId ? "Cadastro do cliente atualizado." : "Cliente cadastrado com sucesso.");
});

elements.catalogForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.catalogForm);
  const existingId = String(formData.get("id"));
  const item = {
    id: existingId || nextRecordId(catalogItems, "CT-"),
    name: String(formData.get("name")).trim(),
    kind: String(formData.get("kind")),
    category: String(formData.get("category")).trim(),
    price: Number(formData.get("price")),
    description: String(formData.get("description")).trim(),
    image: selectedCatalogImage,
  };
  if (!item.name || !item.category || !Number.isFinite(item.price) || item.price < 0) {
    announce("Confira o nome, a categoria e o preço do item.");
    return;
  }

  const previousItems = catalogItems;
  catalogItems = existingId
    ? catalogItems.map((record) => record.id === existingId ? item : record)
    : [item, ...catalogItems];
  if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o item do catálogo", { record: item })) {
    catalogItems = previousItems;
    return;
  }

  closeEntityModal(elements.catalogModal, elements.catalogForm);
  renderCatalog();
  announce(existingId ? "Item do catálogo atualizado." : "Item adicionado ao catálogo.");
});

elements.clientTable.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-client]");
  const deleteButton = event.target.closest("[data-delete-client]");
  if (editButton) {
    const client = clients.find((record) => record.id === editButton.dataset.editClient);
    if (client) openEntityModal(elements.clientModal, elements.clientForm, "cliente", client, "cliente");
    return;
  }
  if (deleteButton) {
    const client = clients.find((record) => record.id === deleteButton.dataset.deleteClient);
    if (!client || !window.confirm(`Excluir o cadastro de ${client.name}?`)) return;
    const previousClients = clients;
    clients = clients.filter((record) => record.id !== client.id);
    if (!await saveCollection(CLIENT_STORAGE_KEY, clients, "o cadastro de clientes", { deletedId: client.id })) {
      clients = previousClients;
      return;
    }
    renderClients();
    announce("Cadastro do cliente excluído.");
  }
});

elements.catalogGrid.addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-item]");
  const deleteButton = event.target.closest("[data-delete-item]");
  if (editButton) {
    const item = catalogItems.find((record) => record.id === editButton.dataset.editItem);
    if (item) openEntityModal(elements.catalogModal, elements.catalogForm, "item", item, "item");
    return;
  }
  if (deleteButton) {
    const item = catalogItems.find((record) => record.id === deleteButton.dataset.deleteItem);
    if (!item || !window.confirm(`Excluir "${item.name}" do catálogo?`)) return;
    const previousItems = catalogItems;
    catalogItems = catalogItems.filter((record) => record.id !== item.id);
    if (!await saveCollection(CATALOG_STORAGE_KEY, catalogItems, "o catálogo", { deletedId: item.id })) {
      catalogItems = previousItems;
      return;
    }
    renderCatalog();
    announce("Item removido do catálogo.");
  }
});

initializeApp();
