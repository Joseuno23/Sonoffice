const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const runner = path.join(root, 'scripts/apply-media-budget-seeds.js');

function run(args = [], envOverrides = {}) {
  return spawnSync(process.execPath, [runner, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, DB_NAME: 'seed-test', DB_USER: 'seed-test', DB_PASSWORD: '', ...envOverrides },
  });
}

test('budget-only media seed run lists all six budget-module seed files and excludes expense-order seeds', () => {
  const result = run(['--dry-run', '--budget-modules-only']);
  assert.equal(result.status, 0, result.stderr);
  for (const seed of ['012', '013', '014', '017', '018', '019', '020', '021']) {
    assert.match(result.stdout, new RegExp(`database/sql/${seed}_`), seed);
  }
  assert.doesNotMatch(result.stdout, /database\/sql\/015_/);
  assert.doesNotMatch(result.stdout, /database\/sql\/016_/);
});

test('default media seed run retains expense-order seeds for existing callers', () => {
  const result = run(['--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /database\/sql\/015_seed_expense_orders_menu_actions\.sql/);
  assert.match(result.stdout, /database\/sql\/016_seed_reports_expense_orders_menu\.sql/);
});

test('seed runner help documents the budget-only option', () => {
  const result = run(['--help', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--budget-modules-only/);
  assert.match(result.stdout, /--dry-run/);
});

test('dry-run lists budget seeds without requiring database credentials or executing SQL', () => {
  const result = run(['--dry-run', '--budget-modules-only'], { DB_NAME: '', DB_USER: '', DB_PASSWORD: '' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /database\/sql\/012_seed_media_budgets_menu\.sql/);
  assert.doesNotMatch(result.stdout, /database\/sql\/015_|database\/sql\/016_/);
  assert.match(result.stdout, /Dry run: no se abrió conexión y no se ejecutó SQL/);
});

test('VM deploy applies budget-only media seeds before the Impresos seeds', () => {
  const script = fs.readFileSync(path.join(root, 'scripts/deploy-vm-remote.sh'), 'utf8');
  const mediaSeed = script.indexOf('npm run db:apply-media-budget-seeds -- --budget-modules-only');
  const impresosSeed = script.indexOf('npm run db:apply-impresos-budget-seeds');
  assert.ok(mediaSeed >= 0, 'deployment must apply the approved budget-only media seed set');
  assert.ok(impresosSeed > mediaSeed, 'media prerequisites must run before Impresos seeds');
});
