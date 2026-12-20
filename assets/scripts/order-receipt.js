(function initializeOrderReceipt(global) {
  "use strict";

  const COMPANIES = {
    cenoura_tech_solutions: {
      name: "Cenoura Tech Solutions",
      slogan: "Soluções tecnológicas e segurança eletrônica",
      initials: "CT",
    },
    acegua_security: {
      name: "Aceguá Security",
      slogan: "Proteção sem fronteiras",
      initials: "AS",
    },
  };

  function number(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function money(value) {
    return Math.round(number(value) * 100) / 100;
  }

  function text(value) {
    return String(value || "").trim();
  }

  function buildReceiptData(order, options = {}) {
    const companyKey = COMPANIES[order && order.company] ? order.company : "acegua_security";
    const company = COMPANIES[companyKey];
    const includeValues = options.includeValues === true;
    const client = options.client || {};
    const allItems = Array.isArray(order && order.serviceOrderItems)
      ? order.serviceOrderItems : [];
    const completed = order && order.status === "concluida";

    const billableItems = allItems
      .filter((item) => !item.isInternalUse)
      .map((item) => {
        const executedQuantity = number(item.executedQuantity);
        const plannedQuantity = number(item.plannedQuantity);
        const quantity = completed ? executedQuantity : (executedQuantity > 0 ? executedQuantity : plannedQuantity);
        const unitPrice = item.saleUnitPrice === null || item.saleUnitPrice === undefined
          ? null : money(item.saleUnitPrice);
        return {
          name: text(item.name) || "Item da ordem de serviço",
          description: text(item.description),
          notes: text(item.notes),
          quantity,
          unit: text(item.unit) || "un",
          unitPrice: includeValues ? unitPrice : null,
          total: includeValues && unitPrice !== null ? money(quantity * unitPrice) : null,
          status: text(item.status),
        };
      })
      .filter((item) => item.quantity > 0 && (!completed || item.status !== "not_executed"));

    const internalMaterials = allItems
      .filter((item) => item.isInternalUse && number(item.executedQuantity) > 0)
      .map((item) => ({
        name: text(item.name) || "Material utilizado",
        quantity: number(item.executedQuantity),
        unit: text(item.unit) || "un",
      }));

    const orderTotal = money(order && order.value);
    let items = billableItems;
    if (!items.length) {
      items = [{
        name: text(order && order.service) || "Serviço realizado",
        description: "",
        notes: "",
        quantity: 1,
        unit: "un",
        unitPrice: includeValues ? orderTotal : null,
        total: includeValues ? orderTotal : null,
        status: completed ? "completed" : text(order && order.status),
      }];
    }

    const pricedItems = items.filter((item) => item.total !== null);
    const itemsSubtotal = pricedItems.length === items.length
      ? money(items.reduce((sum, item) => sum + item.total, 0))
      : null;
    const declaredDiscount = money(order && order.quoteDiscount);
    const discount = includeValues && itemsSubtotal !== null && declaredDiscount > 0
      && Math.abs((itemsSubtotal - declaredDiscount) - orderTotal) <= 0.01
      ? declaredDiscount : 0;
    const subtotal = includeValues
      ? (itemsSubtotal === null ? null : money(orderTotal + discount))
      : null;

    return {
      companyKey,
      companyName: company.name,
      companySlogan: company.slogan,
      companyInitials: company.initials,
      orderId: text(order && order.id),
      status: text(order && order.status),
      statusLabel: text(options.statusLabel) || text(order && order.status),
      issuedAt: options.issuedAt || new Date().toISOString(),
      serviceDate: text(order && order.date),
      scheduledTime: text(order && order.scheduledTime),
      service: text(order && order.service),
      serviceAddress: text(order && order.serviceAddress),
      assignedTechnician: text(order && order.assignedTechnician),
      arrivalNotes: text(order && order.arrivalNotes),
      workPerformed: text(order && order.workPerformed),
      client: {
        name: text(order && order.client) || text(client.name) || "Cliente não informado",
        phone: text(client.phone),
        email: text(client.email),
        address: text(client.address),
        documentNumber: text(client.documentNumber),
        city: text(client.city),
      },
      includeValues,
      items,
      internalMaterials,
      subtotal,
      discount,
      total: includeValues ? orderTotal : null,
      payment: includeValues && options.payment ? {
        label: text(options.payment.label),
        received: options.payment.received === null || options.payment.received === undefined
          ? null : money(options.payment.received),
        balance: options.payment.balance === null || options.payment.balance === undefined
          ? null : money(options.payment.balance),
        method: text(options.payment.method),
        dueDate: text(options.payment.dueDate),
        terms: text(options.payment.terms),
      } : null,
      signature: order && order.clientSignature ? {
        signerName: text(order.clientSignerName),
        signedAt: order.clientSignedAt || null,
      } : null,
    };
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency", currency: "BRL",
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(number(value)).replace(/ /g, " ");
  }

  function formatQuantity(value) {
    return number(value).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  }

  function formatDate(value) {
    if (!value) return "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? new Date(`${value}T12:00:00`) : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit", month: "long", year: "numeric",
    }).format(date);
  }

  function formatDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    }).format(date);
  }

  // PDF mínimo, sem biblioteca externa: fontes Helvetica embutidas do leitor,
  // texto WinAnsi (acentos do português) e imagens JPEG incorporadas.
  const WIN_ANSI_EXTRA = {
    "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85,
    "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a,
    "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92,
    "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97,
    "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c,
    "ž": 0x9e, "Ÿ": 0x9f,
  };

  function pdfTextBytes(value) {
    const bytes = [];
    for (const char of String(value || "")) {
      const code = char.codePointAt(0);
      if (code <= 0xff) bytes.push(code);
      else if (WIN_ANSI_EXTRA[char]) bytes.push(WIN_ANSI_EXTRA[char]);
      else bytes.push(0x3f);
    }
    return Uint8Array.from(bytes);
  }

  function escapePdfText(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      .replace(/\r/g, " ")
      .replace(/\n/g, " ");
  }

  function textWidth(value, size, bold = false) {
    let width = 0;
    for (const char of String(value || "")) {
      if (char === " ") width += 0.28;
      else if ("ilj.,:;'|!".includes(char)) width += 0.27;
      else if ("mwMW@%".includes(char)) width += 0.86;
      else if (char >= "A" && char <= "Z") width += 0.67;
      else if (char >= "0" && char <= "9") width += 0.56;
      else width += 0.52;
    }
    return width * size * (bold ? 1.04 : 1);
  }

  function wrapText(value, maxWidth, size, bold = false) {
    const paragraphs = String(value || "").split(/\r?\n/);
    const lines = [];
    paragraphs.forEach((paragraph) => {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        return;
      }
      let line = "";
      words.forEach((word) => {
        const candidate = line ? `${line} ${word}` : word;
        if (line && textWidth(candidate, size, bold) > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
        while (textWidth(line, size, bold) > maxWidth && line.length > 1) {
          let cut = line.length - 1;
          while (cut > 1 && textWidth(line.slice(0, cut), size, bold) > maxWidth) cut -= 1;
          lines.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const result = new Uint8Array(total);
    let offset = 0;
    parts.forEach((part) => {
      result.set(part, offset);
      offset += part.length;
    });
    return result;
  }

  function asciiBytes(value) {
    return Uint8Array.from(String(value), (char) => char.charCodeAt(0) & 0xff);
  }

  function createPdfBlob(data, assets = {}) {
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 42;
    const contentWidth = pageWidth - margin * 2;
    const images = [];
    const registerImage = (asset) => {
      if (!asset || !asset.bytes || !asset.width || !asset.height) return null;
      const image = { ...asset, name: `Im${images.length + 1}` };
      images.push(image);
      return image;
    };
    const logo = registerImage(assets.logo);
    const signatureImage = registerImage(assets.signature);
    const photos = (Array.isArray(assets.photos) ? assets.photos : [])
      .slice(0, 4)
      .map((photo) => ({ ...photo, image: registerImage(photo) }))
      .filter((photo) => photo.image);

    const pages = [];
    let commands = [];
    let y = pageHeight - margin;

    const command = (value) => commands.push(value);
    const newPage = () => {
      pages.push(commands);
      commands = [];
      y = pageHeight - margin;
      drawFooter();
    };
    const ensure = (height) => {
      if (y - height < margin + 22) newPage();
    };
    const rect = (x, top, width, height, fill, stroke) => {
      if (fill) command(`${fill} rg`);
      if (stroke) command(`${stroke} RG 0.7 w`);
      command(`${x.toFixed(2)} ${(top - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
    };
    const line = (x1, y1, x2, y2, color = "0.85 0.86 0.88", width = 0.7) => {
      command(`${color} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    };
    const textAt = (value, x, baseline, size = 10, options = {}) => {
      const rendered = options.align === "right"
        ? x - textWidth(value, size, options.bold)
        : options.align === "center"
          ? x - textWidth(value, size, options.bold) / 2
          : x;
      command(`BT /${options.bold ? "F2" : "F1"} ${size} Tf ${options.color || "0.13 0.16 0.20"} rg ${rendered.toFixed(2)} ${baseline.toFixed(2)} Td (${escapePdfText(value)}) Tj ET`);
    };
    const paragraph = (value, options = {}) => {
      const size = options.size || 9.5;
      const leading = options.leading || size * 1.45;
      const x = options.x || margin;
      const width = options.width || contentWidth;
      wrapText(value, width, size, options.bold).forEach((lineText) => {
        ensure(leading);
        if (lineText) textAt(lineText, x, y - size, size, options);
        y -= leading;
      });
    };
    const heading = (value) => {
      ensure(30);
      y -= 8;
      textAt(String(value).toUpperCase(), margin, y - 9, 8, {
        bold: true, color: "0.64 0 0.01",
      });
      y -= 15;
      line(margin, y, margin + contentWidth, y, "0.92 0.82 0.83", 0.8);
      y -= 8;
    };
    const drawImage = (image, x, top, width, height) => {
      command(`q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${(top - height).toFixed(2)} cm /${image.name} Do Q`);
    };
    function drawFooter() {
      const pageNumber = pages.length + 1;
      line(margin, 34, margin + contentWidth, 34, "0.88 0.89 0.91", 0.6);
      textAt(`${data.companyName} · Comprovante da ordem ${data.orderId}`, margin, 23, 7.5, {
        color: "0.45 0.48 0.53",
      });
      textAt(`Página ${pageNumber}`, margin + contentWidth, 23, 7.5, {
        align: "right", color: "0.45 0.48 0.53",
      });
    }

    drawFooter();
    // Cabeçalho com identidade da empresa da OS.
    if (logo) {
      const logoHeight = 62;
      const logoWidth = Math.min(150, logoHeight * logo.width / logo.height);
      drawImage(logo, margin, y, logoWidth, logoHeight);
    } else {
      rect(margin, y, 58, 58, "0.77 0 0.01");
      textAt(data.companyInitials, margin + 29, y - 37, 20, {
        bold: true, color: "1 1 1", align: "center",
      });
    }
    textAt(data.companyName.toUpperCase(), margin + 168, y - 24, 15, {
      bold: true, color: "0.07 0.11 0.15",
    });
    textAt(data.companySlogan, margin + 168, y - 42, 9.5, {
      color: "0.40 0.44 0.49",
    });
    y -= 74;
    rect(margin, y, contentWidth, 3, "0.77 0 0.01");
    y -= 24;
    textAt("COMPROVANTE DE ORDEM DE SERVIÇO", margin, y, 17, {
      bold: true, color: "0.07 0.11 0.15",
    });
    textAt(data.orderId, margin + contentWidth, y, 13, {
      bold: true, color: "0.64 0 0.01", align: "right",
    });
    y -= 18;
    textAt(`Situação: ${data.statusLabel} · Emitido em ${formatDateTime(data.issuedAt)}`, margin, y, 9, {
      color: "0.40 0.44 0.49",
    });
    y -= 12;

    heading("Cliente e atendimento");
    paragraph(data.client.name, { size: 12, bold: true, leading: 16 });
    [data.client.phone && `Telefone: ${data.client.phone}`,
      data.client.email && `E-mail: ${data.client.email}`,
      data.client.documentNumber && `Documento: ${data.client.documentNumber}`,
      data.client.address,
      data.client.city,
    ].filter(Boolean).forEach((detail) => paragraph(detail, { size: 9, leading: 13 }));
    paragraph(`Serviço: ${data.service || "Não informado"}`, { size: 9.5, leading: 14 });
    paragraph(`Data: ${formatDate(data.serviceDate)}${data.scheduledTime ? ` às ${data.scheduledTime}` : ""}`, { size: 9.5, leading: 14 });
    if (data.serviceAddress) paragraph(`Endereço do atendimento: ${data.serviceAddress}`, { size: 9.5, leading: 14 });
    if (data.assignedTechnician) paragraph(`Técnico responsável: ${data.assignedTechnician}`, { size: 9.5, leading: 14 });

    if (data.arrivalNotes) {
      heading("Condição encontrada");
      paragraph(data.arrivalNotes);
    }
    if (data.workPerformed) {
      heading("Serviço executado");
      paragraph(data.workPerformed);
    }

    heading(data.status === "concluida" ? "Itens e serviços executados" : "Itens e serviços previstos");
    const columns = data.includeValues
      ? [
        { label: "Descrição", x: margin, width: 270 },
        { label: "Qtd.", x: margin + 282, width: 52, align: "right" },
        { label: "Valor unitário", x: margin + 342, width: 82, align: "right" },
        { label: "Total", x: margin + 432, width: 79, align: "right" },
      ]
      : [
        { label: "Descrição", x: margin, width: 390 },
        { label: "Quantidade", x: margin + 402, width: 109, align: "right" },
      ];
    ensure(24);
    rect(margin, y, contentWidth, 22, "0.07 0.11 0.15");
    columns.forEach((column) => {
      textAt(column.label, column.align === "right" ? column.x + column.width - 6 : column.x + 6,
        y - 15, 8, { bold: true, color: "1 1 1", align: column.align });
    });
    y -= 22;
    data.items.forEach((item, index) => {
      const description = [item.name, item.description, item.notes].filter(Boolean).join(" — ");
      const lines = wrapText(description, columns[0].width - 12, 9);
      const rowHeight = Math.max(24, lines.length * 12 + 10);
      ensure(rowHeight + 4);
      if (index % 2) rect(margin, y, contentWidth, rowHeight, "0.97 0.97 0.98");
      lines.forEach((lineText, lineIndex) => {
        textAt(lineText, margin + 6, y - 15 - lineIndex * 12, 9);
      });
      textAt(`${formatQuantity(item.quantity)} ${item.unit}`,
        columns[1].x + columns[1].width - 6, y - 15, 9, { align: "right" });
      if (data.includeValues) {
        textAt(item.unitPrice === null ? "—" : formatCurrency(item.unitPrice),
          columns[2].x + columns[2].width - 6, y - 15, 9, { align: "right" });
        textAt(item.total === null ? "—" : formatCurrency(item.total),
          columns[3].x + columns[3].width - 6, y - 15, 9, { align: "right", bold: true });
      }
      y -= rowHeight;
      line(margin, y, margin + contentWidth, y, "0.90 0.91 0.93", 0.5);
    });

    if (data.internalMaterials.length) {
      paragraph(`Materiais utilizados: ${data.internalMaterials
        .map((item) => `${item.name} (${formatQuantity(item.quantity)} ${item.unit})`).join("; ")}.`,
      { size: 9, leading: 13 });
    }

    if (data.includeValues) {
      ensure(76);
      y -= 8;
      if (data.subtotal !== null && data.discount > 0) {
        textAt("Subtotal", margin + 330, y - 10, 9.5);
        textAt(formatCurrency(data.subtotal), margin + contentWidth, y - 10, 9.5, { align: "right" });
        y -= 17;
        textAt("Desconto", margin + 330, y - 10, 9.5);
        textAt(`- ${formatCurrency(data.discount)}`, margin + contentWidth, y - 10, 9.5, { align: "right" });
        y -= 17;
      }
      rect(margin + 300, y, contentWidth - 300, 34, "0.97 0.94 0.94");
      textAt("TOTAL DA OS", margin + 312, y - 22, 9, { bold: true });
      textAt(formatCurrency(data.total), margin + contentWidth - 10, y - 23, 15, {
        bold: true, color: "0.64 0 0.01", align: "right",
      });
      y -= 42;
    }

    if (data.payment) {
      heading("Pagamento");
      paragraph(data.payment.label || "Situação do pagamento não informada", { bold: true, size: 10, leading: 14 });
      if (data.payment.received !== null) {
        paragraph(`Recebido: ${formatCurrency(data.payment.received)}`, { size: 9.5, leading: 14 });
      }
      if (data.payment.balance !== null) {
        paragraph(`Saldo pendente: ${formatCurrency(data.payment.balance)}`, { size: 9.5, leading: 14 });
      }
      if (data.payment.method) paragraph(`Forma de pagamento: ${data.payment.method}`, { size: 9.5, leading: 14 });
      if (data.payment.dueDate) paragraph(`Vencimento: ${formatDate(data.payment.dueDate)}`, { size: 9.5, leading: 14 });
      if (data.payment.terms) paragraph(`Condições: ${data.payment.terms}`, { size: 9.5, leading: 14 });
    } else if (data.includeValues && data.status !== "concluida") {
      heading("Pagamento");
      paragraph("A situação do pagamento será registrada na conclusão da ordem.");
    }

    if (photos.length) {
      heading("Registro fotográfico");
      const photoWidth = (contentWidth - 12) / 2;
      for (let index = 0; index < photos.length; index += 2) {
        ensure(176);
        photos.slice(index, index + 2).forEach((photo, column) => {
          const x = margin + column * (photoWidth + 12);
          const imageHeight = Math.min(150, photoWidth * photo.image.height / photo.image.width);
          drawImage(photo.image, x, y, photoWidth, imageHeight);
          textAt(photo.label || "Foto do atendimento", x, y - imageHeight - 13, 8, {
            color: "0.40 0.44 0.49",
          });
        });
        y -= 176;
      }
    }

    ensure(168);
    heading("Assinatura do cliente");
    if (signatureImage) {
      const signatureWidth = Math.min(300, 92 * signatureImage.width / signatureImage.height);
      drawImage(signatureImage, margin, y, signatureWidth, 92);
      y -= 100;
    } else {
      y -= 78;
    }
    line(margin, y, margin + 300, y, "0.45 0.48 0.53", 0.8);
    y -= 15;
    paragraph(data.signature
      ? `${data.signature.signerName || data.client.name}${data.signature.signedAt ? ` · Assinado em ${formatDateTime(data.signature.signedAt)}` : ""}`
      : `${data.client.name} · Assinatura: ____________________  Data: ____/____/________`,
    { size: 9, leading: 13 });
    paragraph(data.signature
      ? "Assinatura coletada eletronicamente na tela do dispositivo durante o atendimento."
      : "Este comprovante foi emitido sem assinatura eletrônica registrada.",
    { size: 8.5, leading: 12, color: "0.45 0.48 0.53" });

    pages.push(commands);

    const objects = [];
    const addObject = (body) => {
      objects.push(body);
      return objects.length;
    };
    const catalogId = addObject(null);
    const pagesId = addObject(null);
    const regularFontId = addObject(asciiBytes(
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
    const boldFontId = addObject(asciiBytes(
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
    const imageIds = images.map((image) => addObject(concatBytes([
      asciiBytes(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} `
        + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`),
      image.bytes,
      asciiBytes("\nendstream"),
    ])));
    const pageIds = pages.map((pageCommands) => {
      const content = concatBytes(pageCommands.flatMap((entry) => [
        pdfTextBytes(entry), asciiBytes("\n"),
      ]));
      const contentId = addObject(concatBytes([
        asciiBytes(`<< /Length ${content.length} >>\nstream\n`),
        content,
        asciiBytes("\nendstream"),
      ]));
      const xObjects = images.map((image, index) => `/${image.name} ${imageIds[index]} 0 R`).join(" ");
      return addObject(asciiBytes(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] `
        + `/Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> `
        + `/XObject << ${xObjects} >> >> /Contents ${contentId} 0 R >>`));
    });
    objects[catalogId - 1] = asciiBytes(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
    objects[pagesId - 1] = asciiBytes(
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);

    const parts = [asciiBytes("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
    const offsets = [0];
    let length = parts[0].length;
    objects.forEach((body, index) => {
      offsets.push(length);
      const objectParts = [
        asciiBytes(`${index + 1} 0 obj\n`), body, asciiBytes("\nendobj\n"),
      ];
      objectParts.forEach((part) => {
        parts.push(part);
        length += part.length;
      });
    });
    const xrefOffset = length;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => {
      xref += `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n`
      + `startxref\n${xrefOffset}\n%%EOF\n`;
    parts.push(asciiBytes(xref));
    return new Blob(parts, { type: "application/pdf" });
  }

  const api = Object.freeze({
    buildReceiptData,
    createPdfBlob,
    formatCurrency,
    formatDate,
    formatDateTime,
    wrapText,
  });
  global.AceguaOrderReceipt = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
