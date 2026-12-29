const test = require('node:test');
const assert = require('node:assert/strict');
const { applySeedTransaction, verifyImpresosActions } = require('../../scripts/impresos-seed-validation');

const parentActions = [
  ['create', 'Nuevo presupuesto'],
  ['edit', 'Editar'],
  ['add-order', 'Add Orden'],
  ['anule', 'Anular'],
  ['anule-with-cost', 'Anular impresos con órdenes de costo (requiere Anular)'],
  ['view-anule', 'Ver Anulación'],
  ['duplicate', 'Duplicar'],
  ['replace', 'Reemplazar'],
  ['print', 'Imprimir'],
  ['print-order', 'Imprimir Orden'],
  ['support', 'Soporte'],
].map(([action_code, label]) => ({ action_code, label, is_active: 1 }));

test('fresh Impresos database passes with no pre-existing child actions', () => {
  assert.doesNotThrow(() => verifyImpresosActions(parentActions));
});

test('existing inactive child actions are accepted', () => {
  assert.doesNotThrow(() => verifyImpresosActions([
    ...parentActions,
    { action_code: 'detail-add', label: 'Agregar detalle', is_active: 0 },
  ]));
});

test('active redundant child actions are rejected', () => {
  assert.throws(() => verifyImpresosActions([
    ...parentActions,
    { action_code: 'detail-add', label: 'Agregar detalle', is_active: 1 },
  ]), /redundant child permissions/i);
});

test('missing parent actions are rejected', () => {
  assert.throws(() => verifyImpresosActions(parentActions.slice(1)), /permission create is missing/i);
});

function mockConnection(actionRows) {
  const calls = { begin: 0, commit: 0, rollback: 0, seeds: [] };
  return {
    calls,
    beginTransaction: async () => { calls.begin += 1; },
    query: async (sql) => { calls.seeds.push(sql); return [{ affectedRows: 1 }, []]; },
    execute: async () => [actionRows, []],
    commit: async () => { calls.commit += 1; },
    rollback: async () => { calls.rollback += 1; },
  };
}

test('fresh Impresos seed transaction commits after parent-action validation', async () => {
  const connection = mockConnection(parentActions);
  const sqlFiles = [{ relativePath: '022.sql', sql: 'seed 022' }, { relativePath: '023.sql', sql: 'seed 023' }];

  await applySeedTransaction(connection, sqlFiles, { log() {} });

  assert.deepEqual(connection.calls, { begin: 1, commit: 1, rollback: 0, seeds: ['seed 022', 'seed 023'] });
});

test('failed child-action validation rolls back the seed transaction', async () => {
  const connection = mockConnection([
    ...parentActions,
    { action_code: 'detail-add', label: 'Agregar detalle', is_active: 1 },
  ]);

  await assert.rejects(
    applySeedTransaction(connection, [{ relativePath: '022.sql', sql: 'seed 022' }], { log() {} }),
    /redundant child permissions/i,
  );
  assert.equal(connection.calls.commit, 0);
  assert.equal(connection.calls.rollback, 1);
});
