const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, file) => {
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true, esModuleInterop: true };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};
const { RevistaBudgetsService } = require('../../apps/api/src/budgets/revista/revista-budgets.service');

test('cancelled Revista support download requires view-anule before attachment lookup', async () => {
  const calls = [];
  const service = new RevistaBudgetsService({
    support: async () => { calls.push('support'); return { idEstado: 9999 }; },
    attachments: async () => { calls.push('attachments'); return [{ nombre: 'private.pdf' }]; },
  }, {
    hasMenuAccess: async () => true,
    getRoleModuleActions: async () => new Set(['support']),
  }, {}, {});
  const result = await service.download(42, 'private.pdf', 33);
  assert.deepEqual(calls, ['support']);
  assert.deepEqual(result, { ok: false, message: 'No tienes permiso para ejecutar esta acción' });
});
