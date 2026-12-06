(function initializeClientImport(global) {
  "use strict";

  function parseCsv(text) {
    const input = String(text).replace(/^\uFEFF/, "");
    const firstLine = input.split(/\r?\n/, 1)[0];
    const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    let afterQuote = false;
    for (let i = 0; i < input.length; i += 1) {
      const char = input[i];
      if (quoted) {
        if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
        else if (char === '"') { quoted = false; afterQuote = true; }
        else field += char;
      } else if (char === '"' && field === "" && !afterQuote) {
        quoted = true;
      } else if (char === delimiter || char === "\n" || char === "\r") {
        row.push(field.trim());
        field = "";
        afterQuote = false;
        if (char !== delimiter) {
          if (char === "\r" && input[i + 1] === "\n") i += 1;
          if (row.some(Boolean)) rows.push(row);
          row = [];
        }
      } else {
        if (afterQuote && !/\s/.test(char)) throw new Error("CSV inválido: conteúdo após aspas.");
        if (!afterQuote) field += char;
      }
    }
    if (quoted) throw new Error("CSV inválido: aspas não fechadas.");
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    if (rows.length < 2) throw new Error("O CSV deve conter cabeçalho e pelo menos uma linha de dados.");
    if (rows.length > 1001) throw new Error("Importe no máximo 1000 linhas por arquivo.");
    return { headers: rows[0], rows: rows.slice(1) };
  }

  function digits(value) { return String(value || "").replace(/\D/g, ""); }
  function normalized(value) { return String(value || "").trim().toLowerCase(); }

  function duplicate(left, right) {
    const document = digits(left.documentNumber);
    const phone = digits(left.phone);
    const email = normalized(left.email);
    return Boolean((document && document === digits(right.documentNumber))
      || (phone && phone === digits(right.phone))
      || (email && email === normalized(right.email))
      || (normalized(left.name) && normalized(left.name) === normalized(right.name)));
  }

  function validate(client) {
    const errors = [];
    const document = digits(client.documentNumber);
    if (!client.name || client.name.length > 90) errors.push("Nome obrigatório (máximo 90 caracteres)");
    if (document && ![11, 14].includes(document.length)) errors.push("CPF/CNPJ deve ter 11 ou 14 dígitos");
    if (String(client.phone || "").length > 24) errors.push("Telefone excede 24 caracteres");
    if (String(client.email || "").length > 120 || (client.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email))) errors.push("E-mail inválido");
    if (String(client.address || "").length > 150) errors.push("Endereço excede 150 caracteres");
    if (String(client.city || "").length > 100) errors.push("Cidade excede 100 caracteres");
    return errors;
  }

  global.AceguaClientImport = Object.freeze({ parseCsv, digits, duplicate, validate });
})(globalThis);
