#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const DRY_RUN = process.argv.includes('--dry-run');
const BUDGET_MODULES_ONLY = process.argv.includes('--budget-modules-only');
const SHOW_HELP = process.argv.includes('--help');

const SQL_FILES = [
  'database/sql/012_seed_media_budgets_menu.sql',
  'database/sql/013_seed_external_production_budget_actions.sql',
  'database/sql/014_seed_internal_production_budget_actions.sql',
  'database/sql/015_seed_expense_orders_menu_actions.sql',
  'database/sql/016_seed_reports_expense_orders_menu.sql',
  'database/sql/017_seed_avisos_budget_menu_actions.sql',
  'database/sql/018_create_scoped_parameters.sql',
  'database/sql/019_seed_avisos_scoped_defaults.sql',
  'database/sql/020_seed_clasificado_budget_actions.sql',
  'database/sql/021_seed_revista_budget_actions.sql',
];
const EXPENSE_ORDER_SQL_FILES = new Set([
  'database/sql/015_seed_expense_orders_menu_actions.sql',
  'database/sql/016_seed_reports_expense_orders_menu.sql',
]);

function printHelp() {
  console.log('Usage: node scripts/apply-media-budget-seeds.js [--dry-run] [--budget-modules-only]');
  console.log('  --dry-run              List the selected SQL files without connecting or executing SQL.');
  console.log('  --budget-modules-only  Apply 012–014 and 017–021, excluding expense-order/report seeds 015–016.');
  console.log('  Default                Apply all SQL files 012–021.');
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).reduce((env, line) => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      return env;
    }

    const separatorIndex = trimmed.indexOf('=');

    if (separatorIndex === -1) {
      return env;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    env[key] = value;
    return env;
  }, {});
}

function maskPassword(password) {
  if (!password) {
    return '<empty>';
  }

  return `${'*'.repeat(Math.min(password.length, 8))} (${password.length} chars)`;
}

function readSqlFiles(relativePaths) {
  return relativePaths.map((relativePath) => {
    const absolutePath = path.join(ROOT_DIR, relativePath);

    if (!absolutePath.startsWith(ROOT_DIR + path.sep)) {
      throw new Error(`Ruta SQL fuera del proyecto: ${relativePath}`);
    }

    return {
      relativePath,
      sql: fs.readFileSync(absolutePath, 'utf8'),
    };
  });
}

async function main() {
  if (SHOW_HELP) {
    printHelp();
    return;
  }

  const fileEnv = parseEnvFile(ENV_PATH);
  const env = { ...fileEnv, ...process.env };
  const config = {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD || '',
  };
  const selectedSqlFiles = BUDGET_MODULES_ONLY
    ? SQL_FILES.filter((relativePath) => !EXPENSE_ORDER_SQL_FILES.has(relativePath))
    : SQL_FILES;
  const sqlFiles = readSqlFiles(selectedSqlFiles);

  console.log('==> Target database');
  console.log(`Host: ${config.host}`);
  console.log(`Port: ${config.port}`);
  console.log(`Database: ${config.database || '<missing>'}`);
  console.log(`User: ${config.user || '<missing>'}`);
  console.log(`Password: ${maskPassword(config.password)}`);
  console.log('');

  console.log('==> SQL files to execute');
  for (const file of sqlFiles) {
    console.log(`- ${file.relativePath}`);
  }
  console.log('');

  if (!DRY_RUN && (!config.database || !config.user)) {
    throw new Error('DB_NAME y DB_USER son obligatorios. Revisá .env antes de ejecutar.');
  }

  if (DRY_RUN) {
    console.log('==> Dry run: no se abrió conexión y no se ejecutó SQL.');
    return;
  }

  const mysql = require('mysql2/promise');
  const connection = await mysql.createConnection({
    ...config,
    multipleStatements: true,
  });

  try {
    await connection.beginTransaction();

    for (const file of sqlFiles) {
      console.log(`==> Ejecutando ${file.relativePath}`);
      await connection.query(file.sql);
    }

    await connection.commit();
    console.log('==> Seeds aplicados correctamente.');

    const [menuRows] = await connection.query(
      "SELECT code, COUNT(*) AS count FROM app_menus WHERE code LIKE 'media.budgets%' OR code LIKE 'media.expense-orders%' GROUP BY code ORDER BY code"
    );
    const [reportMenuRows] = await connection.query(
      "SELECT code, COUNT(*) AS count FROM app_menus WHERE code LIKE 'reports.cost-orders%' OR code LIKE 'reports.expense-orders%' GROUP BY code ORDER BY code"
    );
    const [actionRows] = await connection.query(
      "SELECT module_code, COUNT(*) AS count FROM app_actions WHERE module_code IN ('external-production-budgets', 'internal-production-budgets', 'expense-orders', 'avisos-budgets', 'clasificados-budgets', 'revista-budgets') GROUP BY module_code ORDER BY module_code"
    );
    const [avisosParameterRows] = await connection.query(
      "SELECT parameter_name, parameter_value FROM sys_parameter_scoped WHERE module_code = 'avisos' ORDER BY parameter_name"
    );

    console.log('');
    console.log('==> Conteo app_menus media codes');
    for (const row of menuRows) {
      console.log(`${row.code}: ${row.count}`);
    }

    console.log('');
    console.log('==> Conteo app_menus report codes');
    for (const row of reportMenuRows) {
      console.log(`${row.code}: ${row.count}`);
    }

    console.log('');
    console.log('==> Conteo app_actions media modules');
    for (const row of actionRows) {
      console.log(`${row.module_code}: ${row.count}`);
    }

    console.log('');
    console.log('==> Parámetros scoped de Avisos');
    for (const row of avisosParameterRows) {
      console.log(`${row.parameter_name}: ${row.parameter_value}`);
    }
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error(`ERROR rollback falló: ${rollbackError.message}`);
    }

    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
});
