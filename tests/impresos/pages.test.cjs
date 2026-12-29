const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const fixture = require('../legacy/impresos/fixtures.json');

// Exercise the pages' JSX and callbacks without a browser, network or real timers.
let hooks;
let api;
const routes = [];
let navigation;
let routeState = {};
require.extensions['.tsx'] = require.extensions['.ts'] = (module, file) => {
  const load = module.require.bind(module);
  module.require = name => {
    if (name === 'react') return { useState: v => hooks.state(v), useEffect: (...args) => hooks.effect(...args), useRef: v => hooks.ref(v) };
    if (name === 'react-router-dom') return {
      useNavigate: () => (...args) => { routes.push(args[0]); navigation=args; },
      useLocation: () => routeState, useParams: () => routeState.params ?? {}, useSearchParams: () => [new URLSearchParams(routeState.search ?? '')],
    };
    if (name.endsWith('/api')) return { get api() { return api; } };
    if (name.includes('/components/') || name.endsWith('/icons')) {
      return { __esModule: true, default: name.split('/').pop(), Icon: 'Icon', TableSkeleton: 'TableSkeleton' };
    }
    return load(name);
  };
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, jsx: ts.JsxEmit.ReactJSX };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions, fileName: file }).outputText, file);
};

function mount(page, service, props = {}) {
  api = service;
  const Page = require('../../apps/web/src/pages/' + page).default;
  const slots = [];
  let cursor;
  let nodes;
  const timers = new Map();
  hooks = {
    state(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
    },
    ref(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    effect(callback, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (previous && deps.every((v, i) => v === previous.deps[i])) return;
      previous?.cleanup?.();
      slots[index] = { deps, cleanup: callback() };
    },
  };
  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node?.props) return;
    nodes.push(node);
    visit(typeof node.type === 'function' ? node.type(node.props) : node.props.children);
  }
  return {
    async render() {
      cursor = 0;
      nodes = [];
      const { setTimeout, clearTimeout } = global;
      try {
        global.setTimeout = (fn, delay) => timers.set(delay, fn) && delay;
        global.clearTimeout = delay => timers.delete(delay);
        visit(Page(props));
      } finally {
        Object.assign(global, { setTimeout, clearTimeout });
      }
      await new Promise(resolve => setImmediate(resolve));
    },
    timers,
    find: predicate => nodes.find(predicate)?.props,
    all: type => nodes.filter(n => n.type === type).map(n => n.props),
    button: label => nodes.find(n => n.type === 'button' && [n.props.children].flat().includes(label))?.props,
  };
}

function listing(actions = ['edit'],linked=false) {
  const requests = [];
  const page = mount('ImpresosBudgets', {
    async getImpresosBudgets(query) {
      requests.push(query);
      return { success: true, data: {
        rows: [{ ...fixture.listing, actions, linked }], total: 21, pageSize: 10, page: Number(query.page),
        moduleActions: [], statuses: [{ id: 7, label: 'Histórico' }],
      } };
    },
  });
  return { page, requests };
}

function findElement(node,type) {
  if(Array.isArray(node)) return node.map(item=>findElement(item,type)).find(Boolean);
  if(!node?.props) return undefined;
  if(node.type===type) return node.props;
  return findElement(node.props.children,type);
}

