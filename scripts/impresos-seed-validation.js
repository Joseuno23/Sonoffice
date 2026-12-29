const REDUNDANT_CHILD_ACTIONS = new Set([
  'detail-list',
  'detail-add',
  'detail-edit',
  'detail-delete',
  'cost-search',
  'cost-assign',
  'cost-reverse',
  'support-upload',
  'support-download',
]);

const EXPECTED_PARENT_ACTIONS = new Map([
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
]);

function verifyImpresosActions(rows) {
  const activeByCode = new Map(
    rows.filter((row) => Number(row.is_active) === 1).map((row) => [row.action_code, row.label]),
  );

  for (const [action, label] of EXPECTED_PARENT_ACTIONS) {
    if (activeByCode.get(action) !== label) {
      throw new Error(`Expected permission ${action} is missing or mislabeled.`);
    }
  }

  const activeRedundantActions = rows
    .filter((row) => REDUNDANT_CHILD_ACTIONS.has(row.action_code) && Number(row.is_active) === 1)
    .map((row) => row.action_code);
  if (activeRedundantActions.length > 0) {
    throw new Error(`Redundant child permissions are active: ${activeRedundantActions.join(', ')}.`);
  }
}

async function applySeedTransaction(connection, sqlFiles, logger = console) {
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    for (const file of sqlFiles) {
      await connection.query(file.sql);
      logger.log(`Applied ${file.relativePath}`);
    }
    const [actionRows] = await connection.execute(
      `SELECT action_code, label, is_active FROM app_actions WHERE module_code='impresos-budgets'`,
    );
    verifyImpresosActions(actionRows);
    await connection.commit();
  } catch (error) {
    if (transactionStarted) await connection.rollback().catch(() => {});
    throw error;
  }
}

module.exports = { applySeedTransaction, verifyImpresosActions };
