const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const fixture = require('../legacy/impresos/fixtures.json');

// Exercise the pages' JSX and callbacks without a browser, network or real timers.
let hooks;
let api;
const routes = [];
require.extensions['.tsx'] = require.extensions['.ts'] = (module, file) => {
  const load = module.require.bind(module);
  module.require = name => {
    if (name === 'react') return { useState: v => hooks.state(v), useEffect: (...args) => hooks.effect(...args) };
    if (name === 'react-router-dom') return {
      useNavigate: () => path => routes.push(path), useLocation: () => ({}), useParams: () => ({}),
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

function mount(page, service) {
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
        visit(Page());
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

function listing(actions = ['edit']) {
  const requests = [];
  const page = mount('ImpresosBudgets', {
    async getImpresosBudgets(query) {
      requests.push(query);
      return { success: true, data: {
        rows: [{ ...fixture.listing, actions }], total: 21, pageSize: 10, page: Number(query.page),
        moduleActions: [], statuses: [{ id: 7, label: 'Histórico' }],
      } };
    },
  });
  return { page, requests };
}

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
      page.button('Editar').onClick();
      assert.equal(routes.at(-1), '/medios/presupuestos/impreso/42/editar');
    }
  }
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
  assert.ok(page.find(n => n.type.name === 'SearchSelect'));
  const rates = page.all('input').filter(input => input.type === 'number');
  assert.equal(rates.length, 4);
  assert.deepEqual(rates.filter(input => input.readOnly).map(input => input.value), [16]);
});
