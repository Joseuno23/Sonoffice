const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');

require.extensions['.ts'] = (module, file) => {
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true, esModuleInterop: true };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};

const { ExternalProductionBudgetsService } = require('../../apps/api/src/budgets/external-production/external-production-budgets.service');
const { ExternalProductionBudgetsRepository } = require('../../apps/api/src/budgets/external-production/external-production-budgets.repository');

const config = {
  statuses: { active: 1, printed: 5, creditNote: 47 },
  editableIncentiveCostServiceIds: [160],
  defaultIva: 19,
  defaultSpa: 10,
  defaultIvaSpa: 19,
};
const validHeader = {
  idCliente: 10, idProveedor: 20, idCampana: 30, idProducto: 40, idServicio: 50,
  contrato: 0, ordenCliente: 'OC cliente', formaPago: '30 días', cotizacion: 'C-1',
  observacion: 'Observación', ordenObservacion: 'Orden', descuento: 2, iva: 19, spa: 10, ivaSpa: 19,
};

function setup({ actions = [], menu = true, overrides = {} } = {}) {
  const calls = [];
  const repository = {
    create: async (...args) => { calls.push(['create', ...args]); return 501; },
    update: async (...args) => { calls.push(['update', ...args]); return 'ok'; },
    headerTaxValues: async () => ({ iva: 19, spa: 10, ivaSpa: 19 }),
    markPrinted: async (...args) => { calls.push(['markPrinted', ...args]); return 'ok'; },
    orders: async (...args) => { calls.push(['orders', ...args]); return []; },
    ...overrides,
  };
  const permissions = {
    hasMenuAccess: async () => menu,
    getRoleModuleActions: async () => new Set(actions),
  };
  const taxes = { defaults: async () => ({ iva: 19, spa: 10, ivaSpa: 19, specialSpa: 6 }) };
  return { service: new ExternalProductionBudgetsService(repository, taxes, permissions, config), calls };
}

test('External Production rejects writes without module access and does not call persistence', async () => {
  const { service, calls } = setup({ menu: false, actions: ['create'] });
  const result = await service.create(7, 33, validHeader);
  assert.deepEqual(result, {
    success: false, data: null,
    message: 'No tienes permiso para consultar presupuestos de producción externa',
    errorCode: 'EXTERNAL_PRODUCTION_BUDGET_FORBIDDEN',
  });
  assert.deepEqual(calls, []);
});

test('External Production validates required header fields before creating a budget', async () => {
  const { service, calls } = setup({ actions: ['create'] });
  const result = await service.create(7, 33, { ...validHeader, idProveedor: null });
  assert.deepEqual(result, {
    success: false, data: null,
    message: 'Cliente, proveedor, campaña, producto y servicio son obligatorios',
    errorCode: 'EXTERNAL_PRODUCTION_BUDGET_VALIDATION',
  });
  assert.deepEqual(calls, []);
});

test('External Production creates a valid header through the repository and returns its identifier', async () => {
  const { service, calls } = setup({ actions: ['create'] });
  const result = await service.create(7, 33, validHeader);
  assert.deepEqual(result, { success: true, data: { id: 501 }, message: 'Presupuesto #501 creado correctamente' });
  assert.deepEqual(calls, [['create', 7, validHeader]]);
});

test('External Production keeps the header unchanged when a provider change is linked to an OC', async () => {
  const { service, calls } = setup({ actions: ['edit'], overrides: { update: async (...args) => { calls.push(['update', ...args]); return 'provider-cost-order-linked'; } } });
  const result = await service.update(501, 7, 33, { ...validHeader, idProveedor: 21 });
  assert.deepEqual(result, {
    success: false, data: null,
    message: 'No es posible cambiar el proveedor porque el presupuesto tiene un detalle asociado a una orden de costo.',
    errorCode: 'EXTERNAL_PRODUCTION_BUDGET_VALIDATION',
  });
  assert.deepEqual(calls, [['update', 501, 7, { ...validHeader, idProveedor: 21 }]]);
});