for (const [action,label] of Object.entries({'add-order':'Agregar orden',anule:'Anular',duplicate:'Duplicar',replace:'Reemplazar','view-anule':'Ver anulación'})) {
  test('operation menu and feedback: '+action,async()=>{
    const {page}=listing([action],true);
    const sent=[];
    api.impresosOperation=async (...args)=>{
      sent.push(args);
      return {success:true,message:'OK',data:{id:42,note:'Nota'}};
    };
    await page.render();
    await page.render();
    page.find(n=>n.props.title==='Acciones').onClick({currentTarget:{getBoundingClientRect:()=>({right:320,bottom:100})}});
    await page.render();
    assert.ok(!page.button('Editar'));
    page.button(label).onClick();
    await page.render();
    const dialog=()=>page.all('ConfirmDialog')[0];
    if (action==='view-anule') {
      await page.render();
      assert.ok(JSON.stringify(dialog().description).includes('Nota'));
    }
    else {
      if (action==='add-order') {
        const orderInput=findElement(dialog().description,'input');
        assert.ok(orderInput,'existing order is prefilled');
        assert.equal(orderInput.style.height,44);
        assert.equal(orderInput.style.borderRadius,10);
        assert.equal(orderInput.style.boxSizing,'border-box');
        orderInput.onChange({target:{value:''}});
        await page.render();
      }
      if (action==='anule') {
        await dialog().onConfirm();
        await page.render();
        assert.equal(sent.length,0);
        dialog().description.props.children.flat().find(n=>n?.type==='textarea').props.onChange({target:{value:'Error'}});
        await page.render();
      }
      await dialog().onConfirm();
      await page.render();
      assert.match(page.all('ToastMessage')[0].message,/OK/);
    }
    assert.deepEqual(sent,[[42,action,action==='anule'?{reason:'Error'}:action==='add-order'?{order:''}:{}]]);
  });
}

test('OC association requires the Impresos detail form before assigning an OC row',async()=>{
  const assignments = [];
  const page = mount('impresos/Details',{
    async impresosDetails(id,action,body) {
      if (action==='detail-list') return {success:true,data:{
         actions:['edit','add-order'],rows:[],elements:[{id:2,label:'Libro'}],concepts:[{id:3,label:'Impresión'}],units:[{id:1,label:'Unidad'}],
      }};
      if (action==='cost-search') {
        assert.deepEqual(body,{ordcos_id:'30375'});
        return {success:true,data:{items:[{id_detalle:61,detalle:'Print',available:120,total:220}]}};
      }
      assignments.push({action,body});
      return {success:true,message:'Costo asignado.',data:{value:120}};
    },
  },{request:{fromOrder:true}});
  const editor = () => page.find(node=>node.props.role==='dialog');
  const field = title => {
    const fieldLabel=page.find(node=>node.type==='label' && (Array.isArray(node.props.children)?node.props.children[0]:node.props.children)===title);
    return [...page.all('input'),...page.all('textarea')].find(control=>control.id===fieldLabel.htmlFor);
  };
  await page.render();
  await page.render();
  assert.ok(editor(),'the OC lookup and detail form open in a modal');
  assert.equal(page.find(node=>node.type==='label' && node.children?.[0]==='Pieza'),undefined,'the form waits until an OC detail is selected');
  field('Número de OC').onChange({target:{value:'30375'}});
  await page.render();
  await page.button('Consultar').onClick();
  await page.render();
  assert.ok(editor(),'the OC form remains inside the modal after lookup');
  assert.equal(page.find(node=>node.type==='label' && node.children?.[0]==='Pieza'),undefined,'search results appear before the detail form');
  page.button('Seleccionar detalle').onClick();
  await page.render();
  assert.ok(page.all('textarea').length>=4,'the Impresos detail fields are shown before assignment');
  for (const title of ['Pieza','Concepto','Cantidad','Tintas','Material y Gramaje','Tamaño','Páginas','Acabados','Unidad','Valor'])
    assert.ok(page.find(node=>node.type==='label' && (Array.isArray(node.props.children)?node.props.children[0]:node.props.children)===title),`${title} is shown in OC association`);
  for (const title of ['Pieza','Concepto','Cantidad','Tintas','Unidad','Valor']) {
    const fieldLabel=page.find(node=>node.type==='label' && (Array.isArray(node.props.children)?node.props.children[0]:node.props.children)===title);
    const mark=(Array.isArray(fieldLabel.children)?fieldLabel.children:[]).find(child=>child?.props?.children==='*');
    assert.equal(mark?.props?.style?.color,'#dc2626',`${title} has a red required marker`);
    const controlNode=[...page.all('select'),...page.all('input')].find(control=>control.id===fieldLabel.htmlFor);
    assert.equal(controlNode.required,true,`${title} is marked required for assistive/browser semantics`);
  }
  page.button('Agregar detalle').onClick();
  await page.render();
  assert.ok(editor(),'validation keeps the assignment modal open');
  assert.equal(page.all('ConfirmDialog').length,0,'required fields are validated before assignment');
  assert.deepEqual(assignments,[],'invalid details must not reach the assignment API');
  for (const [key,value] of [['elemento_id','2'],['concp_id','3'],['unidad','1'],['dimp_cantidad','1'],['dimp_tintas','4'],['dimp_valor','0']]) {
    const control=page.find(node=>node.props.id===`impresos-detail-${key}`);
    control.onChange({target:{value}});
    await page.render();
  }
  page.button('Agregar detalle').onClick();
  await page.render();
  await new Promise(resolve=>setImmediate(resolve));
  await page.render();
  assert.deepEqual(assignments,[{action:'cost-assign',body:{elemento_id:'2',concp_id:'3',unidad:'1',dimp_cantidad:'1',dimp_tintas:'4',dimp_valor:'0',ordcos_id:'30375',detalle_orden:61,dimp_observacion:'Print',valor_asignado_oc:120}}]);
  assert.ok(!editor(),'successful association closes the OC modal');
  assert.equal(page.all('ConfirmDialog').length,0);
  assert.ok(page.find(node=>node.props.children==='Costo asignado.'));
});

