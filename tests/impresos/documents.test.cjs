const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const {createHash} = require('node:crypto');
const f = require('../legacy/impresos/fixtures.json');
const files = new Map();
const disk = {
  async mkdir() {},
  async lstat(path) {
    if (path.endsWith('/link.pdf')) return {isFile:()=>false};
    if (!path.includes('.')) return {isDirectory:()=>true};
    if (files.has(path)) return {isFile:()=>true,nlink:1};
    throw Object.assign(Error(),{code:'ENOENT'});
  },
  async open(path,flags) {
    if (flags==='wx') {
      if (files.has(path)) throw Error('exists');
      files.set(path,null);
    } else if (!files.has(path)) throw Error('missing');
    return {
      stat:()=>disk.lstat(path), readFile:async()=>files.get(path), close:async()=>{},
      async writeFile(data) { files.set(path,data); if (path.endsWith('partial.pdf')) throw Error('full'); },
    };
  },
  async unlink(path) { files.delete(path); },
};
require.extensions['.ts'] = (module,file) => {
  const load = module.require.bind(module);
  module.require = name => {
    if (name.endsWith('/uploads-path')) return {UPLOADS_DIR:'/new',EXTERNAL_PRODUCTION_SUPPORT_DIR:'/old'};
    if (name.endsWith('fs/promises')) return disk;
    return load(name);
  };
  const compilerOptions = {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,experimentalDecorators:true,esModuleInterop:true};
  module._compile(ts.transpileModule(require('fs').readFileSync(file,'utf8'),{compilerOptions}).outputText,file);
};
const {ImpresosService} = require('../../apps/api/src/budgets/impresos/impresos.service');
const {ImpresosRepository} = require('../../apps/api/src/budgets/impresos/impresos.repository');
const actions=['print','print-order','support'];
const pdf={originalname:'new.pdf',mimetype:'application/pdf',buffer:Buffer.from('%PDF-1.4\n1 0 obj\nendobj\n%%EOF')};
const user={roleId:33,userId:17};
const old={nombre:'old.txt',fecha:'2026-01-01'};
function setup(opts={}) {
  files.clear();
  files.set('/old/9/42/old.txt',Buffer.from('legacy'));
  const writes=[];
  const row={...f.header,imp_id:42,est_id:opts.state??1,num_impresiones:-1,imp_valor:10000,imp_total:11781};
  const db={
    async execute(sql) {
      if (sql.includes('sys_parameter_scoped')) return [{name:'only_roles',value:opts.scope?'33':'23'},
        {name:'exclude_roles',value:'6'},{name:'team_client',value:'1339'}];
      if (sql.includes('COUNT(*)')) return [{total:1}];
      return [row];
    },
    async transaction(work) {
      const pending=[];
      const result=await work({async execute(sql,values=[]) {
        assert.equal((sql.match(/\?/g)||[]).length,values.length);
        if (/^(UPDATE|INSERT)/.test(sql)) {
          pending.push([sql.split(' ')[1]==='INTO'?sql.split(' ')[2]:sql.split(' ')[1],values]);
          return [{affectedRows:opts.fail && sql.includes(opts.fail)?0:1}];
        }
        if (sql.includes('FROM ordenes')) {
          assert.match(sql,/doc_id=\? AND tpo_doc=\? FOR UPDATE/);
          assert.deepEqual(values,[42,'impresos']);
          return [opts.missing?[]:[{ord_id:71,num_impresiones:2,ord_observacion:'Orden especial'}]];
        }
        if (sql.includes('FROM sys_adjunto_ppto')) {
          assert.match(sql,/ppto=\? AND modulo=\?/);
          assert.deepEqual(values,[42,9]);
          return [[old,{nombre:'link.pdf'},...writes.map(([,v])=>({nombre:v[0]}))]];
        }
        if (sql.includes('FROM det_impresos')) return [[{...f.detail,elemento:'Libro',concepto:'Diseño'}]];
        if (sql.includes('FROM sys_historial_orden')) return [[{texto:'Historial especial'}]];
        if (sql.includes('FROM factura_presup')) return [[{consecutivo:82}]];
        if (sql.includes('FROM sys_data_billing')) return [[{razonSocial:'Empresa'}]];
        if (sql.includes('FROM impresos im')) return [[{cliente:'Cliente',producto:'Producto'}]];
        if (sql.includes('FROM impresos')) return [[row]];
        throw Error(sql);
      }});
      if (opts.commitFail) throw Error('rollback');
      writes.push(...pending);
      return result;
    },
  };
  const grants=opts.grants??[...actions,'view-anule'].filter(a=>a!==opts.deny);
  const permissions={hasMenuAccess:async()=>!opts.noMenu,getRoleModuleActions:async()=>new Set(grants)};
  const service=new ImpresosService(new ImpresosRepository(db),permissions,{});
  const run=(action,input)=>service.document(user,'42',action,input);
  const hash=()=>createHash('sha256').update(JSON.stringify([writes,[...files]])).digest('hex');
  return {run,writes,hash,list:()=>service.list(user,{})};
}
async function reject(action,opts,input) {
  const {run,hash}=setup(opts);
  const before=hash();
  const result=await run(action,input);
  assert.equal(result.success,false,action);
  assert.equal(result.data,null);
  assert.ok(result.message);
  assert.equal(hash(),before);
}
for (const action of ['print','print-order','support','support-upload','support-download']) test(action+' requires menu, permission and client scope',async()=>{
  const permission=action.startsWith('support-')?'support':action;
  for (const opts of [{noMenu:true},{deny:permission},{scope:true},{state:9999,deny:'view-anule'}]) {
    await reject(action,opts,action==='support-upload'?pdf:old.nombre);
  }
});
test('support read, upload and download share one support permission',async()=>{
  const {run}=setup({grants:['support']});
  assert.equal((await run('support')).data.upload,true);
  assert.equal((await run('support-upload',pdf)).success,true);
  assert.equal((await run('support-download',old.nombre)).success,true);
});
test('legacy granular support grants do not authorize operations without support',async()=>{
  for(const action of ['support-upload','support-download']) {
    await reject(action,{grants:[action]},action==='support-upload'?pdf:old.nombre);
  }
});
for (const order of [false,true]) test('locked legacy print projection and transitions: order='+order,async()=>{
  const action=order?'print-order':'print';
  for (const state of [1,5,4,38,9999,47,7]) {
    const {run,writes}=setup({state});
    const result=await run(action);
    assert.equal(result.success,true,result.message);
    const data=result.data;
    assert.equal(data.duplicate,order);
    assert.equal(data.total,order?f.totals.order:f.totals.budget);
    assert.equal(data.details[0].elemento,'Libro');
    assert.equal(data.header.producto,'Producto');
    assert.equal(data.billing.razonSocial,'Empresa');
    assert.equal(data.note,order?'Orden especial\nHistorial especial':'Nota');
    assert.equal(data.invoice,order?null:82);
    assert.equal(data.amounts.spa,order?undefined:900);
    assert.equal(data.amounts.spaTax,order?undefined:171);
    assert.deepEqual(writes,[['impresos',[17,0,state===1?5:state,42]],...(order?[['ordenes',[3,71,42,'impresos']]]:[])]);
  }
  await reject(action,{fail:'impresos'});
  if (order) {
    await reject(action,{missing:true});
    await reject(action,{fail:'ordenes'});
  } else assert.equal((await setup({missing:true,state:9999}).run(action)).success,true);
});
test('list projects document actions, not child permissions',async()=>{
  assert.deepEqual((await setup().list()).data.rows[0].actions,['print','print-order','support']);
  assert.deepEqual((await setup({state:9999}).list()).data.rows[0].actions,['view-anule','print','print-order']);
  assert.deepEqual((await setup({scope:true}).list()).data.rows[0].actions,[]);
});
test('support lists metadata, uploads one file and downloads new and historical bytes',async()=>{
  const {run,writes}=setup();
  const list=await run('support');
  assert.deepEqual(list.data.attachments[0],old);
  assert.equal(list.data.upload,true);
  assert.equal(list.data.download,true);
  assert.equal((await run('support-download',old.nombre)).data.toString(),'legacy');
  assert.deepEqual(writes,[]);
  assert.equal((await run('support-upload',pdf)).success,true);
  assert.deepEqual(writes,[['sys_adjunto_ppto',['new.pdf',42,9]]]);
  assert.deepEqual((await run('support-download','new.pdf')).data,pdf.buffer);
});
test('unsafe or unowned attachment, void upload and failed persistence leave data unchanged',async()=>{
  for (const name of ['../old.txt','other.txt','link.pdf','..','a\\old.txt']) await reject('support-download',{},name);
  for (const opts of [{state:9999},{deny:'support'},{commitFail:true},{fail:'sys_adjunto_ppto'}]) await reject('support-upload',opts,pdf);
  for (const originalname of ['../new.pdf','x\\new.pdf','partial.pdf','new.exe','new.png','link.pdf']) {
    await reject('support-upload',{}, {...pdf,originalname});
  }
  for (const buffer of [Buffer.alloc(0),Buffer.from('fake'),Buffer.alloc(10485761)]) await reject('support-upload',{}, {...pdf,buffer});
  await reject('support-upload',{}, {...pdf,mimetype:'image/jpeg'});
  await reject('support-upload',{},[pdf,pdf]);
  await reject('support-download',{deny:'support'},'old.txt');
});
