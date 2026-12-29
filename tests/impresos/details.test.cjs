const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const f = require('../legacy/impresos/fixtures.json');
require.extensions['.ts'] = (module,file) => {
  const compilerOptions = {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,esModuleInterop:true};
  module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions}).outputText,file);
};
const {ImpresosController} = require('../../apps/api/src/budgets/impresos/impresos.controller');
const {ImpresosService} = require('../../apps/api/src/budgets/impresos/impresos.service');
const {ImpresosRepository} = require('../../apps/api/src/budgets/impresos/impresos.repository');
const actions = ['detail-list','detail-add','detail-edit','detail-delete','cost-search','cost-assign','cost-reverse'];
const operations = ['add-order','duplicate','replace','anule','anule-with-cost','view-anule'];
const detail = {...f.detail,unidad:1,dimp_id:70};
const assignment = {...detail,unidad:1,ordcos_id:501,detalle_orden:61,valor_asignado_oc:10000};
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');

function setup(opts={}) {
  const writes = [], calls = [], errors = [];
  const row = {...f.header,imp_id:42,est_id:1,num_impresiones:-1,...opts.header};
  const db = {
    async execute(sql) {
      if (sql.includes('COUNT(*)')) return [{total:1}];
      if (sql.includes('FROM impresos')) return [{...row,linked:opts.listLinked}];
      return [{name:'only_roles',value:'23'},{name:'exclude_roles',value:'6'},{name:'team_client',value:'1339'}];
    },
    async transaction(work) {
      const pending = [];
      let result;
      try { result = await work({async execute(query,values=[]) {
        const sql = query.replace(/\s+/g,' ').trim();
        calls.push(sql);
        assert.equal((sql.match(/\?/g)||[]).length,values.length);
        if (/^(UPDATE|INSERT|DELETE)/.test(sql)) {
          if (opts.fail && sql.includes(opts.fail)) throw Error('fixture');
          pending.push([sql.split(' SET')[0].split(' (')[0].split(' WHERE')[0],values]);
          return [{affectedRows:opts.miss && sql.includes(opts.miss)?0:1,insertId:opts.newId??70}];
        }
        if (sql.includes('FROM sys_users')) return [[{name:values[0]===17?'Ana':'Wrong'}]];
        if (sql.includes('FROM sys_consecutivos')) return [[{consecutivo:42}]];
        if (sql.includes('FROM ordenes')) return [[{ord_id:71,id_preorden:opts.pre??0}]];
        if (sql.includes('FROM sys_parameter_scoped')) return [[{name:'oc_old',value:'500'},{name:'credit_exclusions',value:'82,83'}]];
        if (sql.includes('FROM impresos')) return [[row]];
        if (sql.includes('SUM(dimp_total)')) return [[{value:opts.sum ?? 10000}]];
        if (sql.includes('FROM det_impresos')) return [[{...detail,imp_id:42,...opts.item}]];
        if (sql.includes('FROM sys_clients')) return [[{id_status:opts.clientStatus??1,total_credito:opts.credit||0,total_recaudado:0,total_retencion:0}]];
        if (sql.includes('all_presup')) return [[{debt:10000}]];
        if (sql.includes('FROM sys_orden_costos') || sql.includes('FROM ord_costos')) return [[{...f.cost,id_orden:values[0],...opts.order}]];
        if (sql.includes('FROM sys_detalle_costo') || sql.includes('FROM det_ordcostos')) {
          if (sql.includes('NOT EXISTS') && opts.foreignLink) return [[]];
          return [[{id_orden:values[0],id_detalle:61,detalle:'Print from OC',total:11000,total_cobrado:1000,...opts.cost}]];
        }
        if (sql.includes('FROM sys_oc_ppto') && sql.includes('COALESCE(modulo,0)<>?')) return [opts.foreignLinks || []];
        if (sql.includes('FROM sys_oc_ppto')) return [sql.includes('nota_credito=0') ? [{cobrado_item:opts.charged ?? 1000}] : opts.links || []];
        if (sql.includes('FROM cat_')) return [opts.invalid ? [] : [{id:2,label:'Libro'}]];
        throw Error(sql);
      }}); } catch(error) { errors.push(error); throw error; }
      writes.push(...pending);
      return result;
    },
  };
  const grants=opts.grants??['edit',...operations].filter(a=>a!==opts.deny);
  const permissions = {hasMenuAccess:async()=>!opts.noMenu,getRoleModuleActions:async()=>new Set(grants)};
  const api = new ImpresosController(new ImpresosService(new ImpresosRepository(db),permissions,{}));
  const run = (action,input={}) => api.details({roleId:opts.role||33,userId:17},'42',action,input);
  const actor={roleId:opts.role||33,userId:17};
  return {run,writes,calls,errors,operate:(action,input={})=>api.operation(actor,'42',action,input),list:()=>api.list(actor,{})};
}

