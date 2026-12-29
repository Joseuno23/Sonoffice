const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, file) => {
  const compilerOptions = {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,esModuleInterop:true};
  module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions}).outputText,file);
};
const { AvisosBudgetsService } = require('../../apps/api/src/budgets/avisos/avisos-budgets.service');

function setup({ lookupResult = [], addResult = 77 } = {}) {
  const added = [];
  const repo = {
    addCostOrderDetail: async (...args) => { added.push(args); return addResult; },
    costOrderDetails: async () => lookupResult,
  };
  const permissions = { hasMenuAccess: async () => true, getRoleModuleActions: async () => new Set(['add-order']) };
  const service = new AvisosBudgetsService(repo, {}, permissions);
  return { service, added };
}

const valid = { orderId: 5, orderDetailId: 9, assigned: 120, titulo: 'Aviso', unidad: 2, pagina: 3, tinta: 1, numColumnas: 2, numCentimetros: 4, pageEnabled: false, posicion: 'Superior', tipo: 'Color', tarifa: 30, valor: 240, numAvisos: 1 };

test('Avisos OC association rejects incomplete legacy detail without persistence', async () => {
  const { service, added } = setup();
  for (const key of ['titulo', 'unidad', 'pagina', 'tinta', 'posicion', 'tipo', 'tarifa', 'valor', 'numAvisos']) {
    const payload = { ...valid };
    delete payload[key];
    const result = await service.addCost(42, 17, 33, payload);
    assert.equal(result.success, false, key);
    assert.equal(added.length, 0, key);
  }
});

test('Avisos OC association forwards required legacy fields and assigned amount', async () => {
  const { service, added } = setup();
  const result = await service.addCost(42, 17, 33, valid);
  assert.equal(result.success, true);
  assert.deepEqual(added[0], [42, 5, 9, 120, 17, { titulo:'Aviso', unidad:2, pagina:3, tinta:1, numColumnas:2, numCentimetros:4, tamano:null, posicion:'Superior', tipo:'Color', tarifa:30, valor:240, numAvisos:1, fechaInsercion:null, tarifaAviso:null, numDias:null, detalle:null, idCopy:null }]);
});

test('Avisos OC association forwards the remaining normal-detail fields', async () => {
  const { service, added } = setup();
  const result = await service.addCost(42, 17, 33, {
    ...valid,
    fechaInsercion: '2026-12-28,2026-12-29',
    tarifaAviso: 4,
    numDias: 2,
    detalle: 'Descripción adicional',
    idCopy: 8,
  });
  assert.equal(result.success, true);
  assert.deepEqual(added[0][5], {
    titulo:'Aviso', unidad:2, pagina:3, tinta:1, numColumnas:2, numCentimetros:4,
    tamano:null, posicion:'Superior', tipo:'Color', tarifa:30, valor:240, numAvisos:1,
    fechaInsercion:'2026-12-28,2026-12-29', tarifaAviso:4, numDias:2,
    detalle:'Descripción adicional', idCopy:8,
  });
});

test('Avisos OC addition uses the normal detail modal with OC selection', () => {
  const source = fs.readFileSync('apps/web/src/pages/AvisosBudgetForm.tsx', 'utf8');
  assert.ok(source.includes('Agregar detalle desde orden de costo'));
  assert.ok(source.includes('Días publicación'));
  assert.ok(source.includes('Número de publicaciones'));
  assert.ok(source.includes('Valor a asignar'));
  assert.ok(!source.includes('<section style={card}><h2 style={{ margin: 0, fontSize: 16 }}>Orden de costo</h2>'));
});

test('Avisos OC detail form waits for selection and shows validation inside the modal', () => {
  const source = fs.readFileSync('apps/web/src/pages/AvisosBudgetForm.tsx', 'utf8');
  assert.ok(source.includes("(detailMode !== 'oc' || selectedOcRow)"));
  assert.ok(source.includes('detailModalError && <AlertMessage'));
  assert.ok(source.includes("setDetailModalError('Completa los campos obligatorios del detalle y verifica el valor asignado.')"));
});

test('Avisos marks every required OC form field with an asterisk', () => {
  const source = fs.readFileSync('apps/web/src/pages/AvisosBudgetForm.tsx', 'utf8');
  assert.ok(source.includes("const requiredMark = <span aria-hidden=\"true\" style={{ color: '#dc2626' }}> *</span>;"));
  for (const field of ['Título{requiredMark}', 'Posición{requiredMark}', 'Tarifa{requiredMark}', 'Número de publicaciones{requiredMark}', 'Valor a asignar{requiredMark}']) {
    assert.ok(source.includes(field), field);
  }
  assert.ok(source.includes("{pageEnabled && requiredMark}"));
  assert.ok(source.includes("{!pageEnabled && requiredMark}"));
});

test('Avisos explains incompatible OC type in lookup and association feedback', async () => {
  const lookedUp = await setup({ lookupResult:'type-mismatch' }).service.costDetails(42, 5, 33);
  assert.equal(lookedUp.success, false);
  assert.match(lookedUp.message, /otro tipo de presupuesto/i);
  assert.doesNotMatch(lookedUp.message, /type-mismatch/);

  const added = await setup({ addResult:'type-mismatch' }).service.addCost(42, 17, 33, valid);
  assert.equal(added.success, false);
  assert.match(added.message, /otro tipo de presupuesto/i);
  assert.doesNotMatch(added.message, /type-mismatch/);
});

test('Avisos describes unavailable OC without exposing internal error codes', async () => {
  const result = await setup({ lookupResult:'order-unavailable' }).service.costDetails(42, 5, 33);
  assert.equal(result.success, false);
  assert.match(result.message, /tipo, cliente y proveedor/i);
  assert.doesNotMatch(result.message, /order-unavailable/);
});

test('Avisos exposes an Impresos-style OC reversal icon only to editors and full-width sections', () => {
  const source = fs.readFileSync('apps/web/src/pages/AvisosBudgetForm.tsx', 'utf8');
  const detailRows = source.slice(source.indexOf('details.map((row)'), source.indexOf('</tbody>', source.indexOf('details.map((row)')));
  assert.match(detailRows, /title=\{Number\(row\.ordenCosto\) > 0 \? 'Revertir OC' : 'Eliminar detalle'\}/);
  assert.match(detailRows, /d=\{Number\(row\.ordenCosto\) > 0 \? 'M3 10a9 9 0 1 1 2\.6 6\.4M3 4v6h6' : 'M3 6h18/);
  assert.doesNotMatch(detailRows, />Eliminar y revertir OC</);
  assert.match(detailRows, /canEdit && <button/);
  assert.match(detailRows, /canEdit && !Number\(row\.ordenCosto\)/);
  assert.match(source, /confirmDelete[\s\S]{0,500}liberará el valor cobrado/);
  assert.doesNotMatch(source, /Number\(row\.ordenCosto\) > 0\)\) return;/);
  assert.equal((source.match(/className="budget-full-width"/g) || []).length, 2);
  assert.match(source, /\.budget-full-width\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(source, /display:\s*'contents'/);
});
