const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const revistaUi = fs.readFileSync('apps/web/src/pages/RevistaBudgetForm.tsx', 'utf8');

require.extensions['.ts'] = (module, file) => {
  const compilerOptions = {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,esModuleInterop:true};
  module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions}).outputText,file);
};

const {RevistaBudgetsService} = require('../../apps/api/src/budgets/revista/revista-budgets.service');
const {RevistaBudgetsRepository} = require('../../apps/api/src/budgets/revista/revista-budgets.repository');

function setup() {
  const calls = [];
  const repo = {addCost:async(...args)=>{calls.push(args);return 77;}};
  const permissions = {hasMenuAccess:async()=>true,getRoleModuleActions:async()=>new Set(['add-order'])};
  const service = new RevistaBudgetsService(repo,permissions,{},{});
  return {service,calls};
}

const complete = {orderId:501,orderDetailId:61,assigned:450, titulo:'Portada',unidad:2,tintaId:4,tamano:'A4',frecuencia:'Semanal',numAvisos:3,posicion:'Página 2',tarifa:150,valor:450,total:450,tipo:2,fechas:'2026-12-10,2026-12-17',detalle:'Edición especial'};

test('OC association validates every required Revista field before persisting',async()=>{
  for (const key of ['titulo','unidad','tintaId','tamano','frecuencia','numAvisos','posicion','tarifa','valor']) {
    const {service,calls}=setup();
    const result=await service.addCost(42,17,33,{...complete,[key]:''});
    assert.equal(result.success,false,key);
    assert.equal(result.data,null,key);
    assert.equal(calls.length,0,key);
  }
});

test('OC association passes Revista fields with the assigned amount to persistence',async()=>{
  const {service,calls}=setup();
  const result=await service.addCost(42,17,33,complete);
  assert.equal(result.success,true,result.message);
  const {orderId,orderDetailId,assigned,...fields}=complete;
  assert.deepEqual(calls,[[42,orderId,orderDetailId,assigned,17,fields]]);
});

test('repository persists Revista fields and preserves OC description, assigned total and transactional balance link',async()=>{
  const writes=[];
  const db={transaction:async(work)=>work({execute:async(sql,values=[])=>{
    const query=sql.replace(/\s+/g,' ').trim();
    if (/^(UPDATE|INSERT)/.test(query)) writes.push([query,values]);
    if (query.includes('FROM presup_revis')) return [[{state:1,client:8,provider:9,iva:19}]];
    if (query.includes('FROM sys_orden_costos')) return [[{client:8,provider:9,tipo:'E',tipoPpto:3}]];
    if (query.includes('FROM sys_detalle_costo')) return [[{detalle:'Original OC text',total:900,total_cobrado:100}]];
    return [{insertId:77,affectedRows:1}];
  }})};
  const repo=new RevistaBudgetsRepository(db);
  const {orderId,orderDetailId,assigned,...fields}=complete;
  assert.equal(await repo.addCost(42,orderId,orderDetailId,assigned,17,fields),77);
  const detailWrite=writes.find(([sql])=>sql.startsWith('INSERT INTO det_revis'));
  assert.deepEqual(detailWrite[1],[42,'Portada',2,4,'A4','Semanal',3,'Página 2',150,450,450,2,'2026-12-10,2026-12-17','Edición especial',450,501]);
  assert.ok(writes.some(([sql])=>sql.startsWith('UPDATE sys_detalle_costo')));
  assert.ok(writes.some(([sql,values])=>sql.startsWith('INSERT INTO sys_oc_ppto')&&values[0]===501&&values[1]===42&&values[2]===77&&values[3]===61&&values[5]===450));
});