test('External Production uses print-order permission and marks the external order when requested', async () => {
  const { service, calls } = setup({ actions: ['print'] });
  const denied = await service.print(501, 33, '1');
  assert.equal(denied.success, false);
  assert.equal(denied.message, 'No tienes permiso para imprimir órdenes de presupuesto');
  assert.deepEqual(calls, []);

  const permitted = setup({ actions: ['print-order'] });
  const printed = await permitted.service.print(501, 33, '1');
  assert.deepEqual(printed, {
    success: true, data: { id: 501, alreadyPrinted: false, stateChanged: true, orderPrinted: true },
    message: 'Orden marcada como impresa',
  });
  assert.deepEqual(permitted.calls, [['markPrinted', 501, true]]);
});

test('External Production order-list endpoint path delegates to the per-budget order query', async () => {
  const { service, calls } = setup({ actions: ['print-order'] });
  const result = await service.orders(501, 33);
  assert.deepEqual(result, { success: true, data: [], message: null });
  assert.deepEqual(calls, [['orders', 501]]);
});

test('External Production OC assignment persists charge, budget detail, and module link in one transaction', async () => {
  const writes = [];
  const db = {
    transaction: async (work) => work({ execute: async (sql, values = []) => {
      const query = sql.replace(/\s+/g, ' ').trim();
      if (/^(UPDATE|INSERT)/.test(query)) writes.push([query, values]);
      if (query.includes('FROM presup_prode')) return [[{ state: 1, fecha: '2026-12-01', idCliente: 10, idProveedor: 20, idServicio: 50, iva: 19 }]];
      if (query.includes('FROM sys_orden_costos')) return [[{ state: 27, idCliente: 10, idProveedor: 20, tipo: 'E', tipoPpto: 6, iva: 19 }]];
      if (query.includes('FROM sys_detalle_costo')) return [[{ idDetalle: 61, detalle: 'Producción externa', total: 500, totalCobrado: 100, disponible: 400 }]];
      if (query.startsWith('INSERT INTO det_prode')) return [{ insertId: 701, affectedRows: 1 }];
      return [{ affectedRows: 1 }];
    } }),
  };
  const repo = new ExternalProductionBudgetsRepository(db, {
    type: 6, tpoDoc: 'externa', statuses: config.statuses,
    costOrderStatuses: { canceled: 4, finalized: 8, pending: 25, printed: 27 },
  });
  const result = await repo.addCostOrderDetail(501, 801, 61, 250, 7, 19, { incentivo: 0 });
  assert.equal(result, 701);
  assert.ok(writes.some(([sql, values]) => sql.startsWith('UPDATE sys_detalle_costo') && values[0] === 250));
  assert.ok(writes.some(([sql, values]) => sql.startsWith('INSERT INTO det_prode') && values[0] === 501 && values[3] === 'Producción externa' && values[4] === 250));
  assert.ok(writes.some(([sql, values]) => sql.startsWith('INSERT INTO sys_oc_ppto') && values[0] === 801 && values[1] === 501 && values[2] === 701 && values[3] === 61 && values[5] === 250));
});

test('External Production refuses an OC assignment above available balance without writes', async () => {
  const writes = [];
  const db = {
    transaction: async (work) => work({ execute: async (sql) => {
      const query = sql.replace(/\s+/g, ' ').trim();
      if (/^(UPDATE|INSERT)/.test(query)) writes.push(query);
      if (query.includes('FROM presup_prode')) return [[{ state: 1, fecha: '2026-12-01', idCliente: 10, idProveedor: 20, idServicio: 50, iva: 19 }]];
      if (query.includes('FROM sys_orden_costos')) return [[{ state: 27, idCliente: 10, idProveedor: 20, tipo: 'E', tipoPpto: 6, iva: 19 }]];
      if (query.includes('FROM sys_detalle_costo')) return [[{ idDetalle: 61, total: 500, totalCobrado: 450, disponible: 50 }]];
      return [{ affectedRows: 1 }];
    } }),
  };
  const repo = new ExternalProductionBudgetsRepository(db, {
    type: 6, tpoDoc: 'externa', statuses: config.statuses,
    costOrderStatuses: { canceled: 4, finalized: 8, pending: 25, printed: 27 },
  });
  const result = await repo.addCostOrderDetail(501, 801, 61, 60, 7, 19, { incentivo: 0 });
  assert.equal(result, 'unavailable');
  assert.deepEqual(writes, []);
});
