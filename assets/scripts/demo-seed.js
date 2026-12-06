(function initializeDemoSeedModule(global) {
  "use strict";

  // Seed upgrades remain append-only; the provider tracks seeded IDs to preserve user edits and deletions.
  const SEED_VERSION = 5;
  const SEED_ID_VERSION = 1;
  const COMPANY_CENOURA = "cenoura_tech_solutions";
  const COMPANY_ACEGUA = "acegua_security";

  function makeId(entity, key) {
    return `demo-seed-v${SEED_ID_VERSION}-${entity}-${key}`;
  }

  function dateAtOffset(baseDate, offset) {
    const date = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function timestampAtOffset(baseDate, offset) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + offset);
    date.setHours(12, 0, 0, 0);
    return date.toISOString();
  }

  function buildSeedData(baseDate) {
    const clients = [
      {
        key: "cts-residencial-lago-azul",
        company: COMPANY_CENOURA,
        name: "Residencial Lago Azul (DEMO)",
        kind: "pj",
        address: "Rua Modelo, 101, Aceguá/RS",
      },
      {
        key: "cts-oficina-pampa",
        company: COMPANY_CENOURA,
        name: "Oficina Pampa de Exemplo (DEMO)",
        kind: "pj",
        address: "Avenida Fictícia, 220, Aceguá/RS",
      },
      {
        key: "cts-sitio-ventos",
        company: COMPANY_CENOURA,
        name: "Sítio Ventos do Sul (DEMO)",
        kind: "pj",
        address: "Estrada Demonstrativa, km 4, Aceguá/RS",
      },
      {
        key: "cts-casa-modelo",
        company: COMPANY_CENOURA,
        name: "Casa Modelo Horizonte (DEMO)",
        kind: "pf",
        address: "Rua de Exemplo, 45, Aceguá/RS",
      },
      {
        key: "acegua-estancia-modelo",
        company: COMPANY_ACEGUA,
        name: "Estância Modelo da Fronteira (DEMO)",
        kind: "pj",
        address: "Estrada Ilustrativa, km 8, Aceguá/RS",
      },
      {
        key: "acegua-comercio-fronteira",
        company: COMPANY_ACEGUA,
        name: "Comércio Fronteira de Exemplo (DEMO)",
        kind: "pj",
        address: "Rua da Demonstração, 80, Aceguá/RS",
      },
      {
        key: "acegua-residencia-ipe",
        company: COMPANY_ACEGUA,
        name: "Residência Ipê do Pampa (DEMO)",
        kind: "pf",
        address: "Travessa Modelo, 12, Aceguá/RS",
      },
      {
        key: "acegua-condominio-campo",
        company: COMPANY_ACEGUA,
        name: "Condomínio Campo de Exemplo (DEMO)",
        kind: "pj",
        address: "Avenida Ilustrativa, 300, Aceguá/RS",
      },
    ].map((client) => ({
      id: makeId("client", client.key),
      name: client.name,
      kind: client.kind,
      phone: "00000-0000",
      email: `contato+${client.key}@demo.invalid`,
      address: client.address,
      company: client.company,
    }));
    const clientsByKey = new Map(clients.map((client) => [client.id.replace("demo-seed-v1-client-", ""), client]));

    const catalogItems = [
      ["cts-installation", COMPANY_CENOURA, "Instalação de ponto de CFTV", "servico", "CFTV", "ponto", 320, 170, "Instalação e configuração de um ponto de câmera."],
      ["cts-maintenance", COMPANY_CENOURA, "Manutenção preventiva de CFTV", "servico", "CFTV", "visita", 390, 180, "Inspeção preventiva fictícia de câmeras e gravador."],
      ["cts-remote-setup", COMPANY_CENOURA, "Configuração de acesso remoto", "servico", "CFTV", "servico", 240, 110, "Configuração demonstrativa de acesso remoto."],
      ["cts-camera", COMPANY_CENOURA, "Câmera IP 4 MP DEMO", "produto", "CFTV", "un", 620, 410, "Equipamento fictício para composição de orçamento."],
      ["cts-nvr", COMPANY_CENOURA, "Gravador NVR 8 canais DEMO", "produto", "CFTV", "un", 1250, 870, "Equipamento fictício para composição de orçamento."],
      ["cts-poe-switch", COMPANY_CENOURA, "Switch PoE 8 portas DEMO", "produto", "CFTV", "un", 780, 520, "Equipamento fictício para composição de orçamento."],
      ["cts-cable", COMPANY_CENOURA, "Cabo de rede Cat6 DEMO", "material", "Cabeamento", "m", 6.5, 3.2, "Material demonstrativo; não representa saldo de estoque."],
      ["cts-connector", COMPANY_CENOURA, "Conector de rede DEMO", "material", "Cabeamento", "un", 4.5, 1.8, "Material demonstrativo; não representa saldo de estoque."],
      ["acegua-installation", COMPANY_ACEGUA, "Instalação de sistema de segurança", "servico", "Instalação", "servico", 480, 250, "Instalação fictícia de equipamentos de segurança."],
      ["acegua-rental", COMPANY_ACEGUA, "Locação mensal de kit CFTV DEMO", "servico", "Locação", "mês", 540, 270, "Serviço demonstrativo de locação, sem cadastro de contrato."],
      ["acegua-monitoring", COMPANY_ACEGUA, "Monitoramento terceirizado DEMO", "servico", "Monitoramento", "mês", 310, 190, "Serviço fictício de monitoramento terceirizado."],
      ["acegua-camera", COMPANY_ACEGUA, "Câmera IP externa DEMO", "produto", "CFTV", "un", 650, 430, "Equipamento fictício para composição de orçamento."],
      ["acegua-nvr", COMPANY_ACEGUA, "Gravador NVR 4 canais DEMO", "produto", "CFTV", "un", 980, 690, "Equipamento fictício para composição de orçamento."],
      ["acegua-alarm", COMPANY_ACEGUA, "Central de alarme DEMO", "produto", "Alarme", "un", 890, 610, "Equipamento fictício para composição de orçamento."],
      ["acegua-battery", COMPANY_ACEGUA, "Bateria auxiliar DEMO", "material", "Alarme", "un", 145, 85, "Material demonstrativo; não representa saldo de estoque."],
      ["acegua-cable", COMPANY_ACEGUA, "Cabo de rede externo DEMO", "material", "Cabeamento", "m", 7.2, 4, "Material demonstrativo; não representa saldo de estoque."],
      ["cts-stock-camera", COMPANY_CENOURA, "Câmera para estoque DEMO", "produto", "CFTV", "un", 620, 410, "Item fictício para movimentações de estoque."],
      ["acegua-stock-cable", COMPANY_ACEGUA, "Cabo para estoque DEMO", "material", "Cabeamento", "m", 7.2, 4, "Item fictício para movimentações de estoque."],
    ].map(([key, company, name, kind, category, unit, price, costPrice, description]) => ({
      id: makeId("catalog", key),
      name,
      kind,
      category,
      company,
      unit,
      price,
      costPrice,
      reference: `DEMO-${key.toUpperCase()}`,
      isActive: true,
      tracksStock: key.includes("-stock-"),
      description,
      image: "",
    }));
    const catalogByKey = new Map(catalogItems.map((item) => [item.id.replace("demo-seed-v1-catalog-", ""), item]));

    function makeQuoteLine(quoteKey, lineNumber, catalogKey, quantity) {
      const item = catalogByKey.get(catalogKey);
      return {
        id: makeId("quote-line", `${quoteKey}-${lineNumber}`),
        catalogItemId: item.id,
        catalogDescription: item.description,
        kind: item.kind,
        unit: item.unit,
        description: item.name,
        quantity,
        unitPrice: item.price,
        visible: true,
      };
    }

    function totalFor(lines, discount = 0) {
      const subtotalCents = lines.reduce(
        (total, line) => total + Math.round(line.quantity * line.unitPrice * 100),
        0,
      );
      return (subtotalCents - Math.round(discount * 100)) / 100;
    }

    function makeQuote(key, company, clientKey, status, dateOffset, lineSpecs, notes, discount = 0) {
      const client = clientsByKey.get(clientKey);
      const quoteItems = lineSpecs.map(([catalogKey, quantity], index) =>
        makeQuoteLine(key, index + 1, catalogKey, quantity));
      const name = quoteItems.map((item) => item.description).join(" + ");
      return {
        id: makeId("order", key),
        client: client.name,
        clientId: client.id,
        sourceQuoteId: null,
        service: name,
        date: dateAtOffset(baseDate, dateOffset),
        value: totalFor(quoteItems, discount),
        status,
        company,
        quoteItems,
        serviceOrderItems: [],
        quoteDiscount: discount,
        quoteValidityDays: 15,
        quoteNotes: notes,
        serviceAddress: client.address,
        assignedTechnician: "",
        arrivalNotes: "",
        workPerformed: "",
        arrivalPhotos: [],
        exitPhotos: [],
        completionOverrideReason: "",
      };
    }

    function orderItemsFor(orderId, company, lines, statuses, createdAt, preserveQuoteLineIds = false) {
      return lines.map((line, index) => {
        const catalogItem = catalogByKey.get(line.catalogItemId.replace("demo-seed-v1-catalog-", ""));
        const status = statuses[index] || "pending";
        return {
          id: makeId("order-item", `${orderId.replace("demo-seed-v1-order-", "")}-${index + 1}`),
          serviceOrderId: orderId,
          catalogItemId: line.catalogItemId,
          sourceQuoteLineId: preserveQuoteLineIds ? line.id || null : null,
          name: line.description,
          description: line.catalogDescription || catalogItem.description,
          kind: line.kind || catalogItem.kind,
          unit: line.unit || catalogItem.unit,
          plannedQuantity: Number(line.quantity),
          executedQuantity: status === "completed" ? Number(line.quantity) : 0,
          status,
          notes: status === "completed" ? "Item concluído no cenário fictício." : "",
          costUnitPrice: catalogItem.costPrice,
          saleUnitPrice: Number(line.unitPrice),
          createdAt,
          updatedAt: createdAt,
        };
      });
    }

    function makeConvertedOrder(key, company, quote, status, dateOffset, itemStatuses, workPerformed = "") {
      const client = clientsByKey.get(quote.clientId.replace("demo-seed-v1-client-", ""));
      const id = makeId("order", key);
      const now = timestampAtOffset(baseDate, dateOffset);
      return {
        ...quote,
        id,
        client: client.name,
        clientId: client.id,
        sourceQuoteId: quote.id,
        service: quote.service,
        date: dateAtOffset(baseDate, dateOffset),
        status,
        company,
        quoteItems: quote.quoteItems.map((item) => ({ ...item })),
        serviceOrderItems: orderItemsFor(id, company, quote.quoteItems, itemStatuses, now, true),
        serviceAddress: client.address,
        assignedTechnician: "Equipe técnica DEMO",
        arrivalNotes: status === "andamento" || status === "concluida" ? "Chegada registrada no cenário de demonstração." : "",
        workPerformed,
        arrivalPhotos: [],
        exitPhotos: [],
        completionOverrideReason: "",
      };
    }

    function makeStandaloneOrder(key, company, clientKey, status, dateOffset, lines, workPerformed = "", overrideReason = "") {
      const client = clientsByKey.get(clientKey);
      const id = makeId("order", key);
      const date = dateAtOffset(baseDate, dateOffset);
      const createdAt = timestampAtOffset(baseDate, dateOffset);
      const quoteLines = lines.map(([catalogKey, quantity], index) =>
        makeQuoteLine(key, index + 1, catalogKey, quantity));
      return {
        id,
        client: client.name,
        clientId: client.id,
        sourceQuoteId: null,
        service: quoteLines.map((item) => item.description).join(" + "),
        date,
        value: totalFor(quoteLines),
        status,
        company,
        quoteItems: [],
        serviceOrderItems: orderItemsFor(id, company, quoteLines, lines.map(() => status === "concluida" ? "completed" : "pending"), createdAt),
        quoteDiscount: 0,
        quoteValidityDays: 15,
        quoteNotes: "",
        serviceAddress: client.address,
        assignedTechnician: status === "orcamento" ? "" : "Equipe técnica DEMO",
        arrivalNotes: status === "concluida" ? "Atendimento concluído no cenário fictício." : "",
        workPerformed,
        arrivalPhotos: [],
        exitPhotos: [],
        completionOverrideReason: overrideReason,
      };
    }

    const quotes = [
      makeQuote(
        "cts-quote-pending-cftv",
        COMPANY_CENOURA,
        "cts-residencial-lago-azul",
        "orcamento",
        8,
        [["cts-camera", 2], ["cts-nvr", 1], ["cts-installation", 3], ["cts-cable", 35]],
        "Proposta fictícia para ampliação de CFTV; aguardando retorno.",
      ),
      makeQuote(
        "cts-quote-approved-install",
        COMPANY_CENOURA,
        "cts-oficina-pampa",
        "agendada",
        2,
        [["cts-camera", 2], ["cts-installation", 2], ["cts-cable", 20]],
        "Orçamento fictício aprovado e convertido em ordem de serviço.",
        40,
      ),
      makeQuote(
        "cts-quote-approved-maintenance",
        COMPANY_CENOURA,
        "cts-sitio-ventos",
        "agendada",
        -2,
        [["cts-maintenance", 1], ["cts-remote-setup", 1]],
        "Orçamento fictício aprovado para manutenção e configuração remota.",
      ),
      makeQuote(
        "acegua-quote-pending-rental",
        COMPANY_ACEGUA,
        "acegua-estancia-modelo",
        "orcamento",
        10,
        [["acegua-rental", 2], ["acegua-installation", 1], ["acegua-camera", 2]],
        "Proposta fictícia de locação de equipamentos; sem contrato cadastrado.",
      ),
      makeQuote(
        "acegua-quote-approved-install",
        COMPANY_ACEGUA,
        "acegua-comercio-fronteira",
        "agendada",
        4,
        [["acegua-camera", 2], ["acegua-nvr", 1], ["acegua-installation", 2]],
        "Orçamento fictício aprovado para instalação. Equipamentos e monitoramento descritos apenas nos campos existentes.",
      ),
      makeQuote(
        "acegua-quote-approved-monitoring",
        COMPANY_ACEGUA,
        "acegua-residencia-ipe",
        "agendada",
        -3,
        [["acegua-monitoring", 1], ["acegua-battery", 1]],
        "Proposta fictícia de monitoramento terceirizado e troca de bateria.",
      ),
    ];
    const quotesById = new Map(quotes.map((quote) => [quote.id, quote]));

    const completedCtsReason = "Fotos de chegada e saída não foram registradas neste cenário demonstrativo.";
    const completedAceguaReason = "Registro fotográfico omitido apenas para este cenário fictício de demonstração.";
    const orders = [
      ...quotes,
      makeConvertedOrder(
        "cts-os-scheduled-install",
        COMPANY_CENOURA,
        quotesById.get(makeId("order", "cts-quote-approved-install")),
        "agendada",
        2,
        ["pending", "pending", "pending"],
      ),
      makeConvertedOrder(
        "cts-os-in-progress-maintenance",
        COMPANY_CENOURA,
        quotesById.get(makeId("order", "cts-quote-approved-maintenance")),
        "andamento",
        -1,
        ["completed", "in_progress"],
        "Inspeção realizada; configuração remota em andamento.",
      ),
      makeStandaloneOrder(
        "cts-os-completed-install",
        COMPANY_CENOURA,
        "cts-casa-modelo",
        "concluida",
        -18,
        [["cts-camera", 1], ["cts-installation", 1], ["cts-cable", 25]],
        "Instalação fictícia concluída; teste do gravador e da imagem realizado.",
        completedCtsReason,
      ),
      makeStandaloneOrder(
        "cts-os-upcoming-maintenance",
        COMPANY_CENOURA,
        "cts-residencial-lago-azul",
        "agendada",
        6,
        [["cts-maintenance", 1]],
      ),
      makeConvertedOrder(
        "acegua-os-scheduled-install",
        COMPANY_ACEGUA,
        quotesById.get(makeId("order", "acegua-quote-approved-install")),
        "agendada",
        4,
        ["pending", "pending", "pending"],
      ),
      makeConvertedOrder(
        "acegua-os-in-progress-monitoring",
        COMPANY_ACEGUA,
        quotesById.get(makeId("order", "acegua-quote-approved-monitoring")),
        "andamento",
        -2,
        ["completed", "in_progress"],
        "Verificação local concluída; acompanhamento de monitoramento em andamento.",
      ),
      makeStandaloneOrder(
        "acegua-os-completed-rental",
        COMPANY_ACEGUA,
        "acegua-condominio-campo",
        "concluida",
        -20,
        [["acegua-rental", 4], ["acegua-installation", 1], ["acegua-camera", 1]],
        "Instalação fictícia concluída; locação e monitoramento descritos na observação da proposta.",
        completedAceguaReason,
      ),
      makeStandaloneOrder(
        "acegua-os-today-install",
        COMPANY_ACEGUA,
        "acegua-estancia-modelo",
        "agendada",
        0,
        [["acegua-installation", 1], ["acegua-battery", 1]],
      ),
    ];
    const ordersById = new Map(orders.map((order) => [order.id, order]));

    const ctsCompleted = ordersById.get(makeId("order", "cts-os-completed-install"));
    const aceguaCompleted = ordersById.get(makeId("order", "acegua-os-completed-rental"));
    const ctsInProgress = ordersById.get(makeId("order", "cts-os-in-progress-maintenance"));
    const aceguaInProgress = ordersById.get(makeId("order", "acegua-os-in-progress-monitoring"));
    const reportedAt = baseDate.toISOString();

    function makeDeclaration(key, order, receivedAmount, status) {
      const totalAmount = order.value;
      const balanceAmount = totalAmount - receivedAmount;
      const receivedDate = dateAtOffset(baseDate, -18);
      const dueDate = dateAtOffset(baseDate, 14);
      const isApproved = status === "approved";
      return {
        id: makeId("declaration", key),
        serviceOrderId: order.id,
        serviceOrderReference: order.id,
        clientId: order.clientId,
        company: order.company,
        totalAmount,
        declaredStatus: receivedAmount > 0 ? "partially_paid" : "unpaid",
        declaredReceivedAmount: receivedAmount,
        declaredBalanceAmount: balanceAmount,
        declaredReceivedDate: receivedAmount > 0 ? receivedDate : "",
        declaredPaymentMethod: receivedAmount > 0 ? "Pix (DEMO)" : "",
        declaredDueDate: balanceAmount > 0 ? dueDate : "",
        declaredTerms: "Condição fictícia de demonstração.",
        declaredNotes: "Registro exclusivamente demonstrativo.",
        status,
        reportedByName: "Coordenação DEMO",
        reportedAt,
        reviewedByName: isApproved ? "Coordenação DEMO" : "",
        reviewedAt: isApproved ? reportedAt : "",
        rejectionReason: "",
        confirmedReceivedAmount: isApproved ? receivedAmount : null,
        confirmedBalanceAmount: isApproved ? balanceAmount : null,
        confirmedReceivedDate: isApproved && receivedAmount > 0 ? receivedDate : "",
        confirmedPaymentMethod: isApproved && receivedAmount > 0 ? "Pix (DEMO)" : "",
        confirmedDueDate: isApproved && balanceAmount > 0 ? dueDate : "",
      };
    }

    const ctsDeclaration = makeDeclaration("cts-completed", ctsCompleted, 400, "approved");
    const aceguaDeclaration = makeDeclaration("acegua-completed", aceguaCompleted, 1200, "approved");
    const pendingCtsDeclaration = makeDeclaration("cts-in-progress", ctsInProgress, 0, "pending");
    const pendingAceguaDeclaration = makeDeclaration("acegua-in-progress", aceguaInProgress, 0, "pending");
    const financialDeclarations = [
      ctsDeclaration,
      pendingCtsDeclaration,
      aceguaDeclaration,
      pendingAceguaDeclaration,
    ];

    function makeReceivable(key, declaration, amountPaid) {
      const balanceDue = declaration.totalAmount
        - Number(declaration.confirmedReceivedAmount || 0)
        - amountPaid;
      return {
        id: makeId("receivable", key),
        declarationId: declaration.id,
        serviceOrderId: declaration.serviceOrderId,
        serviceOrderReference: declaration.serviceOrderReference,
        clientId: declaration.clientId,
        company: declaration.company,
        totalAmount: declaration.totalAmount,
        initialReceivedAmount: Number(declaration.confirmedReceivedAmount || 0),
        amountPaid,
        balanceDue,
        dueDate: dateAtOffset(baseDate, 14),
        terms: "Saldo fictício para demonstração.",
        status: balanceDue <= 0 ? "paid" : amountPaid > 0 ? "partial" : "open",
        createdAt: reportedAt,
      };
    }

    const ctsReceivable = makeReceivable("cts-completed", ctsDeclaration, 150);
    const aceguaReceivable = makeReceivable("acegua-completed", aceguaDeclaration, 500);
    const receivables = [ctsReceivable, aceguaReceivable];

    function makePayment(key, receivable, amount, dateOffset) {
      return {
        id: makeId("payment", key),
        requestId: makeId("request", key),
        receivableId: receivable.id,
        company: receivable.company,
        walletId: makeId("wallet", receivable.company === COMPANY_CENOURA ? "cts-brl" : "acegua-brl"),
        amount,
        paymentDate: dateAtOffset(baseDate, dateOffset),
        paymentMethod: "Pix (DEMO)",
        notes: "Pagamento fictício recebido.",
        reportedByName: "Financeiro DEMO",
        createdAt: timestampAtOffset(baseDate, dateOffset),
      };
    }

    const receivablePayments = [
      makePayment("cts-partial", ctsReceivable, 150, -2),
      makePayment("acegua-partial", aceguaReceivable, 500, -1),
    ];

    const financialWallets = [
      { key: "cts-brl", company: COMPANY_CENOURA, name: "Caixa principal (DEMO)", currency: "BRL", openingBalance: 1250 },
      { key: "cts-brl-reserve", company: COMPANY_CENOURA, name: "Reserva em reais (DEMO)", currency: "BRL", openingBalance: 850 },
      { key: "cts-uyu", company: COMPANY_CENOURA, name: "Carteira uruguaia (DEMO)", currency: "UYU", openingBalance: 4500 },
      { key: "cts-uyu-reserve", company: COMPANY_CENOURA, name: "Reserva em pesos (DEMO)", currency: "UYU", openingBalance: 6200 },
      { key: "acegua-brl", company: COMPANY_ACEGUA, name: "Conta operacional (DEMO)", currency: "BRL", openingBalance: 3200 },
      { key: "acegua-brl-cash", company: COMPANY_ACEGUA, name: "Caixa de atendimento (DEMO)", currency: "BRL", openingBalance: 780 },
      { key: "acegua-uyu", company: COMPANY_ACEGUA, name: "Dinheiro em pesos (DEMO)", currency: "UYU", openingBalance: 7200 },
      { key: "acegua-uyu-reserve", company: COMPANY_ACEGUA, name: "Reserva em pesos (DEMO)", currency: "UYU", openingBalance: 9500 },
    ].map((wallet) => ({
      id: makeId("wallet", wallet.key),
      company: wallet.company,
      name: wallet.name,
      description: "Carteira fictícia do ambiente DEMO.",
      kind: "Conta",
      currency: wallet.currency,
      icon: wallet.currency === "BRL" ? "R$" : "$U",
      color: wallet.currency === "BRL" ? "#a40a10" : "#216e53",
      openingBalance: wallet.openingBalance,
      openingDate: dateAtOffset(baseDate, -30),
      status: "active",
      createdBy: null,
      createdAt: timestampAtOffset(baseDate, -30),
      updatedAt: timestampAtOffset(baseDate, -30),
    }));

    const financialExchangeRates = [COMPANY_CENOURA, COMPANY_ACEGUA].map((company, index) => ({
      id: makeId("exchange-rate", index === 0 ? "cts" : "acegua"),
      company,
      sourceCurrency: "BRL",
      targetCurrency: "UYU",
      rate: index === 0 ? 7.42 : 7.5,
      effectiveAt: dateAtOffset(baseDate, -30),
      createdByName: "Financeiro DEMO",
      createdBy: null,
      createdAt: timestampAtOffset(baseDate, 0),
    }));

    function makeTransfer(key, company, sourceWalletKey, destinationWalletKey, sourceAmount, destinationAmount, feeAmount, dateOffset) {
      const sourceWallet = financialWallets.find((wallet) => wallet.id === makeId("wallet", sourceWalletKey));
      const destinationWallet = financialWallets.find((wallet) => wallet.id === makeId("wallet", destinationWalletKey));
      const rate = sourceWallet.currency === destinationWallet.currency
        ? null
        : financialExchangeRates.find((entry) => entry.company === company);
      return {
        id: makeId("transfer", key),
        requestId: makeId("transfer-request", key),
        company,
        transferType: "transfer",
        sourceWalletId: sourceWallet.id,
        destinationWalletId: destinationWallet.id,
        sourceCurrency: sourceWallet.currency,
        destinationCurrency: destinationWallet.currency,
        sourceAmount,
        destinationAmount,
        feeAmount,
        fxSnapshotRate: rate ? rate.rate : null,
        fxSnapshotEffectiveAt: rate ? rate.effectiveAt : "",
        fxRateOverridden: false,
        fxOverrideReason: "",
        transferDate: dateAtOffset(baseDate, dateOffset),
        transferredAt: timestampAtOffset(baseDate, dateOffset),
        description: `Transferência fictícia ${key}.`,
        status: "completed",
        reversalOf: "",
        reversalId: "",
        reversalReason: "",
        reversedAt: "",
        reversedByName: "",
        createdByName: "Financeiro DEMO",
        createdAt: timestampAtOffset(baseDate, dateOffset),
      };
    }

    const financialTransfers = [
      makeTransfer("cts-brl-between-accounts", COMPANY_CENOURA, "cts-brl", "cts-brl-reserve", 80, 80, 1.25, -15),
      makeTransfer("cts-uyu-between-wallets", COMPANY_CENOURA, "cts-uyu", "cts-uyu-reserve", 300, 300, 0, -14),
      makeTransfer("cts-brl-to-uyu", COMPANY_CENOURA, "cts-brl", "cts-uyu", 50, 371, 0, -13),
      makeTransfer("cts-uyu-to-brl", COMPANY_CENOURA, "cts-uyu", "cts-brl", 371, 50, 0, -12),
      makeTransfer("acegua-brl-between-accounts", COMPANY_ACEGUA, "acegua-brl", "acegua-brl-cash", 100, 100, 0.75, -11),
    ];

    function makeTransaction(key, company, kind, description, category, amount, dateOffset, order) {
      const rate = financialExchangeRates.find((entry) => entry.company === company);
      return {
        id: makeId("transaction", key),
        kind,
        description,
        category,
        amount,
        company,
        walletId: makeId("wallet", company === COMPANY_CENOURA ? "cts-brl" : "acegua-brl"),
        currency: "BRL",
        fxSnapshotRate: rate.rate,
        fxSnapshotEffectiveAt: rate.effectiveAt,
        date: dateAtOffset(baseDate, dateOffset),
        serviceOrderId: order ? order.id : "",
        clientId: order ? order.clientId : null,
      };
    }

    const financialTransferFeeTransactions = financialTransfers
      .filter((transfer) => transfer.feeAmount > 0)
      .map((transfer) => ({
        id: makeId("transfer-fee", transfer.id),
        kind: "despesa",
        description: `Tarifa da transferência ${transfer.id}`,
        category: "Tarifa bancária ou de conversão",
        amount: transfer.feeAmount,
        company: transfer.company,
        date: transfer.transferDate,
        walletId: transfer.sourceWalletId,
        currency: transfer.sourceCurrency,
        fxSnapshotRate: transfer.fxSnapshotRate,
        fxSnapshotEffectiveAt: transfer.fxSnapshotEffectiveAt,
        financialTransferId: transfer.id,
      }));

    const financialTransactions = [
      makeTransaction("cts-initial-receipt", COMPANY_CENOURA, "receita", "Recebimento inicial OS DEMO", "Serviço", 400, -18, ctsCompleted),
      makeTransaction("cts-receivable-payment", COMPANY_CENOURA, "receita", "Pagamento parcial OS DEMO", "Serviço", 150, -2, ctsCompleted),
      makeTransaction("cts-order-materials", COMPANY_CENOURA, "despesa", "Materiais da instalação DEMO", "Materiais", 190, -17, ctsCompleted),
      makeTransaction("cts-operational-expense", COMPANY_CENOURA, "despesa", "Despesa operacional demonstrativa", "Operacional", 85, -3, null),
      makeTransaction("acegua-initial-receipt", COMPANY_ACEGUA, "receita", "Recebimento inicial OS DEMO", "Serviço", 1200, -20, aceguaCompleted),
      makeTransaction("acegua-receivable-payment", COMPANY_ACEGUA, "receita", "Pagamento parcial OS DEMO", "Serviço", 500, -1, aceguaCompleted),
      makeTransaction("acegua-equipment-expense", COMPANY_ACEGUA, "despesa", "Equipamento aplicado na OS DEMO", "Equipamentos", 650, -19, aceguaCompleted),
      makeTransaction("acegua-outsourced-monitoring", COMPANY_ACEGUA, "despesa", "Serviço terceirizado DEMO", "Monitoramento", 190, -4, aceguaCompleted),
      ...financialTransferFeeTransactions,
    ];

    const roles = [
      {
        id: makeId("role", "coordination"),
        name: "Coordenação DEMO",
        description: "Cargo fictício para navegar pelos cenários de demonstração.",
        permissions: Object.fromEntries([
          "dashboard.view",
          "orders.view",
          "orders.create",
          "orders.edit",
          "orders.complete",
          "orders.complete_with_exception",
          "orders.delete",
          "clients.view",
          "clients.create",
          "clients.edit",
          "clients.delete",
          "catalog.view",
          "catalog.create",
          "catalog.edit",
          "catalog.delete",
          "finance.view",
          "finance.create",
          "finance.edit",
          "finance.delete",
          "team.view",
          "users.manage",
          "users.delete",
          "roles.manage",
          "roles.delete",
        ].map((permission) => [permission, true])),
        hierarchy: 100,
        isSystem: false,
        createdAt: reportedAt,
        updatedAt: reportedAt,
      },
      {
        id: makeId("role", "operation"),
        name: "Operação DEMO",
        description: "Cargo fictício para demonstrar o fluxo operacional.",
        permissions: Object.fromEntries([
          "dashboard.view",
          "orders.view",
          "orders.create",
          "orders.edit",
          "orders.complete",
          "clients.view",
          "clients.create",
          "clients.edit",
          "catalog.view",
        ].map((permission) => [permission, true])),
        hierarchy: 30,
        isSystem: false,
        createdAt: reportedAt,
        updatedAt: reportedAt,
      },
      {
        id: makeId("role", "finance"),
        name: "Financeiro DEMO",
        description: "Cargo fictício para demonstrar recebimentos e despesas.",
        permissions: Object.fromEntries([
          "dashboard.view",
          "orders.view",
          "clients.view",
          "catalog.view",
          "finance.view",
          "finance.create",
          "finance.edit",
        ].map((permission) => [permission, true])),
        hierarchy: 50,
        isSystem: false,
        createdAt: reportedAt,
        updatedAt: reportedAt,
      },
      {
        id: makeId("role", "stock"),
        name: "Estoque DEMO",
        description: "Cargo fictício para consultar e movimentar estoque.",
        permissions: { "stock.view": true, "stock.move": true },
        hierarchy: 30,
        isSystem: false,
        createdAt: reportedAt,
        updatedAt: reportedAt,
      },
    ];

    const coordinationUserId = makeId("user", "coordination");
    const userProfiles = [
      {
        id: coordinationUserId,
        userId: coordinationUserId,
        full_name: "Coordenação DEMO",
        email: "coordenacao@demo.invalid",
        roleId: makeId("role", "coordination"),
        companies: [COMPANY_CENOURA, COMPANY_ACEGUA],
        can_complete_orders_with_exception: true,
        createdAt: reportedAt,
      },
      {
        id: makeId("user", "cts-operator"),
        userId: makeId("user", "cts-operator"),
        full_name: "Operação Cenoura DEMO",
        email: "operacao.cenoura@demo.invalid",
        roleId: makeId("role", "operation"),
        companies: [COMPANY_CENOURA],
        can_complete_orders_with_exception: false,
        createdAt: reportedAt,
      },
      {
        id: makeId("user", "acegua-finance"),
        userId: makeId("user", "acegua-finance"),
        full_name: "Financeiro Aceguá DEMO",
        email: "financeiro.acegua@demo.invalid",
        roleId: makeId("role", "finance"),
        companies: [COMPANY_ACEGUA],
        can_complete_orders_with_exception: false,
        createdAt: reportedAt,
      },
      {
        id: makeId("user", "stock"),
        userId: makeId("user", "stock"),
        full_name: "Estoque DEMO",
        email: "estoque@demo.invalid",
        roleId: makeId("role", "stock"),
        companies: [COMPANY_CENOURA, COMPANY_ACEGUA],
        can_complete_orders_with_exception: false,
        createdAt: reportedAt,
      },
    ];

    const completionOverrides = [
      {
        id: makeId("completion-override", "cts-completed-install"),
        serviceOrderId: ctsCompleted.id,
        company: COMPANY_CENOURA,
        actorUserId: coordinationUserId,
        actorName: "Coordenação DEMO",
        reason: completedCtsReason,
        skippedRequirements: ["arrival_photos", "exit_photos"],
        createdAt: timestampAtOffset(baseDate, -18),
      },
      {
        id: makeId("completion-override", "acegua-completed-rental"),
        serviceOrderId: aceguaCompleted.id,
        company: COMPANY_ACEGUA,
        actorUserId: coordinationUserId,
        actorName: "Coordenação DEMO",
        reason: completedAceguaReason,
        skippedRequirements: ["arrival_photos", "exit_photos"],
        createdAt: timestampAtOffset(baseDate, -20),
      },
    ];

    return {
      seededAt: baseDate.toISOString(),
      collections: {
        clients,
        catalogItems,
        orders,
        financialTransactions,
        financialWallets,
        financialExchangeRates,
        financialTransfers,
        financialDeclarations,
        receivables,
        receivablePayments,
        completionOverrides,
        roles,
        userProfiles,
      },
    };
  }

  async function initialize(options = {}) {
    const api = global.AceguaDemoIndexedDB;
    if (!api) throw new Error("O provedor IndexedDB DEMO não foi carregado.");

    const baseDate = options.now === undefined ? new Date() : new Date(options.now);
    if (!Number.isFinite(baseDate.getTime())) throw new TypeError("A data base do seed é inválida.");
    const seed = buildSeedData(baseDate);
    const ownsProvider = !options.provider;
    const provider = options.provider || api.createProvider({
      databaseName: options.databaseName || api.databaseName,
    });
    const expectedDatabaseName = options.databaseName
      || (options.provider ? provider.databaseName : api.databaseName);
    if (!provider || typeof provider.initializeSeed !== "function"
      || provider.databaseName !== expectedDatabaseName) {
      if (ownsProvider) provider.close();
      throw new Error("O provider informado não corresponde ao banco DEMO solicitado.");
    }

    try {
      return await provider.initializeSeed(SEED_VERSION, seed.collections, { seededAt: seed.seededAt });
    } finally {
      if (ownsProvider) provider.close();
    }
  }

  global.AceguaDemoSeed = Object.freeze({
    version: SEED_VERSION,
    initialize,
  });
})(globalThis);
