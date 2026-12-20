const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const receipt = require("../assets/scripts/order-receipt.js");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "assets/scripts/app.js"), "utf8");
const schema = fs.readFileSync(path.join(root, "supabase/schema.sql"), "utf8");
const migration = fs.readFileSync(
  path.join(root, "supabase/migrations/20261220030000_add_service_order_client_signature.sql"),
  "utf8",
);

function completedOrder(overrides = {}) {
  return {
    id: "AS-TESTE123",
    company: "acegua_security",
    client: "Cliente Exemplo",
    service: "Instalação de câmeras",
    serviceAddress: "Rua Exemplo, 100",
    assignedTechnician: "Pablo",
    date: "2026-12-20",
    scheduledTime: "09:00",
    status: "concluida",
    value: 390,
    quoteDiscount: 30,
    arrivalNotes: "Sem câmeras no local.",
    workPerformed: "Duas câmeras instaladas e testadas.",
    clientSignature: "storage:acegua_security/AS-TESTE123/signature/assinatura.jpg",
    clientSignerName: "Cliente Exemplo",
    clientSignedAt: "2026-12-20T13:30:00.000Z",
    serviceOrderItems: [
      {
        name: "Instalação de câmera simples", description: "", notes: "", unit: "un",
        plannedQuantity: 2, executedQuantity: 2, status: "completed",
        saleUnitPrice: 120, costUnitPrice: 10, isInternalUse: false,
      },
      {
        name: "Câmera bullet", description: "Full HD", notes: "", unit: "un",
        plannedQuantity: 2, executedQuantity: 2, status: "completed",
        saleUnitPrice: 90, costUnitPrice: 50, isInternalUse: false,
      },
      {
        name: "Item não executado", description: "", notes: "", unit: "un",
        plannedQuantity: 1, executedQuantity: 0, status: "not_executed",
        saleUnitPrice: 999, costUnitPrice: 1, isInternalUse: false,
      },
      {
        name: "Conector BNC", description: "", notes: "", unit: "un",
        plannedQuantity: 4, executedQuantity: 4, status: "completed",
        saleUnitPrice: 0, costUnitPrice: 2, isInternalUse: true,
      },
    ],
    ...overrides,
  };
}

test("comprovante concluído usa itens executados, desconto coerente e materiais sem valor", () => {
  const data = receipt.buildReceiptData(completedOrder(), {
    includeValues: true,
    statusLabel: "Concluída",
    client: { phone: "+55 53 99999-0000" },
    payment: { label: "Pago", received: 390, balance: 0, method: "Pix" },
  });
  assert.equal(data.companyName, "Aceguá Security");
  assert.equal(data.items.length, 2);
  assert.equal(data.subtotal, 420);
  assert.equal(data.discount, 30);
  assert.equal(data.total, 390);
  assert.deepEqual(data.internalMaterials, [{ name: "Conector BNC", quantity: 4, unit: "un" }]);
  assert.equal(data.signature.signerName, "Cliente Exemplo");
  assert.equal(data.payment.method, "Pix");
});

test("sem financeiro o comprovante omite valores e pagamento", () => {
  const data = receipt.buildReceiptData(completedOrder(), {
    includeValues: false,
    payment: { label: "Pago", received: 390, balance: 0 },
  });
  assert.equal(data.includeValues, false);
  assert.equal(data.total, null);
  assert.equal(data.payment, null);
  assert.ok(data.items.every((item) => item.unitPrice === null && item.total === null));
});

test("OS não concluída usa quantidades previstas e identidade CTS", () => {
  const order = completedOrder({
    company: "cenoura_tech_solutions",
    status: "agendada",
    clientSignature: "",
    clientSignerName: "",
    clientSignedAt: null,
    serviceOrderItems: [{
      name: "Visita técnica", description: "", notes: "", unit: "un",
      plannedQuantity: 1, executedQuantity: 0, status: "pending",
      saleUnitPrice: 30, isInternalUse: false,
    }],
    value: 30,
    quoteDiscount: 0,
  });
  const data = receipt.buildReceiptData(order, { includeValues: true, statusLabel: "Agendada" });
  assert.equal(data.companyName, "Cenoura Tech Solutions");
  assert.equal(data.items[0].quantity, 1);
  assert.equal(data.signature, null);
});

test("OS antiga sem itens gera linha única com o serviço e total da OS", () => {
  const data = receipt.buildReceiptData(completedOrder({
    serviceOrderItems: [], quoteDiscount: 0, clientSignature: "",
  }), { includeValues: true });
  assert.equal(data.items.length, 1);
  assert.equal(data.items[0].name, "Instalação de câmeras");
  assert.equal(data.items[0].total, 390);
});

test("PDF gerado é um arquivo PDF com páginas e texto do comprovante", async () => {
  const data = receipt.buildReceiptData(completedOrder(), {
    includeValues: true,
    statusLabel: "Concluída",
    payment: { label: "Pago", received: 390, balance: 0, method: "Pix" },
  });
  const blob = receipt.createPdfBlob(data);
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(blob.type, "application/pdf");
  assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
  assert.ok(bytes.length > 3000);
  const latin1 = bytes.toString("latin1");
  assert.match(latin1, /COMPROVANTE DE ORDEM DE SERVIÇO/);
  assert.match(latin1, /ASSINATURA DO CLIENTE/);
  assert.match(latin1, /\/Type \/Pages/);
  assert.match(latin1, /startxref/);
});

test("migration e schema criam bucket privado e políticas por permissão/empresa", () => {
  for (const sql of [migration, schema]) {
    assert.match(sql, /client_signature text not null default ''/);
    assert.match(sql, /client_signer_name text not null default ''/);
    assert.match(sql, /client_signed_at timestamptz/);
    assert.match(sql, /'service-order-signatures',\s*'service-order-signatures',\s*false/);
    assert.match(sql, /has_permission\('orders\.view'\)/);
    assert.match(sql, /has_permission\('orders\.complete'\)/);
    assert.match(sql, /split_part\(name, '\/', 3\) = 'signature'/);
    assert.match(sql, /reject_client_signature_on_insert/);
  }
});

test("app coleta assinatura opcional, guarda referência e compartilha/baixa PDF", () => {
  assert.match(app, /ORDER_SIGNATURE_BUCKET = "service-order-signatures"/);
  assert.match(app, /client_signature: order\.clientSignature/);
  assert.match(app, /clientSignature: record\.client_signature/);
  assert.match(app, /initOrderSignaturePad\(\)/);
  assert.match(app, /navigator\.share/);
  assert.match(app, /navigator\.canShare/);
  assert.match(app, /includeValues: hasPermission\("finance\.view"\)/);
});
