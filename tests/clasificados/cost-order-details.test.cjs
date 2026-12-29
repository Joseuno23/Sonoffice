const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, file) => {
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true, esModuleInterop: true };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};
const { ClasificadosBudgetsService } = require('../../apps/api/src/budgets/clasificados/clasificados-budgets.service');

const required = {
  seccion: 'Nacional', titulo: 'Aviso', unidad: 2, palabras: 25, numAvisos: 1,
  foto: 0, valorFoto: 0, negrilla: 0, valorNegrilla: 0, mayuscula: 0, valorMayuscula: 0,
  fondoColor: 0, valorFondoColor: 0, logoGrande: 0, valorLogoGrande: 0,
  logoPequeno: 0, valorLogoPequeno: 0, tarifa: 100, valor: 2500, publica: 1,
};

function setup() {
  const persisted = [];
  const repo = { addCost: async (...args) => { persisted.push(args); return 77; } };
  const permissions = { hasMenuAccess: async () => true, getRoleModuleActions: async () => new Set(['add-order']) };
  return { service: new ClasificadosBudgetsService(repo, permissions, {}), persisted };
}

test('OC assignment validates and forwards every required classified detail field', async () => {
  const { service, persisted } = setup();
  const result = await service.addCost('42', 17, 33, { orderId: 501, orderDetailId: 61, assigned: 3000, ...required });
  assert.equal(result.success, true);
  assert.deepEqual(persisted[0], [42, 501, 61, 3000, 17, required]);
});

test('OC assignment persists legacy detail fields and keeps OC description and assigned totals', async () => {
  const { ClasificadosBudgetsRepository } = require('../../apps/api/src/budgets/clasificados/clasificados-budgets.repository');
  const calls = [];
  const db = { transaction: async (work) => work({ execute: async (sql, values = []) => {
    const normalized = sql.replace(/\s+/g, ' ').trim();
    calls.push([normalized, values]);
    if (normalized.includes('FROM presup_clasificados')) return [[{ state: 1, client: 4, provider: 5 }]];
    if (normalized.includes('FROM sys_orden_costos')) return [[{ client: 4, provider: 5, tipo: 'E', tipoPpto: 2 }]];
    if (normalized.includes('FROM sys_detalle_costo')) return [[{ detalle: 'Descripción original OC', total: 9000, total_cobrado: 1000 }]];
    return [{ affectedRows: 1, insertId: 77 }];
  } }) };
  const repo = new ClasificadosBudgetsRepository(db);
  const result = await repo.addCost(42, 501, 61, 3000, 17, required);
  assert.equal(result, 77);
  const [sql, values] = calls.find(([query]) => query.startsWith('INSERT INTO det_clasi'));
  for (const column of ['dclasi_palabras','dclasi_numavisos','dclasi_seccion','dclasi_titulo','dclasi_foto','dclasi_vlrfoto','dclasi_negrilla','dclasi_vlrnegrilla','dclasi_mayuscula','dclasi_vlrmayuscula','dclasi_tarifa','dclasi_detalle','dclasi_fondocolor','dclasi_vlrfondocolor','dclasi_logogr','dclasi_vlrlogogr','dclasi_logopeq','dclasi_vlrlogopeq','dclasi_valor','dclasi_total','dclasi_publi','unidad','valor_asignado_oc','ordcos_id']) assert.ok(sql.includes(column), column);
  assert.equal(values[12], 'Descripción original OC');
  assert.deepEqual(values.slice(19, 23), [2500, 3000, 1, 2]);
  assert.deepEqual(values.slice(23), [3000, 501]);
  assert.ok(calls.some(([query]) => query.includes('sys_oc_ppto')));
});

test('OC assignment rejects a missing required classified field without persistence', async () => {
  for (const field of Object.keys(required)) {
    const { service, persisted } = setup();
    const input = { orderId: 501, orderDetailId: 61, assigned: 3000, ...required };
    delete input[field];
    const result = await service.addCost('42', 17, 33, input);
    assert.equal(result.success, false, field);
    assert.deepEqual(persisted, [], field);
  }
});

