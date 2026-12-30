(function initializeFinancialWorkflows(global) {
  "use strict";

  function cents(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount)) throw new TypeError("Valor financeiro inválido.");
    return Math.round(amount * 100);
  }

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function dueDateAlertState(dueDate, today, daysAhead) {
    if (!validDate(today) || !Number.isInteger(daysAhead) || daysAhead < 0) {
      throw new TypeError("Período de alerta financeiro inválido.");
    }
    if (!validDate(dueDate)) return null;
    if (dueDate < today) return "overdue";
    const lastAlertDate = new Date(`${today}T00:00:00.000Z`);
    lastAlertDate.setUTCDate(lastAlertDate.getUTCDate() + daysAhead);
    return dueDate <= lastAlertDate.toISOString().slice(0, 10) ? "upcoming" : null;
  }

  function orderPaymentState(order, declarations, receivables) {
    if (!order || order.status !== "concluida") return null;
    const declaration = declarations.find((entry) => entry.serviceOrderId === order.id
      && entry.company === order.company && ["pending", "approved"].includes(entry.status));
    if (!declaration) return "unreported";
    if (declaration.status === "pending") return "review";
    const receivable = receivables.find((entry) => entry.serviceOrderId === order.id
      && entry.company === order.company && String(entry.declarationId) === String(declaration.id));
    if (receivable) {
      const balance = Number(receivable.balanceDue);
      const received = Number(receivable.initialReceivedAmount) + Number(receivable.amountPaid);
      if (!Number.isFinite(balance) || balance < 0 || !Number.isFinite(received) || received < 0) return "unavailable";
      if (balance > 0) return received > 0 ? "partial" : "pending";
      return received > 0 ? "paid" : "no_amount";
    }
    const balance = Number(declaration.confirmedBalanceAmount);
    const received = Number(declaration.confirmedReceivedAmount);
    if (declaration.confirmedBalanceAmount === null || declaration.confirmedReceivedAmount === null
      || !Number.isFinite(balance) || balance !== 0 || !Number.isFinite(received) || received < 0) return "unavailable";
    return received > 0 ? "paid" : "no_amount";
  }

  function walletMovements(wallet, data, from, to) {
    if (!wallet || !validDate(from) || !validDate(to) || from > to) {
      throw new TypeError("Carteira ou período de conciliação inválido.");
    }
    const movements = [];
    (data.transactions || []).forEach((entry) => {
      if (entry.company !== wallet.company || entry.walletId !== wallet.id || !validDate(entry.date)
        || entry.date < wallet.openingDate || entry.date < from || entry.date > to) return;
      const isReversal = Boolean(entry.payableReversalOf);
      const sign = entry.kind === "receita" ? 1 : -1;
      movements.push({
        id: `transaction:${entry.id}`,
        date: entry.date,
        description: entry.description || "Movimentação financeira",
        amount: cents(entry.amount) * sign,
        currency: entry.currency || wallet.currency,
        type: isReversal ? "Estorno de despesa" : entry.financialTransferId || entry.payableFee
          ? "Tarifa de transferência" : entry.kind === "receita" ? "Receita" : "Despesa",
        sourceId: entry.id,
      });
    });
    (data.transfers || []).forEach((entry) => {
      if (entry.company !== wallet.company || !["completed", "reversed"].includes(entry.status)
        || !validDate(entry.transferDate) || entry.transferDate < wallet.openingDate
        || entry.transferDate < from || entry.transferDate > to) return;
      if (entry.sourceWalletId === wallet.id) movements.push({
        id: `transfer:${entry.id}:source`,
        date: entry.transferDate,
        description: `${entry.transferType === "reversal" ? "Estorno de transferência" : "Transferência enviada"} · ${entry.description || entry.id}`,
        amount: -cents(entry.sourceAmount),
        currency: entry.sourceCurrency,
        type: entry.transferType === "reversal" ? "Estorno de transferência" : "Transferência enviada",
        sourceId: entry.id,
      });
      if (entry.destinationWalletId === wallet.id) movements.push({
        id: `transfer:${entry.id}:destination`,
        date: entry.transferDate,
        description: `${entry.transferType === "reversal" ? "Estorno de transferência" : "Transferência recebida"} · ${entry.description || entry.id}`,
        amount: cents(entry.destinationAmount),
        currency: entry.destinationCurrency,
        type: entry.transferType === "reversal" ? "Estorno de transferência" : "Transferência recebida",
        sourceId: entry.id,
      });
    });
    return movements.sort((left, right) => left.date.localeCompare(right.date)
      || left.id.localeCompare(right.id));
  }

  function walletBalanceAt(wallet, date, data) {
    if (!wallet || !validDate(date) || !validDate(wallet.openingDate)) {
      throw new TypeError("Carteira ou data de saldo inválida.");
    }
    if (date < wallet.openingDate) return 0;
    const opening = cents(wallet.openingBalance || 0);
    const movements = walletMovements(wallet, data, wallet.openingDate, date);
    return opening + movements.reduce((total, entry) => total + entry.amount, 0);
  }

  function reconcile(wallet, input, data) {
    if (!input || !validDate(input.periodStart) || !validDate(input.periodEnd)
      || input.periodStart > input.periodEnd) {
      throw new TypeError("Período de conciliação inválido.");
    }
    const movements = walletMovements(wallet, data, input.periodStart, input.periodEnd);
    const previousDate = new Date(`${input.periodStart}T00:00:00.000Z`);
    previousDate.setUTCDate(previousDate.getUTCDate() - 1);
    const openingDate = previousDate.toISOString().slice(0, 10);
    const calculatedOpening = openingDate < wallet.openingDate
      ? 0
      : walletBalanceAt(wallet, openingDate, data);
    const calculatedClosing = walletBalanceAt(wallet, input.periodEnd, data);
    const matched = new Set(Array.isArray(input.matchedMovementIds) ? input.matchedMovementIds : []);
    const statementOpening = cents(input.statementOpening);
    const statementClosing = cents(input.statementClosing);
    return {
      movements,
      calculatedOpening,
      calculatedClosing,
      openingDifference: statementOpening - calculatedOpening,
      closingDifference: statementClosing - calculatedClosing,
      matchedCount: movements.filter((entry) => matched.has(entry.id)).length,
      pendingCount: movements.filter((entry) => !matched.has(entry.id)).length,
    };
  }

  function accountPayableBalance(account, payments, reversedPaymentIds) {
    const paid = (payments || []).filter((entry) => entry.payableId === account.id
      && !reversedPaymentIds.has(entry.id))
      .reduce((sum, entry) => sum + cents(entry.principal), 0);
    return Math.max(0, cents(account.amount) - paid);
  }

  function summarize(input) {
    const byCompanyCurrency = new Map();
    const categories = new Map();
    const walletTotals = new Map();
    const convertedByCompany = new Map();
    const missingRate = new Set();
    const reversalIds = new Set((input.transactions || [])
      .filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
    const range = (date) => validDate(date) && (!input.from || date >= input.from)
      && (!input.to || date <= input.to);
    const companyAllowed = (company) => (!input.company || input.company === "todas"
      || company === input.company);

    (input.transactions || []).filter((entry) => range(entry.date) && companyAllowed(entry.company))
      .forEach((entry) => {
        const currency = entry.currency || "BRL";
        const isReversal = Boolean(entry.payableReversalOf);
        const type = isReversal ? "expenseReversal" : entry.kind === "receita" ? "income" : "expense";
        const key = `${entry.company}|${currency}`;
        if (!byCompanyCurrency.has(key)) {
          byCompanyCurrency.set(key, { company: entry.company, currency, income: 0, expense: 0, expenseReversal: 0 });
        }
        const amount = cents(entry.amount);
        const group = byCompanyCurrency.get(key);
        if (type === "income") group.income += amount;
        if (type === "expense") group.expense += amount;
        if (type === "expenseReversal") group.expenseReversal += amount;
        const categoryKey = `${entry.company}|${currency}|${isReversal ? "Estorno de despesa" : entry.category || "Sem categoria"}`;
        categories.set(categoryKey, (categories.get(categoryKey) || 0) + amount * (isReversal ? -1 : entry.kind === "receita" ? 1 : -1));
        if (entry.walletId) {
          const walletKey = `${entry.company}|${entry.walletId}|${currency}`;
          walletTotals.set(walletKey, (walletTotals.get(walletKey) || 0)
            + amount * (entry.kind === "receita" ? 1 : -1));
        }
        const rate = currency === "BRL" ? 1 : Number(entry.fxSnapshotRate);
        if (!Number.isFinite(rate) || rate <= 0) {
          missingRate.add(entry.company);
        } else {
          const converted = currency === "BRL" ? amount : Math.round(amount / rate);
          convertedByCompany.set(entry.company, (convertedByCompany.get(entry.company) || 0)
            + converted * (entry.kind === "receita" ? 1 : -1));
        }
      });

    const transfers = (input.transfers || []).filter((entry) => range(entry.transferDate)
      && companyAllowed(entry.company) && ["completed", "reversed"].includes(entry.status));
    const forecasts = [];
    (input.payables || []).filter((entry) => companyAllowed(entry.company) && !entry.cancelled
      && entry.status !== "cancelled" && range(entry.dueDate)).forEach((entry) => {
      const balance = accountPayableBalance(entry, input.payablePayments || [], reversalIds);
      if (balance > 0) forecasts.push({
        company: entry.company, date: entry.dueDate, type: "A pagar",
        description: entry.description, currency: entry.currency, amount: balance,
      });
    });
    (input.receivables || []).filter((entry) => companyAllowed(entry.company)
      && Number(entry.balanceDue) > 0 && range(entry.dueDate)).forEach((entry) => forecasts.push({
      company: entry.company, date: entry.dueDate, type: "A receber",
      description: entry.serviceOrderReference || entry.id, currency: "BRL",
      amount: cents(entry.balanceDue),
    }));

    return {
      totals: Array.from(byCompanyCurrency.values()).map((entry) => ({
        ...entry,
        result: entry.income - entry.expense + entry.expenseReversal,
      })),
      categories: Array.from(categories, ([key, amount]) => {
        const [company, currency, category] = key.split("|");
        return { company, currency, category, amount };
      }),
      walletTotals: Array.from(walletTotals, ([key, amount]) => {
        const [company, walletId, currency] = key.split("|");
        return { company, walletId, currency, amount };
      }),
      consolidatedBRL: Array.from(convertedByCompany, ([company, amount]) => ({
        company, amount, available: !missingRate.has(company),
      })).map((entry) => ({ ...entry, available: !missingRate.has(entry.company) })),
      missingRateCompanies: Array.from(missingRate),
      transfers,
      forecasts,
    };
  }

  function isToolCategory(category) {
    const normalized = String(category || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    return normalized.includes("ferramenta");
  }

  // Resumo do relatório financeiro em três visões, por empresa/moeda:
  // caixa do período (com saldo inicial), competência (contas geradas no
  // período ainda a pagar) e saldo de hoje com o comprometido de curto prazo.
  // Todos os valores retornam em centavos.
  function reportSummary(input) {
    const from = input.from || "";
    const to = input.to || "";
    const today = input.today;
    if (!validDate(today) || (from && !validDate(from)) || (to && !validDate(to))
      || (from && to && from > to)) {
      throw new TypeError("Período do relatório financeiro inválido.");
    }
    const companyAllowed = (company) => (!input.company || input.company === "todas"
      || company === input.company);
    const currencyAllowed = (currency) => (!input.currency || input.currency === "todas"
      || currency === input.currency);
    const walletAllowed = (walletId) => (!input.walletId || input.walletId === "todas"
      || walletId === input.walletId);
    const inPeriod = (date) => validDate(date) && (!from || date >= from) && (!to || date <= to);
    const transactions = input.transactions || [];
    const transfers = input.transfers || [];
    const payables = input.payables || [];
    const reversedPaymentIds = new Set(transactions
      .filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
    const committedUntilDate = new Date(`${today}T00:00:00.000Z`);
    committedUntilDate.setUTCDate(committedUntilDate.getUTCDate() + 30);
    const committedUntil = committedUntilDate.toISOString().slice(0, 10);
    const dayBeforeFrom = from ? (() => {
      const date = new Date(`${from}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() - 1);
      return date.toISOString().slice(0, 10);
    })() : "";

    const groups = new Map();
    const groupFor = (company, currency) => {
      const key = `${company}|${currency}`;
      if (!groups.has(key)) {
        groups.set(key, {
          company, currency, openingBalance: 0, income: 0, expense: 0,
          toolExpense: 0, generatedPayables: 0, toolGeneratedPayables: 0,
          balanceToday: 0, committed: 0,
        });
      }
      return groups.get(key);
    };

    (input.wallets || []).filter((wallet) => companyAllowed(wallet.company)
      && currencyAllowed(wallet.currency) && walletAllowed(wallet.id)
      && wallet.status !== "archived").forEach((wallet) => {
      const group = groupFor(wallet.company, wallet.currency);
      const data = { transactions, transfers };
      if (!from) {
        group.openingBalance += cents(wallet.openingBalance || 0);
      } else if (wallet.openingDate >= from && wallet.openingDate <= (to || today)) {
        // Carteira aberta dentro do período: o saldo de abertura já existia
        // antes do período e entra como saldo inicial, não como receita.
        group.openingBalance += cents(wallet.openingBalance || 0);
      } else if (wallet.openingDate < from) {
        group.openingBalance += walletBalanceAt(wallet, dayBeforeFrom, data);
      }
      group.balanceToday += walletBalanceAt(wallet, today, data);
    });

    transactions.filter((entry) => companyAllowed(entry.company) && inPeriod(entry.date)
      && currencyAllowed(entry.currency || "BRL") && walletAllowed(entry.walletId))
      .forEach((entry) => {
        const group = groupFor(entry.company, entry.currency || "BRL");
        const amount = cents(entry.amount);
        if (entry.payableReversalOf) {
          group.expense -= amount;
          if (isToolCategory(entry.category)) group.toolExpense -= amount;
        } else if (entry.kind === "receita") {
          group.income += amount;
        } else {
          group.expense += amount;
          if (isToolCategory(entry.category)) group.toolExpense += amount;
        }
      });

    payables.filter((entry) => companyAllowed(entry.company) && !entry.cancelled
      && entry.status !== "cancelled" && currencyAllowed(entry.currency))
      .forEach((entry) => {
        const balance = accountPayableBalance(entry, input.payablePayments || [], reversedPaymentIds);
        if (balance <= 0) return;
        const group = groupFor(entry.company, entry.currency);
        if (inPeriod(entry.issueDate)) {
          group.generatedPayables += balance;
          if (isToolCategory(entry.category)) group.toolGeneratedPayables += balance;
        }
        if (validDate(entry.dueDate) && entry.dueDate <= committedUntil) {
          group.committed += balance;
        }
      });

    return Array.from(groups.values())
      .sort((left, right) => left.company.localeCompare(right.company)
        || left.currency.localeCompare(right.currency))
      .map((group) => {
        const cashResult = group.income - group.expense;
        const realResult = cashResult - group.generatedPayables;
        return {
          ...group,
          cashResult,
          closingBalance: group.openingBalance + cashResult,
          realResult,
          resultWithoutTools: realResult + group.toolExpense + group.toolGeneratedPayables,
          freeBalance: group.balanceToday - group.committed,
          committedUntil,
        };
      });
  }

  global.AceguaFinancialWorkflows = Object.freeze({
    cents,
    validDate,
    dueDateAlertState,
    orderPaymentState,
    walletMovements,
    walletBalanceAt,
    reconcile,
    summarize,
    reportSummary,
    isToolCategory,
  });
})(globalThis);