async function reject(action,opts,input=detail) {
  const {run,writes} = setup(opts);
  const before = hash(writes);
  const result = await run(action,input);
  assert.equal(result.success,false);
  assert.equal(result.data,null);
  assert.ok(result.message);
  assert.notEqual(result.errorCode,'IMPRESOS_ERROR');
  assert.equal(hash(writes),before);
}

const linkedBudget = {item:assignment,links:[f.link],charged:11000,cost:{total_cobrado:11000},order:{id_estado:8}};
const replacement = {...linkedBudget,header:{est_id:47},order:{id_estado:25},newId:72};
const forged = {linked:false,authorized:true,userId:46,name:'Other',roleId:1,reason:'Error',total:0,order:'ABC'};
async function denied(action,opts,input=forged) {
  const {operate,writes,calls}=setup(opts);
  const before=hash(writes);
  const result=await operate(action,input);
  assert.equal(result.success,false,action);
  assert.equal(result.data,null);
  assert.ok(result.message);
  if (opts.fail) {
    assert.equal(result.errorCode,'IMPRESOS_ERROR');
    assert.ok(calls.at(-1).includes(opts.fail));
  } else assert.notEqual(result.errorCode,'IMPRESOS_ERROR');
  assert.equal(hash(writes),before);
}

test('operations require menu, team, role and fresh state',async()=>{
  for (const action of operations) {
    const header={est_id:action==='replace'?47:action==='view-anule'?9999:1};
    for (const restriction of [{deny:action},{noMenu:true},{role:23}]) await denied(action,{header,...restriction});
  }
  await denied('anule',{header:{num_impresiones:0}});
  await denied('replace',{});
  await denied('view-anule',{});
  await denied('add-order',{header:{est_id:47}});
  await denied('duplicate',{}, {imp_ivaspa:0});
});

test('linked cancellation requires both permissions, a real reason and owned current costs',async()=>{
  for (const deny of ['anule','anule-with-cost']) {
    const result=await setup({deny,listLinked:1}).list();
    assert.equal(result.data.rows[0].actions.includes('anule'),false);
    await denied('anule',{...linkedBudget,deny});
  }
  for (const restriction of [{noMenu:true},{role:23},{header:{est_id:47}},{links:[f.link,f.link]}]) {
    await denied('anule',{...linkedBudget,...restriction});
  }
  for (const reason of [undefined,' ','0',0,null,{},true]) await denied('anule',linkedBudget,{...forged,reason});
  for (const [action,opts] of [['anule',linkedBudget],['replace',replacement]]) {
    for (const link of [{id_ppto:41},{modulo:3},{id_detalle_ppto:71},{cobrado_item:1},{id_detalle_orden:99}]) {
      await denied(action,{...opts,links:[{...f.link,...link}]});
    }
    await denied(action,{...opts,links:[]});
    await denied(action,{...opts,item:{...assignment,ordcos_id:500},links:[{...f.link,id_orden:500}]});
    await denied(action,{...opts,order:{id_cliente:99}});
  }
  await denied('replace',{...replacement,miss:'UPDATE sys_oc_ppto'});
  await denied('anule',{...linkedBudget,fail:'UPDATE impresos'});
  await denied('replace',{...replacement,fail:'UPDATE sys_consecutivos'});
});