test('Impresos printable uses the shared budget header and layout with Impresos-specific detail columns',async()=>{
  routeState={params:{id:'42'},search:''};
  const page=mount('ImpresosBudgetPrint',{
    async getImpresosDocument(id,action) {
      assert.equal(id,'42'); assert.equal(action,'print');
      return {success:true,data:{id:42,order:false,orderId:71,duplicate:false,total:11781,
        header:{fecha:'2026-12-28',cliente:'Cliente',documento:'900123',proveedor:'Proveedor',nit_proveedor:'800456',producto:'Producto',campana:'Campaña',cotizacion:'C-1',orden:'OC Cliente',servicio:'Impresión',usuario:'Usuario'},
        billing:{razonSocial:'Empresa',nit:'123',direccion:'Calle 1',ciudad:'Bogotá',telefono:'555',dv:'4'},
        details:[{dimp_id:8,elemento:'Pieza',concepto:'Concepto',dimp_material:'Papel',dimp_tamano:'A4',dimp_pagina:'4',dimp_area_impresion:'10x20',dimp_area_visual:'8x18',dimp_distribucion:'Local',dimp_tintas:'4',dimp_acabados:'Mate',dimp_cantidad:2,dimp_valor:5000,dimp_total:10000,dimp_observacion:'Observación de detalle'}],
        amounts:{value:10000,discount:0,net:10000,tax:1781},note:'Observación de orden'} };
    },
  });
  await page.render(); await page.render();
  assert.ok(page.all('img').some(image=>image.alt==='Sonoffice'),'the common company header includes the logo');
  const printTitle=page.all('div').find(heading=>String(heading.children).includes('PRESUPUESTO DE IMPRESO No. 42'));
  assert.ok(printTitle,'the budget number comes from the API document id');
  assert.equal(printTitle.style.fontSize,18,'the long Impresos title uses a smaller size');
  assert.ok(page.all('div').some(node=>node.children==='NIT 123-4 · Calle 1 · Bogotá · 555'));
  assert.ok(page.all('div').some(node=>node.style?.WebkitLineClamp===2 && node.style?.WebkitBoxOrient==='vertical'),'long header values wrap up to two lines and then truncate with an ellipsis');
  for (const title of ['Pieza','Concepto','Cantidad','Valor unitario','Total'])
    assert.ok(page.all('th').some(cell=>cell.children===title),`${title} remains an Impresos-specific detail column`);
  const detailLabels=JSON.stringify(page.all('div').map(node=>node.children));
  for (const title of ['Material y gramaje','Tamaño','Páginas','Área impresión','Área visual','Distribución','Tintas','Acabados'])
    assert.ok(detailLabels.includes(title),`${title} remains visible in the Impresos-specific detail fields`);
  assert.ok(JSON.stringify(page.all('td').map(cell=>cell.children)).includes('Observación de detalle'));
  routeState={};
});