test('Revista OC flow searches first, selects a source detail, then shows the complete form with required markers and in-modal feedback',()=>{
  assert.match(revistaUi, /aria-labelledby="revista-oc-modal-title"/);
  assert.match(revistaUi, /Buscar orden de costo/);
  assert.match(revistaUi, /Selecciona el detalle de OC que deseas asociar/);
  assert.match(revistaUi, /selectedOcDetail/);
  assert.match(revistaUi, /requiredLabel/);
  assert.match(revistaUi, /Completa los campos obligatorios del detalle de Revista/);
  assert.match(revistaUi, /El valor a asignar debe ser mayor que cero y no superar el valor disponible\./);
  assert.match(revistaUi, /role="dialog"[\s\S]*?ocMessage &&/);
});

test('Revista OC modal exposes optional, calculated, and date-picker controls from the normal detail form',()=>{
  const start = revistaUi.indexOf('{selectedOcDetail !== null');
  const end = revistaUi.indexOf('</section></div>}', start);
  assert.ok(start >= 0 && end > start, 'selected OC detail form should be inside the OC modal');
  const selectedForm = revistaUi.slice(start, end);
  for (const control of ['Tipo', 'Fecha Inserción', 'Detalle', 'MultiDatePicker', 'Valor', 'Total', "ocSelect(row, 'tipo'", 'row.fechas', 'row.detalle']) {
    assert.ok(selectedForm.includes(control), `OC detail form should include ${control}`);
  }
});

test('Revista uses the Impresos-style OC reversal icon and expands detail/observation sections',()=>{
  const detailRows = revistaUi.slice(revistaUi.indexOf('details.map((row)'), revistaUi.indexOf('</tbody>', revistaUi.indexOf('details.map((row)')));
  assert.match(detailRows, /title=\{Number\(row\.ordenCosto\) > 0 \? 'Revertir OC' : 'Eliminar detalle'\}/);
  assert.ok(revistaUi.includes("d={Number(row.ordenCosto) > 0 ? 'M3 10a9 9 0 1 1 2.6 6.4M3 4v6h6' : 'M3 6h18"));
  assert.doesNotMatch(detailRows, />Eliminar y revertir OC</);
  assert.match(detailRows, /canEdit && <button/);
  assert.match(detailRows, /canEdit && !Number\(row\.ordenCosto\)/);
  assert.match(revistaUi, /liberará el valor cobrado/);
  assert.equal((revistaUi.match(/className="budget-full-width"/g) || []).length, 2);
  assert.match(revistaUi, /\.budget-full-width\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(revistaUi, /display:\s*'contents'/);
});

test('Revista places the OC association action in the form header',()=>{
  assert.ok(revistaUi.indexOf('Agregar desde orden de costo') < revistaUi.indexOf('<div className="revista-budget-layout">'));
  assert.doesNotMatch(revistaUi, /<section[^>]*>\s*<h2[^>]*>Orden de costo<\/h2>/);
});

test('Revista closes the OC modal after successful detail association',()=>{
  assert.match(revistaUi, /setMessage\(\{ type: 'success', text: r\.message \|\| 'Detalle agregado desde la orden\.' \}\); setOcModalOpen\(false\)/);
});

test('Revista OC insertion dates and detail fields span the form like manual detail entry',()=>{
  assert.match(revistaUi, /<div style=\{\{ gridColumn: '1 \/ -1' \}\}><label htmlFor=\{`Revista-oc-fechas-/);
  assert.match(revistaUi, /<div style=\{\{ gridColumn: '1 \/ -1' \}\}><label htmlFor=\{`Revista-oc-detalle-/);
});

test('Revista cancelled support download requires view-anule before attachment lookup', async () => {
  const calls = [];
  const service = new RevistaBudgetsService({
    support: async () => { calls.push('support'); return { idEstado: 9999 }; },
    attachments: async () => { calls.push('attachments'); return [{ nombre: 'private.pdf' }]; },
  }, {
    hasMenuAccess: async () => true,
    getRoleModuleActions: async () => new Set(['support']),
  }, {}, {});

  const result = await service.download(42, 'private.pdf', 33);

  assert.deepEqual(result, { ok: false, message: 'No tienes permiso para ejecutar esta acción' });
  assert.deepEqual(calls, ['support']);
});
