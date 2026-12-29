import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const fixture = JSON.parse(read('fixtures.json'));

// Load function bodies without executing document.ready or unrelated plugins.
function load(view, names, env) {
  const source = read(`../../../Erp/application/views/Managerbudget/Ppto/${view}.php`)
    .replaceAll('<?= base_url() ?>', '/')
    .replace(/<\?= \$(?:table|tipo) \?>/g, '9')
    .replaceAll('<?= $id ?>', '42');
  env.window = env;
  for (const name of names) {
    const signature = name === 'validateSpa' ? 'window.validateSpa = function' : `function ${name}(`;
    const start = source.indexOf(signature);
    if (start < 0) throw new Error(`Missing ${name}`);
    let end = source.indexOf('{', start) + 1;
    let depth = 1;
    while (depth && end < source.length) {
      const char = source[end++];
      if (char === '{') depth++;
      if (char === '}') depth--;
    }
    runInNewContext(source.slice(start, end), env, { filename: view });
  }
  return env;
}

function form(view) {
  const values = { ...fixture.header, dimp_valor: '2.500,00', dimp_cantidad: 4, imp_valor: '10.000,00' };
  const $ = selector => ({
    val: () => String(values[selector.slice(1)] ?? ''),
    autoNumeric(action, value) {
      assert.equal(action, 'set');
      values[selector.slice(1)] = value;
    },
  });
  return load(`Impreso/V_Form_${view}`, ['validateSpa','calcularDetalle','CalcularTotal'], { $, values });
}

for (const view of ['New','Update']) {
  test(`${view}: localized quantity, discount and taxes`, () => {
    const page = form(view);
    const { values } = page;
    page.calcularDetalle();
    assert.equal(values.dimp_total, fixture.detail.dimp_total);
    values.imp_spa = '';
    page.validateSpa();
    assert.equal(values.imp_spa, fixture.header.imp_spa);
    page.CalcularTotal();
    const expected = fixture.totals;
    assert.equal(values.imp_valordesc, expected.discount);
    assert.equal(values.imp_valoriva, expected.tax);
    assert.equal(values.imp_totalspa, expected.spa);
    assert.equal(values.imp_valorivaspa, expected.spaTax);
    assert.equal(values.imp_total, expected.budget);
    values.pvcl_id_clie = fixture.special.client;
    page.validateSpa();
    assert.equal(values.imp_spa, fixture.special.rate);
    if (view === 'New') assert.equal(values.imp_total, expected.budget);
    else assert.equal(values.imp_total, fixture.special.budget);
    page.CalcularTotal();
    assert.equal(values.imp_total, fixture.special.budget);
  });
}

test('Panel: confirm active print, open order directly after print, open support', () => {
  const events = [];
  const page = load('Interna/V_Panel', ['printPdf','verSoporte'], {
    location: { reload: () => events.push('reload') },
    open: url => events.push(url),
    swal: () => {
      events.push('confirm');
      return { then(callback) { callback(true); return { catch() {} }; } };
    },
  });
  page.printPdf(42, 0, 1);
  page.printPdf(42, 1, 5);
  page.verSoporte(42);
  assert.deepEqual(events, ['confirm', 'reload', '/Managerbudget/C_Ppto/PrintPpto/42/9/0',
    'reload', '/Managerbudget/C_Ppto/PrintPpto/42/9/1', '/Managerbudget/Support/42/9']);
});

test('OC: reject zero and excess before posting the assigned value', () => {
  const page = form('Update');
  const notices = [];
  const posts = [];
  page.$.ajax = request => {
    posts.push(request.data);
    return { fail() { return this; } };
  };
  Object.assign(page, {
    validatefield: () => true, ValidateInput() {}, FormData: URLSearchParams,
    swal: options => {
      notices.push(options.text);
      return { then(callback) { callback(true); return { catch() {} }; } };
    },
  });
  load('Impreso/V_Form_Update', ['addDetailPpto'], page);
  for (const value of ['0','10.001']) {
    page.values.asignado_oc61 = value;
    assert.equal(page.addDetailPpto(61,10000,501),false);
  }
  assert.match(notices[0], /cero/);
  assert.match(notices[1], /superar/);
  assert.equal(posts.length,0);
  page.values.asignado_oc61 = '8.000,00';
  page.values['det-61'] = 'Papel';
  page.addDetailPpto(61,10000,501);
  assert.equal(posts.length,1);
  assert.equal(posts[0].get('dimp_total'),'8000.00');
  assert.equal(posts[0].get('valor_asignado_oc'),'8000.00');
  assert.equal(posts[0].get('dimp_observacion'),'Papel');
});