test('detail table shows feedback and never exposes a historical reversal',async()=>{
  const page = mount('impresos/Details', {async impresosDetails(){return {success:true,data:{
     actions:['edit','add-order'],rows:[{...fixture.detail,dimp_id:70,ordcos_id:500,historical:true}],
     elements:[],concepts:[],units:[],
   }}}},{request:{fromOrder:false}});
  await page.render();
  await page.render();
  assert.equal(page.button('Agregar detalle'),undefined);
  assert.equal(page.button('Revertir'),undefined);
  assert.ok(page.all('span').some(label=>label.children==='Solo consulta'));
  await page.render();
  assert.equal(page.all('select').length,3);
  assert.equal(page.all('button').filter(button=>typeof button['aria-expanded']==='boolean').length,0);
  assert.ok(page.find(n=>n.props.role==='dialog'));
  assert.ok(page.all('textarea').every(textarea=>textarea.rows===2));
  assert.ok(page.all('div').some(wrapper=>wrapper.style?.gridColumn==='1 / -1'));
  page.button('Guardar detalle').onClick();
  await page.render();
  assert.ok(page.find(n=>n.props.children==='Completa los campos obligatorios.'));
});

test('detail table matches migrated budget table spacing and compact accessible actions',async()=>{
  const page=mount('impresos/Details',{async impresosDetails(){return {success:true,data:{
    actions:['edit'],rows:[{...fixture.detail,dimp_id:70,ordcos_id:0,historical:false}],elements:[],concepts:[],units:[],
  }}}},{request:null});
  await page.render(); await page.render();
  assert.equal(page.all('table')[0].style.minWidth,620);
  assert.equal(page.all('th')[0].style.padding,'0 10px 8px 0');
  const edit=page.find(node=>node.props['aria-label']==='Editar detalle');
  assert.ok(edit);
  assert.equal(edit.style.width,36);
  assert.equal(edit.style.height,36);
});

test('search waits 350 ms and resets pagination', async () => {
  const { page, requests } = listing();
  await page.render();
  await page.render();
  page.button('Siguiente').onClick();
  await page.render();
  page.all('input').find(input => input.placeholder?.includes('Buscar'))?.onChange({ target: { value: ' Ana ' } });
  await page.render();
  assert.equal(requests.length, 2);
  assert.ok(page.timers.has(350));
  page.timers.get(350)();
  await page.render();
  assert.deepEqual(requests.at(-1), { search: 'Ana', status: '', page: '1' });
});

test('status chips use server values and reset the page both ways', async () => {
  const { page, requests } = listing();
  await page.render();
  await page.render();
  for (const [label, status] of [['Histórico', '7'], ['Todos', '']]) {
    page.button('Siguiente').onClick();
    await page.render();
    await page.render();
    assert.ok(page.button(label));
    page.button(label).onClick();
    await page.render();
    await page.render();
    assert.deepEqual(requests.at(-1), { search: '', status, page: '1' });
  }
});

test('rows only expose authorized edits through the actions menu', async () => {
  for (const actions of [[], ['edit']]) {
    const { page } = listing(actions);
    await page.render();
    await page.render();
    assert.equal(page.button('Editar'), undefined);
    const menu = page.find(n => n.props.title === 'Acciones');
    assert.equal(!!menu, !!actions.length);
    if (menu) {
      menu.onClick({ currentTarget: { getBoundingClientRect: () => ({ right: 320, bottom: 100 }) } });
      await page.render();
      assert.equal(page.button('Editar').style.fontWeight,400);
      assert.equal(page.button('Editar').style.padding,'9px 11px');
      page.button('Editar').onClick();
      assert.equal(routes.at(-1), '/medios/presupuestos/impreso/42/editar');
    }
  }
});

