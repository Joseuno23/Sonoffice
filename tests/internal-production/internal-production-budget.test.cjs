const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');

require.extensions['.ts'] = (module, file) => {
  const compilerOptions = {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2021,
    experimentalDecorators: true,
    esModuleInterop: true,
  };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};

const { InternalProductionBudgetsService } = require('../../apps/api/src/budgets/internal-production/internal-production-budgets.service');

test('changing between internal and external routes reloads the shared budget list', () => {
  const source = fs.readFileSync(require.resolve('../../apps/web/src/pages/ExternalProductionBudgets.tsx'), 'utf8');
  assert.match(source, /useEffect\(\(\) => \{ reload\(\); \}, \[page, debouncedQ, estado, isInternal\]\)/);
});

function setup({ menuAccess = true, actions = [], repository = {} } = {}) {
  const calls = [];
  const repo = new Proxy(repository, {
    get(target, key) {
      if (key in target) return target[key];
      return async (...args) => { calls.push([key, ...args]); return undefined; };
    },
  });
  const permissions = {
    hasMenuAccess: async () => menuAccess,
    getRoleModuleActions: async () => new Set(actions),
  };
  const taxParameters = { defaults: async (input) => ({ iva: input.iva, spa: 0, ivaSpa: 0 }) };
  const config = { statuses: { active: 1, printed: 2, creditNote: 3 }, defaultIva: 19, defaultSpa: 0, defaultIvaSpa: 0, specialSpa: {} };
  const service = new InternalProductionBudgetsService(repo, taxParameters, permissions, config);
  return { service, calls };
}

test('module access denial blocks reads and writes before repository calls', async () => {
  const { service, calls } = setup({ menuAccess: false, actions: ['create'] });
  const result = await service.create(8, 12, { idCliente: 1 });
  assert.deepEqual(result, {
    success: false,
    data: null,
    message: 'No tienes permiso para consultar presupuestos de producción interna',
    errorCode: 'INTERNAL_PRODUCTION_BUDGET_FORBIDDEN',
  });
  assert.deepEqual(calls, []);
});

test('create permission denial leaves persisted data untouched', async () => {
  const { service, calls } = setup({ actions: [] });
  const result = await service.create(8, 12, { idCliente: 1, idCampana: 2, idProducto: 3, idServicio: 4 });
  assert.equal(result.success, false);
  assert.equal(result.message, 'No tienes permiso para crear presupuestos de producción interna');
  assert.equal(result.errorCode, 'INTERNAL_PRODUCTION_BUDGET_FORBIDDEN');
  assert.deepEqual(calls, []);
});

test('internal budget creation requires documented header fields and does not persist invalid input', async () => {
  const { service, calls } = setup({ actions: ['create'] });
  const result = await service.create(8, 12, { idCliente: 1, idCampana: 2, idProducto: 3 });
  assert.deepEqual(result, {
    success: false,
    data: null,
    message: 'Cliente, campaña, producto y servicio son obligatorios',
    errorCode: 'INTERNAL_PRODUCTION_BUDGET_VALIDATION',
  });
  assert.deepEqual(calls, []);
});

test('internal OC association rejects a nonpositive assigned amount without persistence', async () => {
  const { service, calls } = setup({ actions: ['edit'] });
  const result = await service.addCostOrderDetail(41, 8, 12, { orderId: 5, orderDetailId: 9, assigned: 0, idServicio: 4, unidad: '2' });
  assert.equal(result.success, false);
  assert.equal(result.message, 'Orden, detalle y valor asignado son obligatorios');
  assert.equal(result.errorCode, 'INTERNAL_PRODUCTION_BUDGET_VALIDATION');
  assert.deepEqual(calls, []);
});

test('internal OC association returns the incremented budget value and actual charged amount separately', async () => {
  const { service, calls } = setup({
    actions: ['edit'],
    repository: {
      addCostOrderDetail: async (...args) => {
        calls.push(['addCostOrderDetail', ...args]);
        return { id: 77, valor: 144, valorAsignadoOc: 120, detalle: 'OC detail' };
      },
    },
  });
  const result = await service.addCostOrderDetail(41, 8, 12, { orderId: 5, orderDetailId: 9, assigned: 120, idServicio: 4, unidad: '2' });
  assert.equal(result.success, true);
  assert.equal(result.data.detail.valor, 144);
  assert.equal(result.data.detail.valorAsignadoOc, 120);
  assert.equal(result.data.detail.incentivo, 0);
  assert.equal(result.data.detail.editableCost, false);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ['addCostOrderDetail', 41, 5, 9, 120, 8, { idServicio: 4, unidad: '2' }]);
});

test('internal cancellation forwards a blank normalized observation and reports the linked-order requirement', async () => {
  const { service, calls } = setup({
    actions: ['anule'],
    repository: { anule: async (...args) => { calls.push(['anule', ...args]); return 'requires-observation'; } },
  });
  const result = await service.anule(41, 8, 12, { observacion: '  ' });
  assert.equal(result.success, false);
  assert.equal(result.message, 'El motivo de anulación es obligatorio cuando el presupuesto tiene órdenes de costo asociadas');
  assert.equal(result.errorCode, 'INTERNAL_PRODUCTION_BUDGET_VALIDATION');
  assert.deepEqual(calls, [['anule', 41, 8, null]]);
});
