const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const f = require('../legacy/impresos/fixtures.json');
require.extensions['.ts'] = (module, file) => {
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, experimentalDecorators: true, esModuleInterop: true };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};

const user = { userId: 17, roleId: 33 };
const body = { ...f.header, camp_id: 3, pdcl_id: 4, tpsv_id: 5, contrato: 0, ord_observacion: 'Orden', imp_total: 999, usr_id: 101 };
const current = { ...body, imp_id: 42, est_id: 1, num_impresiones: -1, ord_id: 71, imp_valor: f.listing.valor };
const taxes = { iva: 19, spa: 10, ivaSpa: 19, specialSpa: f.special.rate };

test('client change clears dependent selections, uses configurable SPA and previews legacy totals', () => {
  const {changeClient,preview} = require('../../apps/web/src/pages/impresos/header');
  const defaults = {...taxes,specialSpaClientId:f.special.client};
  const next = changeClient(current,String(f.special.client),defaults);
  assert.equal(next.imp_spa,f.special.rate);
  assert.deepEqual([next.camp_id,next.pdcl_id,next.contrato],['','','']);
  assert.equal(preview(next).total,f.special.budget);
  assert.equal(preview(changeClient(next,'12',defaults)).total,f.totals.budget);
  assert.equal(changeClient(current,'15',{...defaults,specialSpaClientId:15,specialSpa:3}).imp_spa,3);
});

function setup({ actions = ['create','edit'], menu = true, row = current, linked = false, sequence = [42], error, valid = true } = {}) {
  const { ImpresosController } = require('../../apps/api/src/budgets/impresos/impresos.controller');
  const { ImpresosService } = require('../../apps/api/src/budgets/impresos/impresos.service');
  const { ImpresosRepository } = require('../../apps/api/src/budgets/impresos/impresos.repository');
  const calls = [], writes = [];
  async function execute(query, values = []) {
    const sql = query.replace(/\s+/g,' ').trim();
    assert.equal((sql.match(/\?/g) || []).length, values.length);
    calls.push({ sql, values });
    if (error && sql.includes(error)) throw Error('fixture');
    if (/^(INSERT|UPDATE)/.test(sql)) return { affectedRows: 1 };
    if (sql.includes('FROM sys_parameter_scoped')) return [{name:'only_roles', value:'23'}, {name:'exclude_roles',value:'6'}, {name:'team_client',value:String(f.special.client)}];
    if (sql.includes('FROM sys_consecutivos')) return sequence.map(consecutivo => ({consecutivo}));
    if (sql.includes('FROM sys_oc_ppto')) return linked ? [f.link] : [];
    if (sql.includes('FROM det_impresos')) return [{value:f.detail.dimp_total}];
    if (sql.includes('FROM ordenes')) return [{ord_id:71}];
    if (sql.includes('COUNT(*)')) return [{total: 21}];
    if (sql.includes('FROM impresos')) return row ? [row] : [];
    return valid ? [{id:8,label:'Opción'}] : [];
  }
  const db = { execute, async transaction(run) {
    const pending = [];
    const result = await run({execute:async (...args) => {
      const data = await execute(...args);
      if (data.affectedRows) pending.push(calls.at(-1));
      return [data];
    }});
    writes.push(...pending);
    return result;
  }};
  const permissions = {
    hasMenuAccess: async (role, codes) => menu && codes.includes('media.budgets.impreso.list'),
    getRoleModuleActions: async (role, code) => new Set(code === 'impresos-budgets' ? actions : []),
  };
  const financial = { requiredForScope:async scope => scope === 'impresos' ? taxes : null,
    rulesForScope:async () => ({specialSpaClientId:f.special.client}) };
  const api = new ImpresosController(new ImpresosService(new ImpresosRepository(db), permissions, financial));
  return { api, calls, writes };
}

test('team restrictions preserve the global list but limit editing to accessible clients', async () => {
  for (const [roleId, client, allowed] of [[23, 12, false], [23, f.special.client, true],
    [6, f.special.client, false], [6, 12, true]]) {
    const {api, writes, calls} = setup({row: {...current, pvcl_id_clie: client}});
    const globalList = (await api.list(user, {})).data;
    assert.match(calls.find(call => call.sql.includes('LIMIT 10')).sql, /im.pvcl_id_clie,/);
    const actor = {...user, roleId};
    const result = await api.list(actor, {});
    assert.equal(result.data.rows.length, 1);
    assert.deepEqual(result.data, {...globalList, rows: [{...globalList.rows[0], actions: allowed ? ['edit'] : []}]});
    assert.equal('pvcl_id_clie' in result.data.rows[0], false);
    const form = await api.get(actor, '42');
    assert.equal(form.success, allowed);
    if (!allowed) {
      assert.equal(form.message, 'Cliente no disponible.');
      const otherClient = client === 12 ? f.special.client : 12;
      assert.equal((await api.create(actor, {...body, pvcl_id_clie: client})).message, 'Cliente no disponible.');
      assert.equal((await api.update(actor, '42', {...body, pvcl_id_clie: otherClient})).message, 'Cliente no disponible.');
    }
    assert.deepEqual(writes, []);
  }
});