test('print actions open the printable in a new tab and request automatic printing',async()=>{
  const opened=[];
  const previousWindow=global.window;
  global.window={open:(...args)=>opened.push(args)};
  try {
    const {page}=listing(['print','print-order']);
    await page.render(); await page.render();
    page.find(node=>node.props.title==='Acciones').onClick({currentTarget:{getBoundingClientRect:()=>({right:320,bottom:100})}});
    await page.render();
    page.button('Imprimir').onClick();
    await page.render();
    page.find(node=>node.props.title==='Acciones').onClick({currentTarget:{getBoundingClientRect:()=>({right:320,bottom:100})}});
    await page.render();
    page.button('Imprimir orden').onClick();
    assert.deepEqual(opened,[
      ['/medios/presupuestos/impreso/42/imprimir?autoprint=1','_blank','noopener,noreferrer'],
      ['/medios/presupuestos/impreso/42/imprimir?orden=1&autoprint=1','_blank','noopener,noreferrer'],
    ]);
  } finally { global.window=previousWindow; }
});

test('Impresos print route is outside the application shell',()=>{
  const routes=fs.readFileSync(require.resolve('../../apps/web/src/routes/AppRoutes.tsx'),'utf8');
  const printRoute=routes.indexOf('path="/medios/presupuestos/impreso/:id/imprimir"');
  const shellRoute=routes.indexOf('<AppShell />');
  assert.ok(printRoute>=0 && printRoute<shellRoute,'the printable route must render without application navigation or menus');
});

test('Impresos support page matches the migrated two-card support layout',async()=>{
  routeState={params:{id:'42'}};
  const uploaded=[];
  const page=mount('ImpresosBudgetSupport',{
    async getImpresosDocument(id,action) { assert.equal(id,'42'); assert.equal(action,'support'); return {success:true,data:{upload:true,download:true,attachments:[{nombre:'brief.pdf',fecha:'2026-12-28'}]}}; },
    async uploadImpresosSupport(id,file) { uploaded.push({id,file}); return {success:true,message:'Soporte cargado correctamente.'}; },
    async downloadImpresosSupport() { throw Error('not expected'); },
  });
  await page.render(); await page.render();
  const layout=page.find(node=>node.props.className==='impresos-budget-support-grid');
  assert.equal(layout?.style?.gridTemplateColumns,'minmax(280px, .85fr) minmax(360px, 1.15fr)');
  assert.equal(page.all('section').length,2);
  assert.ok(page.all('th').some(cell=>cell.children==='Archivo'));
  assert.ok(page.all('td').some(cell=>cell.children==='brief.pdf'));
  const fileInput=page.all('input').find(node=>node.type==='file');
  fileInput.onChange({target:{files:[{name:'new-support.pdf',size:1024}]}});
  await page.render();
  assert.ok(page.all('strong').some(node=>node.children==='new-support.pdf'));
  page.all('button').find(node=>JSON.stringify(node.children).includes('Cargar')).onClick();
  await page.render(); await page.render();
  assert.equal(uploaded.length,1);
  assert.ok(page.all('AlertMessage').some(node=>node.children==='Soporte cargado correctamente.'));
  routeState={};
});

test('budget number links directly to its edit form',async()=>{
  const {page}=listing();
  await page.render(); await page.render();
  page.all('button').find(button=>button.style.textDecoration==='underline').onClick();
  assert.equal(routes.at(-1),'/medios/presupuestos/impreso/42/editar');
});

test('loading and table match the budget layout without draft filters', async () => {
  const { page } = listing();
  await page.render();
  assert.equal(page.all('TableSkeleton').length, 1);
  await page.render();
  assert.equal(page.all('input').length, 1);
  assert.equal(page.all('select').length, 0);
  assert.ok(page.all('td').some(cell => cell.style.textAlign === 'right' && cell.style.fontVariantNumeric === 'tabular-nums'));
  assert.ok(page.find(n => n.type.name === 'Badge' && n.props.value === 'Activo'));
});

