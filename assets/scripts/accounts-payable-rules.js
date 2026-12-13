(function initializeAccountsPayableRules(global) {
  "use strict";

  function decimal(value, places, label) {
    const text = String(value);
    const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match || (match[2] || "").length > places || match[1].length > 10) {
      throw new TypeError(`${label} inválido.`);
    }
    return BigInt(match[1]) * 10n ** BigInt(places)
      + BigInt((match[2] || "").padEnd(places, "0") || "0");
  }

  function money(cents) {
    const absolute = cents < 0n ? -cents : cents;
    return `${cents < 0n ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
  }

  function signedDecimal(value, places, label) {
    const text = String(value);
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match || (match[3] || "").length > places) {
      throw new TypeError(`${label} inválido.`);
    }
    const amount = BigInt(match[2]) * 10n ** BigInt(places)
      + BigInt((match[3] || "").padEnd(places, "0") || "0");
    return match[1] ? -amount : amount;
  }

  function roundDivide(numerator, denominator) {
    return (numerator + denominator / 2n) / denominator;
  }

  function dateParts(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new TypeError("Data inválida.");
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (year < 1000 || date.getUTCFullYear() !== year
      || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new TypeError("Data inválida.");
    }
    return { year, month, day, date };
  }

  function formatDate(date) {
    const year = date.getUTCFullYear();
    if (year > 9999) throw new RangeError("Data fora do intervalo permitido.");
    return `${year}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
  }

  function occurrenceDate(startDate, frequency, index) {
    const start = dateParts(startDate);
    if (!Number.isSafeInteger(index) || index < 0 || index > 12000) {
      throw new RangeError("Número de ocorrência inválido.");
    }
    if (frequency === "weekly") {
      start.date.setUTCDate(start.date.getUTCDate() + 7 * index);
      return formatDate(start.date);
    }
    if (frequency !== "monthly" && frequency !== "yearly") {
      throw new TypeError("Frequência inválida.");
    }
    const offset = frequency === "monthly" ? index : index * 12;
    const absoluteMonth = start.year * 12 + start.month - 1 + offset;
    const year = Math.floor(absoluteMonth / 12);
    const month = absoluteMonth % 12;
    if (year > 9999) throw new RangeError("Data fora do intervalo permitido.");
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return formatDate(new Date(Date.UTC(year, month, Math.min(start.day, lastDay))));
  }

  function status(account, paidAmount, today) {
    dateParts(account.dueDate);
    dateParts(today);
    const total = decimal(account.amount, 2, "Valor da conta");
    const paid = decimal(paidAmount, 2, "Valor pago");
    if (total <= 0n || paid > total || typeof account.cancelled !== "boolean") {
      throw new TypeError("Saldo ou situação da conta inválido.");
    }
    if (account.cancelled) return "cancelled";
    if (paid === total) return "paid";
    if (account.dueDate < today) return "overdue";
    return paid > 0n ? "partial" : "pending";
  }

  function paymentQuote(input) {
    if (!["BRL", "UYU"].includes(input.accountCurrency)
      || !["BRL", "UYU"].includes(input.walletCurrency)) {
      throw new TypeError("Moeda inválida.");
    }
    const balance = decimal(input.balance, 2, "Saldo");
    const principal = decimal(input.principal, 2, "Valor principal");
    const interest = decimal(input.interest, 2, "Juros");
    const discount = decimal(input.discount, 2, "Desconto");
    const fee = decimal(input.fee, 2, "Tarifa");
    if (principal <= 0n || principal > balance || principal + interest <= discount) {
      throw new RangeError("Pagamento inválido ou superior ao saldo pendente.");
    }
    const accountAmount = principal + interest - discount;
    let walletAmount = accountAmount;
    if (input.accountCurrency !== input.walletCurrency) {
      const rate = decimal(input.rate, 6, "Cotação");
      if (rate <= 0n || String(input.conversionReason || "").trim().length < 10) {
        throw new TypeError("Conversão exige cotação positiva e justificativa.");
      }
      walletAmount = input.accountCurrency === "BRL"
        ? roundDivide(accountAmount * rate, 1000000n)
        : roundDivide(accountAmount * 1000000n, rate);
      if (walletAmount <= 0n) throw new RangeError("Conversão resulta em pagamento zero.");
    } else if (input.rate != null || String(input.conversionReason || "").trim()) {
      throw new TypeError("Conversão não se aplica a moedas iguais.");
    }
    return {
      principal: money(principal),
      remaining: money(balance - principal),
      accountAmount: money(accountAmount),
      walletAmount: money(walletAmount),
      fee: money(fee),
      walletDebit: money(walletAmount + fee),
    };
  }

  function projectBalances(wallets, payables) {
    const groups = new Map();
    const groupFor = (entry) => {
      if (typeof entry.company !== "string" || !entry.company
        || !["BRL", "UYU"].includes(entry.currency)) {
        throw new TypeError("Empresa ou moeda inválida na projeção.");
      }
      const key = `${entry.company}|${entry.currency}`;
      if (!groups.has(key)) {
        groups.set(key, { company: entry.company, currency: entry.currency, wallet: 0n, payable: 0n });
      }
      return groups.get(key);
    };
    wallets.forEach((wallet) => {
      groupFor(wallet).wallet += signedDecimal(wallet.balance, 2, "Saldo da carteira");
    });
    payables.forEach((payable) => {
      groupFor(payable).payable += decimal(payable.balance, 2, "Saldo da conta");
    });
    return Array.from(groups.values()).map((group) => ({
      company: group.company,
      currency: group.currency,
      walletBalance: money(group.wallet),
      payableBalance: money(group.payable),
      projectedBalance: money(group.wallet - group.payable),
    }));
  }

  global.AceguaAccountsPayableRules = Object.freeze({ occurrenceDate, status, paymentQuote, projectBalances });
})(globalThis);