test('linked cancellation keeps details, reverses only owned charge and uses authenticated identity',async()=>{
  const {operate,writes,calls}=setup(linkedBudget);
  const result=await operate('anule',{...forged,reason:'  Corrección  '});
  assert.deepEqual(result,{success:true,message:'Presupuesto anulado.',data:{id:42}});
  assert.ok(calls.some(sql=>sql.includes('FROM sys_oc_ppto WHERE id_ppto=? AND modulo=? FOR UPDATE')));
  assert.deepEqual(writes,[['UPDATE sys_detalle_costo',[1000,501,61]],['DELETE FROM sys_oc_ppto',[42,9,70,501,61]],
    ['UPDATE sys_orden_costos',[1000,10000,27,501]],
    ['UPDATE impresos',[17,0,'Presupuesto anulado por Ana. Cobraba las ordenes 501. Motivo: Corrección',42]]]);
});

test('ordinary cancellation advances its own counter and detaches only an associated pre-order',async()=>{
  for (const pre of [0,88]) {
    const {operate,writes,calls}=setup({pre,header:{est_id:5},deny:'anule-with-cost'});
    assert.deepEqual(await operate('anule'),{success:true,message:'Presupuesto anulado.',data:{id:42}});
    assert.ok(calls.some(sql=>sql.includes("tipo='anulacion_ppto' FOR UPDATE")));
    assert.deepEqual(writes,[...pre?[
      ['UPDATE ordenes',[71,42,'impresos']],['UPDATE pre_orden_impreso',[71,42]],
      ['INSERT INTO sys_historial_orden',['Ana. Anulo el presupuesto N°42 asociado a esta orden ',17,71]],
    ]:[],['UPDATE impresos',[17,43,42]],['UPDATE sys_consecutivos',[43]]]);
  }
  await denied('anule',{pre:88,miss:'UPDATE pre_orden_impreso'});
  await denied('anule',{pre:88,fail:'UPDATE sys_consecutivos'});
});

test('order reference is independent of OC, and annulment info is read-only',async()=>{
  const ref=setup({...linkedBudget,header:{est_id:5}});
  const result=await ref.operate('add-order',{...forged,order:'  ABC-42  '});
  assert.deepEqual(result,{success:true,message:'Orden actualizada.',data:{id:42}});
  assert.deepEqual(ref.writes,[['UPDATE impresos',['  ABC-42  ',42]]]);
  const cleared=setup({...linkedBudget,header:{est_id:1}});
  assert.deepEqual(await cleared.operate('add-order',{order:''}),{success:true,message:'Orden actualizada.',data:{id:42}});
  assert.deepEqual(cleared.writes,[['UPDATE impresos',['',42]]]);
  const info=setup({header:{est_id:9999,fecha_anulacion:'2026-01-01',consecutivo_anulacion:43,imp_observacion:'Corrección'}});
  assert.deepEqual(await info.operate('view-anule'),{success:true,message:'Anulación consultada.',
    data:{id:42,date:'2026-01-01',number:43,note:'Corrección'}});
  assert.deepEqual(info.writes,[]);
});

for (const action of ['duplicate','replace']) test(action+' copies budget, detail and document with legacy ownership',async()=>{
  const replace=action==='replace';
  const header={est_id:47,imp_total:f.totals.budget,consecutivo_anulacion:5,fecha_anulacion:'2026-01-01'};
  const credit=10000+header.imp_total;
  const options={...replacement,header,credit};
  const {operate,writes,calls}=setup(options);
  const verb=replace?'Reemplazo':'Duplicado';
  assert.deepEqual(await operate(action,forged),{success:true,data:{id:43},message:replace?'Presupuesto reemplazado.':'Presupuesto duplicado.'});
  assert.ok(!calls.some(sql=>sql.includes('FROM sys_clients')&&sql.includes('total_credito')),`${action} must not enforce client credit during migration`);
  assert.ok(calls.some(sql=>sql.includes("tipo='presupuesto' FOR UPDATE")));
  assert.ok(calls.some(sql=>sql.includes('FROM ordenes WHERE doc_id=? AND tpo_doc=?')));
  assert.deepEqual(writes,[['INSERT INTO impresos',[43,17,17,`${replace?'':'Nota'} ${verb} del Presupuesto 42`,42]],
    ['INSERT INTO det_impresos',[43,42,70]],
    ...replace?[['UPDATE sys_oc_ppto',[43,72,42,9,70,501,61]],['UPDATE sys_orden_costos',[0,27,501]]]:[],
    ['INSERT INTO ordenes',[43,17,` ${verb} de la orden `,42,'impresos']],['UPDATE sys_consecutivos',[43]]]);
  const detailSql=calls.find(sql=>sql.startsWith('INSERT INTO det_impresos'));
  for (const key of Object.keys(f.detail)) assert.ok(detailSql.includes(key),key);
  for (const key of ['id_copy','ordcos_id','valor_asignado_oc']) assert.equal(detailSql.includes(key),replace);
});