test('header shows searchable catalogs and side values with only SPA tax protected', async () => {
  const page = mount('ImpresosBudgetForm', {
    async getImpresosForm() {
      return { success: true, data: { clients: [], providers: [], services: [], defaults: { ivaSpa: 16, iva: 5, spa: 4 } } };
    },
  });
  await page.render();
  await page.render();
  assert.ok(page.button('Guardar cabecera'));
  assert.ok(page.button('Cancelar'));
  assert.equal(page.all('aside').length, 1);
  assert.equal(page.all('select').length,0);
  assert.equal(page.all('button').filter(button=>typeof button['aria-expanded']==='boolean').length,6);
  assert.ok(page.all('h2').some(heading=>heading.children==='Observaciones'));
  const rates = page.all('input').filter(input => input.type === 'number');
  assert.equal(rates.length, 4);
  assert.deepEqual(rates.filter(input => input.readOnly).map(input => input.value), [16]);
});

test('creating an Impresos budget opens its edit page with success feedback',async()=>{
  routeState={};
  const page=mount('ImpresosBudgetForm',{
    async getImpresosForm(){return {success:true,data:{header:{pvcl_id_clie:7,pvcl_id_prov:3,camp_id:5,pdcl_id:6,tpsv_id:2,contrato:8},clients:[{id:7,label:'Alpha'}],providers:[{id:3,label:'Print Co'}],services:[{id:2,label:'Media'}],defaults:{iva:19,spa:10,ivaSpa:16}}};},
    async getImpresosOptions(){return {success:true,data:{campaigns:[{id:5,label:'Campaign'}],products:[{id:6,label:'Product'}],contracts:[{id:8,label:'Contract'}]}};},
    async saveImpresosBudget(){return {success:true,message:'Presupuesto creado.',data:{id:42}};},
  });
  await page.render(); await page.render(); await page.render();
  await page.render();
  page.find(node=>node.type==='form').onSubmit({preventDefault(){}}); await page.render(); await page.render();
  assert.equal(routes.at(-1),'/medios/presupuestos/impreso/42/editar');
  assert.equal(navigation[1].state.createdImpresosMessage,'Presupuesto creado.');
  routeState={params:{id:'42'},pathname:'/medios/presupuestos/impreso/42/editar',state:navigation[1].state};
  const edit=mount('ImpresosBudgetForm',{
    async getImpresosForm(){return {success:true,data:{editable:true,header:{},clients:[],providers:[],services:[],defaults:{iva:19,spa:10,ivaSpa:16}}};},
  });
  await edit.render(); await edit.render();
  assert.ok(edit.all('AlertMessage').some(message=>message.children==='Presupuesto creado.'));
});

test('edit header exposes detail and cost-order actions in its top toolbar',async()=>{
  routeState={params:{id:'42'}};
  const page=mount('ImpresosBudgetForm',{
    async getImpresosForm(){return {success:true,data:{editable:true,header:{pvcl_id_clie:7,pvcl_id_prov:3,camp_id:5,pdcl_id:6,tpsv_id:2,contrato:8},clients:[{id:7,label:'Alpha'}],providers:[{id:3,label:'Print Co'}],services:[{id:2,label:'Media'}],defaults:{iva:19,spa:10,ivaSpa:16}}};},
    async getImpresosOptions(){return {success:true,data:{campaigns:[{id:5,label:'Campaign'}],products:[{id:6,label:'Product'}],contracts:[{id:8,label:'Contract'}]}};},
    async impresosDetails(){return {success:true,data:{actions:['edit','add-order'],rows:[],elements:[],concepts:[],units:[]}};},
  });
  await page.render(); await page.render(); await page.render();
  assert.ok(page.button('Agregar detalle'));
  assert.ok(page.button('Agregar desde orden de costo'));
  const headings=page.all('h2').map(heading=>heading.children);
  assert.ok(headings.indexOf('Detalles')<headings.indexOf('Observaciones'));
  const originalDocument=global.document;
  page.button('Agregar desde orden de costo').onClick();
  await page.render(); await page.render();
  global.document=originalDocument;
  assert.ok(page.find(node=>node.props.role==='dialog'));
  assert.ok(page.all('input').some(input=>input.id==='impresos-detail-order'));
  assert.ok(page.all('h2').some(heading=>heading.children==='Orden de costo'));
  const orderInput=page.all('input').find(input=>input.id==='impresos-detail-order');
  assert.ok(orderInput);
  const orderPanel=page.find(node=>node.props.id==='impresos-cost-order-lookup');
  assert.equal(orderPanel.style.padding,'22px 24px');
  const searchRow=page.all('div').find(node=>node.style?.display==='flex' && node.style?.gap===10 && node.style?.alignItems==='end');
  assert.ok(searchRow);
  assert.equal(searchRow.style.marginTop,undefined);
  assert.deepEqual(searchRow.children.filter(child=>child?.type==='button').map(child=>child.props.children),['Consultar','Cancelar']);
  assert.equal(page.button('Consultar').style.height,40);
  page.all('button').filter(button=>button.children==='Cancelar').at(-1).onClick(); await page.render();
  page.button('Agregar detalle').onClick(); await page.render(); await page.render();
  assert.ok(page.all('h2').some(heading=>heading.children==='Nuevo detalle'));
});

