const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, file) => {
  const compilerOptions = {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2021,
    experimentalDecorators: true,
    esModuleInterop: true,
  };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};

const { ReportsRepository } = require('../../apps/api/src/reports/reports.repository');

function setup(tableColumns) {
  const queries = [];
  const db = {
    async execute(sql, params = []) {
      if (sql.includes('information_schema.COLUMNS')) {
        return (tableColumns[params[0]] || []).map((columnName) => ({ columnName }));
      }
      queries.push({ sql, params });
      return [];
    },
  };
  return { repository: new ReportsRepository(db), queries };
}

const filters = { fechaIni: '2026-01-01', fechaFin: '2026-12-31', cliente: null, proveedor: null };

test('general report returns zero faltante for finalized current cost orders', async () => {
  const { repository, queries } = setup({
    sys_orden_costos: ['id_orden', 'fecha', 'id_estado', 'tipo_ppto', 'valor', 'porc_descuento', 'porc_iva'],
    sys_detalle_costo: ['id_orden', 'id_detalle', 'detalle', 'valor', 'total', 'total_cobrado'],
  });

  await repository.findCostOrdersReport(filters);

  assert.match(queries[0].sql, /CASE WHEN o\.id_estado = 8 THEN 0\s+ELSE GREATEST\([\s\S]*?\)\s+END AS faltante/);
});

test('general report returns zero faltante for finalized legacy cost orders', async () => {
  const { repository, queries } = setup({
    ord_costos: ['ordcos_id', 'ordcos_fecha', 'id_estado', 'ordcos_vlrfaltante'],
    det_ordcostos: ['ordcos_id'],
  });

  await repository.findCostOrdersReport(filters);

  assert.match(queries[0].sql, /CASE WHEN o\.id_estado = 8 THEN 0 ELSE COALESCE\(o\.ordcos_vlrfaltante, 0\) END AS faltante/);
});