test('decimal historical SPA tax survives editing', async () => {
  const {api, writes} = setup({row: {...current, imp_ivaspa: '12.50'}});
  const result = await api.update(user, '42', {...body, imp_ivaspa: 12.5});
  assert.equal(result.success, true);
  assert.equal(writes[0].values[13], 12.5);
});

test('GetListTable filters, search, count, paging and edit gate', async () => {
  const {api,calls} = setup({row:{...f.listing,...current}});
  const r = await api.list(user,{id:'42', provider:'34', start:f.listing.fecha, end:'2026-01-31', search:'Ana', page:'2'});
  assert.equal(r.data.total,21);
  assert.equal(r.data.rows[0].total,f.totals.budget);
  assert.deepEqual(r.data.rows[0].actions,['edit']);
  const queries = calls.filter(c=>c.sql.includes('FROM impresos'));
  assert.equal(queries.length,2);
  for (const {sql,values} of queries) {
    assert.match(sql,/BETWEEN .*DATE_ADD.*INTERVAL 1 DAY/);
    assert.equal(values.filter(v=>v==='%Ana%').length,8);
    assert.match(sql, /im.imp_numorden LIKE/);
    assert.match(sql, /usr_apellido.*LIKE/);
    for (const v of [42,34,f.listing.fecha,'2026-01-31']) assert.ok(values.includes(v));
  }
  assert.ok(queries.some(c=>c.sql.includes('LIMIT 10 OFFSET 10')));
  for (const row of [{...current,est_id:5},{...current,num_impresiones:0}]) {
    assert.deepEqual((await setup({row}).api.list(user,{})).data.rows[0].actions,[]);
  }
});

test('status options come from budgets and filtering applies to both queries', async () => {
  const { api, calls } = setup();
  const result = await api.list(user, { status: '8', page: '2' });
  assert.deepEqual(result.data.statuses, [{ id: 8, label: 'Opción' }]);
  assert.ok(calls.some(call => /DISTINCT.*cat_estados.*JOIN impresos/.test(call.sql)));
  const filtered = calls.filter(call => call.sql.includes('FROM impresos'));
  assert.equal(filtered.length, 2);
  for (const { sql, values } of filtered) {
    assert.match(sql, /WHERE im.est_id=\?/);
    assert.deepEqual(values, [8]);
  }
});

test('create rejects a forged SPA tax without advancing the counter', async () => {
  const { api, calls, writes } = setup();
  const result = await api.create(user, { ...body, imp_ivaspa: 0 });
  assert.equal(result.errorCode, 'IMPRESOS_VALIDATION');
  assert.equal(result.message, 'El IVA sobre SPA es de solo lectura.');
  assert.deepEqual(writes, []);
  assert.ok(!calls.some(call => call.sql.includes('sys_consecutivos')));
});

test('update checks SPA tax against the locked row, not current defaults', async () => {
  const { api, calls, writes } = setup({ row: { ...current, imp_ivaspa: 16 } });
  const result = await api.update(user, '42', body);
  assert.equal(result.message, 'El IVA sobre SPA es de solo lectura.');
  assert.ok(calls.some(call => /imp_ivaspa.*FOR UPDATE/.test(call.sql)));
  assert.deepEqual(writes, []);
  const saved = await api.update(user, '42', { ...body, imp_ivaspa: undefined, imp_iva: 5, imp_spa: 4, imp_desc: 3 });
  assert.equal(saved.success, true);
  assert.deepEqual(writes[0].values.slice(10, 14), [3, 5, 4, 16]);
});

test('NewP, LoadSelect and Edit load scoped rates, eligible catalogs and order', async () => {
  const {api,calls} = setup();
  const fresh = (await api.form(user)).data;
  assert.deepEqual(fresh.defaults,{...taxes,specialSpaClientId:f.special.client});
  for (const key of ['clients','providers','services']) assert.equal(fresh[key][0].id,8);
  const options = (await api.options(user,'12','create')).data;
  for (const key of ['campaigns','products','contracts']) assert.equal(options[key][0].id,8);
  assert.ok(calls.some(c=>/id_categoria/.test(c.sql) && c.values.includes(9)));
  assert.ok(calls.some(c=>/contra_parte.*CLIENTE.*old.*id_estado/.test(c.sql) && c.values.includes(12)));
  assert.equal((await api.get(user,'42')).data.header.ord_id,71);
});