test('inactive budget opens as read-only with its details visible and actions hidden',async()=>{
  routeState={params:{id:'42'},pathname:'/medios/presupuestos/impreso/42/editar'};
  const page=mount('ImpresosBudgetForm',{
    async getImpresosForm(){return {success:true,data:{editable:false,header:{imp_id:42,est_id:5,pvcl_id_clie:7,pvcl_id_prov:3,camp_id:5,pdcl_id:6,tpsv_id:2,contrato:8,imp_numorden:'OC-9'},clients:[{id:7,label:'Alpha'}],providers:[{id:3,label:'Print Co'}],services:[{id:2,label:'Media'}],defaults:{iva:19,spa:10,ivaSpa:16}}};},
    async getImpresosOptions(){return {success:true,data:{campaigns:[{id:5,label:'Campaign'}],products:[{id:6,label:'Product'}],contracts:[{id:8,label:'Contract'}]}};},
    async impresosDetails(id,action){return {success:true,data:{actions:[],rows:[{...fixture.detail,dimp_id:70,elemento:'Libro'}],elements:[],concepts:[],units:[]}};},
  });
  await page.render(); await page.render(); await page.render();
  assert.equal(page.button('Guardar cabecera'),undefined);
  assert.equal(page.button('Agregar detalle'),undefined);
  assert.equal(page.button('Agregar desde orden de costo'),undefined);
  assert.ok(page.all('h1').some(heading=>heading.children==='Ver presupuesto de impresos #42'));
  assert.ok(page.all('div').some(node=>node.role==='status'&&String(node.children).includes('solo lectura')));
  assert.ok(page.all('fieldset').every(fieldset=>fieldset.disabled));
  assert.ok(page.all('td').some(cell=>cell.children==='Libro'));
  assert.ok(page.all('input').some(input=>input.value==='OC-9'&&input.disabled));
});

test('client selector uses the migrated searchable dropdown and loads dependent catalogs',async()=>{
  routeState={};
  const calls=[];
  const page=mount('ImpresosBudgetForm',{
    async getImpresosForm(){return {success:true,data:{
      clients:[{id:7,label:'Alpha'},{id:8,label:'Beta'}],providers:[{id:3,label:'Print Co'}],services:[],
      defaults:{iva:19,spa:10,ivaSpa:16},
    }};},
    async getImpresosOptions(client,editing){calls.push([client,editing]);return {success:true,data:{campaigns:[],products:[],contracts:[]}};},
  });
  await page.render(); await page.render();
  const clientSelector=page.all('button').find(button=>button['aria-expanded']===false);
  assert.ok(clientSelector);
  clientSelector.onClick(); await page.render();
  const search=page.all('input').find(input=>input.id==='impresos-cliente-search');
  assert.ok(search);
  search.onChange({target:{value:'Beta'}}); await page.render();
  page.button('Beta').onClick(); await page.render(); await page.render();
  assert.deepEqual(calls,[['8',false]]);
});