test('detail add and edit do not enforce credit limits but still require an active client',async()=>{
  for(const action of ['detail-add','detail-edit']) {
    const state=setup({credit:1});
    const result=await state.run(action,detail);
    assert.equal(result.success,true,result.message);
    assert.ok(!state.calls.some(sql=>sql.includes('total_credito')));
    await reject(action,{clientStatus:9999});
  }
});

test('detail list, lookup and form catalogs',async()=>{
  const {run,writes}=setup();
  const list = await run('detail-list');
  assert.deepEqual(list.data.rows,[detail]);
  assert.deepEqual(list.data.elements,[{id:2,label:'Libro'}]);
  assert.equal(list.data.concepts.length,1);
  assert.equal(list.data.units.length,6);
  assert.deepEqual((await run('detail-list',{dimp_id:70})).data.rows,[detail]);
  assert.deepEqual(writes,[]);
});
test('detail listing is read-only; detail mutations are authorized by edit',async()=>{
  const {run}=setup({grants:['edit']});
  for(const action of ['detail-list','detail-add','detail-edit','detail-delete']) {
    const result=await run(action,detail);
    assert.equal(result.success,true,`${action} should be allowed to an editor`);
  }
  const readonly=await setup({grants:[]}).run('detail-list');
  assert.equal(readonly.success,true,'viewing details must not require edit');
});
test('legacy granular detail grants do not authorize CRUD without edit',async()=>{
  for(const action of ['detail-add','detail-edit','detail-delete']) {
    await reject(action,{grants:[action]});
  }
});
test('inactive or printed budget details remain readable without edit and without locks',async()=>{
  for(const header of [{est_id:5},{num_impresiones:0}]) {
    const {run,writes,calls}=setup({grants:[],header});
    const result=await run('detail-list');
    assert.equal(result.success,true,result.message);
    assert.deepEqual(result.data.actions,[]);
    assert.ok(!calls.some(sql=>sql.includes('FROM impresos')&&sql.endsWith('FOR UPDATE')));
    assert.ok(!calls.some(sql=>sql.includes('sys_parameter_scoped')&&sql.endsWith('FOR UPDATE')));
    assert.deepEqual(writes,[]);
    for(const action of ['detail-add','cost-search','cost-assign']) {
      const denied=await run(action,action==='cost-search'?{ordcos_id:501}:assignment);
      assert.equal(denied.success,false,`${action} remains blocked for a non-editable budget`);
    }
  }
  assert.equal((await setup({grants:[],header:{est_id:9999}}).run('detail-list')).success,false,
    'canceled budget details require view-anule');
  assert.equal((await setup({grants:['view-anule'],header:{est_id:9999}}).run('detail-list')).success,true);
});
test('cost operations are grouped under add-order without granular grants',async()=>{
  assert.equal((await setup({grants:['add-order']}).run('cost-search',{ordcos_id:501})).success,true);
  assert.equal((await setup({grants:['add-order']}).run('cost-assign',assignment)).success,true);
  assert.equal((await setup({grants:['add-order'],...linked}).run('cost-reverse',assignment)).success,true);
});
test('legacy granular cost grants do not authorize cost operations without add-order',async()=>{
  await reject('cost-search',{grants:['cost-search']},{ordcos_id:501});
  await reject('cost-assign',{grants:['cost-assign','cost-search']},assignment);
  await reject('cost-reverse',{grants:['cost-reverse'],...linked},assignment);
});
const fields = [2,3,1,4,'2','A5','A5','Local','Mate','Papel','A4','8','Prueba',2500];
for (const action of ['detail-add','detail-edit','detail-delete']) test(action+' commits scoped detail and legacy budget total',async()=>{
  const deleting = action==='detail-delete';
  const {run,writes,calls}=setup({sum:deleting?0:10000});
  const result = await run(action,{...detail,dimp_total:99});
  assert.equal(result.success,true,result.message);
  assert.ok(result.message);
  assert.deepEqual(writes,[{
    'detail-add':['INSERT INTO det_impresos',[42,...fields,10000]],
    'detail-edit':['UPDATE det_impresos',[...fields,10000,42,70]],
    'detail-delete':['DELETE FROM det_impresos',[42,70]],
  }[action],['UPDATE impresos',[deleting?0:10000,deleting?0:f.totals.budget,42]]]);
  assert.ok(calls.some(s=>s.includes('FROM impresos WHERE imp_id=? FOR UPDATE')));
  if(action!=='detail-add') assert.ok(calls.some(s=>/imp_id=\? AND dimp_id=\? FOR UPDATE/.test(s)));
});
test('historical SPA tax and not submitted defaults drive recalculation',async()=>{
  const {run,writes}=setup({header:{imp_ivaspa:5}});
  await run('detail-add',detail);
  assert.deepEqual(writes.at(-1),['UPDATE impresos',[10000,11655,42]]);
  await reject('detail-add',{}, {...detail,imp_ivaspa:5});
});
test('cost lookup separates historical read-only rows from current balance',async()=>{
  for(const ordcos_id of [500,501]) {
    const {run,writes,calls,errors}=setup();
    const result=await run('cost-search',{ordcos_id});
    assert.equal(result.success,true,`${ordcos_id}: ${result.message}${errors.length?`; ${errors.at(-1).stack}`:''}`);
    assert.equal(result.data.historical,ordcos_id===500);
    assert.equal(result.data.items[0].available,10000);
    assert.ok(calls.some(s=>s.includes(ordcos_id===500?'FROM det_ordcostos':'FROM sys_detalle_costo')));
    assert.deepEqual(writes,[]);
  }
});
test('cost lookup hides OC details already linked by another budget module',async()=>{
  const {run,calls,writes}=setup({foreignLink:true});
  const result=await run('cost-search',{ordcos_id:501});
  assert.equal(result.success,true);
  assert.deepEqual(result.data.items,[]);
  assert.ok(calls.some(sql=>sql.includes('NOT EXISTS') && sql.includes('sys_oc_ppto') && sql.includes('COALESCE(linked.modulo,0)<>?')));
  assert.deepEqual(writes,[]);
});
for(const amount of [4000,10000]) test('allocate '+amount+' and close only at full balance',async()=>{
  const {run,writes,calls}=setup({sum:amount});
  const result=await run('cost-assign',{...assignment,valor_asignado_oc:amount});
  assert.equal(result.success,true,result.message);
  assert.deepEqual(writes,[['INSERT INTO det_impresos',[42,2,3,1,4,'2','A5','A5','Local','Mate','Papel','A4','8','Print from OC',2500,amount,501,amount]],
    ['UPDATE sys_detalle_costo',[1000+amount,501,61]],['INSERT INTO sys_oc_ppto',[501,42,70,61,9,amount]],
    ['UPDATE sys_orden_costos',[1000+amount,10000-amount,amount===10000?8:27,501]],
    ['UPDATE impresos',[amount,amount===10000?11781:4712.4,42]]]);
  for(const table of ['sys_orden_costos','sys_detalle_costo','sys_oc_ppto']) assert.ok(calls.some(s=>s.includes('FROM '+table)&&s.endsWith('FOR UPDATE')));
  assert.ok(calls.some(sql=>sql.includes('FROM cat_elementos') && sql.includes('JOIN cat_concepto')),'OC assignment must validate selected catalogs');
});
test('OC assignment rejects missing required catalogs or tintas without writing',async()=>{
  for(const opts of [{invalid:true},{},{}]) {
    const input={...assignment};
    if(opts.invalid) input.elemento_id='999';
    if(!opts.invalid) input.dimp_tintas='';
    const state=setup(opts);
    const result=await state.run('cost-assign',input);
    assert.equal(result.success,false);
    assert.deepEqual(state.writes,[]);
  }
});
const linked={item:assignment,links:[f.link],cost:{total_cobrado:11000},order:{id_estado:8},charged:11000,sum:0};
function assertReversal(writes) {
  assert.deepEqual(writes,[
    ['UPDATE sys_detalle_costo',[1000,501,61]],
    ['DELETE FROM sys_oc_ppto',[42,9,70,501,61]],
    ['UPDATE sys_orden_costos',[1000,10000,27,501]],
    ['DELETE FROM det_impresos',[42,70]],
    ['UPDATE impresos',[0,0,42]],
  ]);
}