test('inactive and printed budgets open in read-only view while edits remain unavailable', async () => {
  for (const row of [{...current,est_id:5},{...current,num_impresiones:0},{...current,est_id:1}]) {
    const actions=row.est_id===1?['create']:['create','edit'];
    const {api,writes}=setup({row,actions});
    const result=await api.get(user,'42');
    assert.equal(result.success,true,result.message);
    assert.equal(result.data.header.imp_id,42);
    assert.equal(result.data.editable,false);
    assert.deepEqual(writes,[]);
  }
  const denied=await setup({row:{...current,est_id:9999},actions:['edit']}).api.get(user,'42');
  assert.equal(denied.success,false,'canceled budgets still require view-anule');
  const allowed=await setup({row:{...current,est_id:9999},actions:['edit','view-anule']}).api.get(user,'42');
  assert.equal(allowed.success,true);
  assert.equal(allowed.data.editable,false);
});

test('InsertInfo locks shared counter, uses session and advances after order', async () => {
  const {api,calls,writes} = setup();
  const r = await api.create(user,{...body,pvcl_id_clie:f.special.client,imp_spa:undefined});
  assert.equal(r.data.id,43);
  assert.ok(calls.some(c=>/sys_consecutivos.*presupuesto.*FOR UPDATE/.test(c.sql)));
  assert.equal(writes.length,3);
  assert.match(writes[0].sql,/INSERT INTO impresos/);
  assert.deepEqual(writes[0].values,[43,17,17,f.special.client,34,3,4,5,0,'','','Nota',10,19,6,19]);
  assert.match(writes[1].sql,/INSERT INTO ordenes/);
  assert.deepEqual(writes[1].values,[43,17,'impresos',34,'Orden']);
  assert.match(writes[2].sql,/UPDATE sys_consecutivos.*presupuesto/);
  assert.deepEqual(writes[2].values,[43]);
});

test('UpdateInfo recalculates from persisted items, updates only matching order', async () => {
  for (const [rate,total,note] of [[10,f.totals.budget,'Orden'],[6,f.special.budget,'']]) {
    const {api,writes} = setup();
    const r = await api.update(user,'42',{...body,imp_spa:rate,ord_observacion:note,ord_id:99});
    assert.equal(r.success,true);
    assert.equal(writes.length,2);
    const order = writes.find(c=>c.sql.startsWith('UPDATE ordenes'));
    assert.deepEqual(order.values,note ? [34,note,71] : [34,71]);
    const header = writes.find(c=>c.sql.startsWith('UPDATE impresos'));
    assert.deepEqual(header.values,[17,12,34,3,4,5,0,'','','Nota',10,19,rate,19,10000,total,42]);
  }
});

test('menu and action denials leave all writes and counter untouched', async () => {
  for (const settings of [{menu:false},{actions:[]}]) {
    const {api,writes,calls} = setup(settings);
    if (!settings.menu && !settings.actions) assert.equal((await api.list(user,{})).success,false);
    if (settings.menu===false) {
      for (const result of [await api.form(user),await api.get(user,'42'),await api.options(user,'12','edit'),
        await api.create(user,body),await api.update(user,'42',body)]) assert.equal(result.errorCode,'IMPRESOS_FORBIDDEN',JSON.stringify(result));
    } else {
      assert.equal((await api.get(user,'42')).success,true,'menu access permits read-only viewing');
      assert.equal((await api.options(user,'12','edit')).success,true,'menu access permits read-only catalog labels');
      assert.equal((await api.create(user,body)).errorCode,'IMPRESOS_FORBIDDEN');
      assert.equal((await api.update(user,'42',body)).errorCode,'IMPRESOS_FORBIDDEN');
    }
    assert.deepEqual(writes,[]);
    if (settings.menu===false) assert.deepEqual(calls,[]);
  }
});

test('invalid catalogs, roles, sequence and failed order leave no committed data', async () => {
  for (const settings of [{valid:false},{sequence:[]},{error:'INSERT INTO ordenes'},{roleId:23},{missing:true}]) {
    const {api,writes} = setup(settings);
    const r = await api.create({...user,roleId:settings.roleId || user.roleId},{...body,contrato:settings.missing?'':0});
    assert.equal(r.success,false);
    assert.deepEqual(writes,[]);
  }
});

test('UpdateInfo blocks missing, printed, inactive and linked provider changes before writes', async () => {
  for (const settings of [{row:null},{row:{...current,num_impresiones:0}},{row:{...current,est_id:5}},{linked:true}]) {
    const {api,writes} = setup(settings);
    const r = await api.update(user,'42',{...body,pvcl_id_prov:35});
    assert.equal(r.success,false);
    if (settings.linked) assert.equal(r.message,'No es posible cambiar el proveedor porque el presupuesto tiene un detalle asociado a una orden de costo.');
    assert.deepEqual(writes,[]);
  }
});
