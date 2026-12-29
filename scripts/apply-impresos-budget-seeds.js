#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

const ROOT_DIR = path.resolve(__dirname, '..');
const SQL_FILES = [
  'docs/sql/022_seed_impreso_budget_actions.sql',
  'docs/sql/023_seed_impreso_budget_detail_actions.sql',
  'docs/sql/024_seed_impreso_budget_operations.sql',
  'docs/sql/025_seed_impreso_budget_print_support_actions.sql',
];

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).reduce((env, line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return env;
    const separator = trimmed.indexOf('=');
    if (separator < 0) return env;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    env[key] = value;
    return env;
  }, {});
}

async function main() {
  const env = { ...parseEnvFile(path.join(ROOT_DIR, '.env')), ...process.env };
  const config = {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD || '',
  };
  if (!config.database || !config.user) throw new Error('DB_NAME and DB_USER are required.');

  const sqlFiles = SQL_FILES.map((relativePath) => ({
    relativePath,
    sql: fs.readFileSync(path.join(ROOT_DIR, relativePath), 'utf8'),
  }));
  if (process.argv.includes('--dry-run')) {
    console.log(`Dry run: validated ${sqlFiles.length} Impresos SQL files; no connection opened.`);
    return;
  }

  let connection;
  try {
    connection = await mysql.createConnection({ ...config, multipleStatements: true });
    const [tables] = await connection.query(
      `SELECT COUNT(*) AS count FROM information_schema.tables
       WHERE table_schema = DATABASE()
         AND table_name IN ('app_menus', 'app_actions', 'sys_parameter_scoped')`,
    );
    if (Number(tables[0].count) !== 3) throw new Error('Required database schema is incomplete.');

    await connection.beginTransaction();
    for (const file of sqlFiles) {
      await connection.query(file.sql);
      console.log(`Applied ${file.relativePath}`);
    }
    const [hiddenDetails] = await connection.execute(
      `SELECT COUNT(*) AS count FROM app_actions
       WHERE module_code='impresos-budgets' AND is_active=0
         AND action_code IN ('detail-list', 'detail-add', 'detail-edit', 'detail-delete',
           'cost-search', 'cost-assign', 'cost-reverse', 'support-upload', 'support-download')`,
    );
    if (Number(hiddenDetails[0].count) !== 9) throw new Error('Redundant child permissions were not disabled.');
    const expected = new Map([
      ['create', 'Nuevo presupuesto'], ['edit', 'Editar'], ['add-order', 'Add Orden'],
      ['anule', 'Anular'], ['anule-with-cost', 'Anular impresos con órdenes de costo (requiere Anular)'],
      ['view-anule', 'Ver Anulación'], ['duplicate', 'Duplicar'], ['replace', 'Reemplazar'],
      ['print', 'Imprimir'], ['print-order', 'Imprimir Orden'], ['support', 'Soporte'],
    ]);
    const [activeRows] = await connection.execute(
      `SELECT action_code, label, is_active FROM app_actions WHERE module_code='impresos-budgets'`,
    );
    const activeByCode = new Map(activeRows.filter((row) => Number(row.is_active) === 1).map((row) => [row.action_code, row.label]));
    for (const [action, label] of expected) {
      if (activeByCode.get(action) !== label) throw new Error(`Expected permission ${action} is missing or mislabeled.`);
    }
    await connection.commit();
    console.log('Verified the 11 parent permissions and nine inactive child permissions.');
    console.log('Impresos budget SQL completed successfully.');
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    console.error(`Impresos budget SQL failed (${error.code || error.name || 'unknown'}); deployment must stop.`);
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

main().catch((error) => {
  console.error(`Impresos budget SQL preflight failed (${error.code || error.name || 'unknown'}); deployment must stop.`);
  process.exitCode = 1;
});