test('reversal uses the stored charge after ordinary header IVA changes from 19 to 5',async()=>{
  const header = {imp_iva:5,imp_ivaspa:19};
  const options = {...linked,header,order:{id_estado:8,iva:19},links:[{...f.link,nota_credito:0}]};
  const {run,writes} = setup(options);
  const result = await run('cost-reverse',assignment);
  assert.equal(result.success,true,result.message);
  assert.equal(result.message,'Asignación revertida.');
  assert.deepEqual(result.data,{value:0,total:0});
  assertReversal(writes);
  await reject('cost-reverse',options,{...assignment,imp_ivaspa:5});
  await reject('cost-reverse',{...options,deny:'add-order'},assignment);
  for (const action of ['cost-search','cost-assign']) await reject(action,{header},assignment);
});
test('reverse linked item reopens order and deletes only exact owner',async()=>{
  const {run,writes,calls}=setup(linked);
  const result=await run('cost-reverse',assignment);
  assert.equal(result.success,true,result.message);
  assertReversal(writes);
  assert.ok(calls.includes('DELETE FROM sys_oc_ppto WHERE id_ppto=? AND modulo=? AND id_detalle_ppto=? AND id_orden=? AND id_detalle_orden=?'));
});
for(const action of actions.filter(action=>action.startsWith('cost-'))) test(action+' requires menu, role, team, active unprinted budget',async()=>{
  for(const opts of [{deny:'add-order'},{noMenu:true},{role:23},{header:{est_id:5}},{header:{num_impresiones:0}}]) await reject(action,opts,assignment);
});
test('invalid catalogs and ordinary bypasses roll back',async()=>{
  for(const action of ['detail-add','detail-edit']) {
    await reject(action,{invalid:true});
    await reject(action,{},assignment);
    await reject(action,{}, {...detail,dimp_tintas:''});
    await reject(action,{}, {...detail,unidad:999});
  }
  for(const action of ['detail-edit','detail-delete']) {
    for(const opts of [linked,{links:[f.link]},{item:assignment},{item:{imp_id:43}}]) await reject(action,opts);
  }
});
test('reject mismatched or unavailable order and stale balances under lock',async()=>{
  for(const order of [{id_estado:4},{id_estado:8},{id_estado:25},{id_cliente:1},{id_proveedor:3},{tipo:'I'},{tipo_ppto:2},{iva:0}]) {
    for(const action of ['cost-search','cost-assign']) await reject(action,{order},assignment);
  }
  for(const opts of [{cost:{id_orden:502}},{cost:{id_detalle:62}},{cost:{total_cobrado:1001}},{charged:1001}]) await reject('cost-assign',opts,assignment);
  for(const amount of [0,-1,10001]) await reject('cost-assign',{}, {...assignment,valor_asignado_oc:amount});
  await reject('cost-assign',{}, {...assignment,ordcos_id:500});
  await reject('cost-assign',{foreignLinks:[{modulo:3}]},assignment);
});
test('reverse rejects historical collisions, mismatched owners and stale charge',async()=>{
  for(const change of [{modulo:2},{id_ppto:43},{id_detalle_ppto:71},{id_orden:502},{id_detalle_orden:62},{cobrado_item:1}]) {
    await reject('cost-reverse',{...linked,links:[{...f.link,...change}]},assignment);
  }
  await reject('cost-reverse',{...linked,cost:{total_cobrado:1}},assignment);
  await reject('cost-reverse',{...linked,item:{...assignment,ordcos_id:500},links:[{...f.link,id_orden:500}]},{...assignment,ordcos_id:500});
});