test('Clasificados OC flow is modal, reveals the full required form after selecting an OC detail, and keeps validation inside it', () => {
  const source = fs.readFileSync(require.resolve('../../apps/web/src/pages/ClassifiedBudgetForm.tsx'), 'utf8');
  assert.match(source, /aria-labelledby="classified-oc-modal-title"/);
  assert.match(source, /selectedOcDetail/);
  assert.match(source, /selectedOcDetail\s*&&/);
  assert.match(source, /className="classified-required-marker"/);
  assert.match(source, /role="dialog"[\s\S]*?message && <AlertMessage/);
  assert.match(source, /\{selectedOcDetail && \(\(\) =>/);
  assert.match(source, /Agregar desde orden de costo/);
  for (const field of ['Descripción Logo Grande', 'Descripción Logo Pequeño', 'Detalle', 'Días de publicación', 'Total']) {
    assert.ok(source.includes(field), `OC modal should include normal-form field: ${field}`);
  }
});

test('Clasificados uses the Impresos-style OC reversal icon and expands detail/observation sections', () => {
  const source = fs.readFileSync(require.resolve('../../apps/web/src/pages/ClassifiedBudgetForm.tsx'), 'utf8');
  const detailRows = source.slice(source.indexOf('details.map((row)'), source.indexOf('</tbody>', source.indexOf('details.map((row)')));
  assert.match(detailRows, /title=\{Number\(row\.ordenCosto\) > 0 \? 'Revertir OC' : 'Eliminar detalle'\}/);
  assert.ok(source.includes("d={Number(row.ordenCosto) > 0 ? 'M3 10a9 9 0 1 1 2.6 6.4M3 4v6h6' : 'M3 6h18"));
  assert.doesNotMatch(detailRows, />Eliminar y revertir OC</);
  assert.match(detailRows, /canEdit && <button/);
  assert.match(detailRows, /canEdit && !Number\(row\.ordenCosto\)/);
  assert.match(source, /liberará el valor cobrado/);
  assert.equal((source.match(/className="budget-full-width"/g) || []).length, 2);
  assert.match(source, /\.budget-full-width\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(source, /display:\s*'contents'/);
});

test('Clasificados places the OC association action in the form header', () => {
  const source = fs.readFileSync(require.resolve('../../apps/web/src/pages/ClassifiedBudgetForm.tsx'), 'utf8');
  assert.ok(source.indexOf('Agregar desde orden de costo') < source.indexOf('<div className="classified-budget-layout">'));
  assert.doesNotMatch(source, /<section[^>]*>\s*<h2[^>]*>Orden de costo<\/h2>/);
});

test('Clasificados closes the OC modal after successful detail association', () => {
  const source = fs.readFileSync(require.resolve('../../apps/web/src/pages/ClassifiedBudgetForm.tsx'), 'utf8');
  assert.match(source, /setMessage\(\{ type: 'success', text: r\.message \|\| 'Detalle agregado desde la orden\.' \}\); setOcModalOpen\(false\)/);
});

test('Clasificados cancelled support download requires view-anule before attachment lookup', async () => {
  const calls = [];
  const service = new ClasificadosBudgetsService({
    support: async () => { calls.push('support'); return { idEstado: 9999 }; },
    attachments: async () => { calls.push('attachments'); return [{ nombre: 'private.pdf' }]; },
  }, {
    hasMenuAccess: async () => true,
    getRoleModuleActions: async () => new Set(['support']),
  }, {});

  const result = await service.download(42, 'private.pdf', 33);

  assert.deepEqual(result, { ok: false, message: 'No tienes permiso para ejecutar esta acción' });
  assert.deepEqual(calls, ['support']);
});
