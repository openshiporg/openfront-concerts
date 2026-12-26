// Confirming a hold: the calendar refreshes under an open form, and the charts offered can change with it.
// The real hold form; React's state, the router, the inputs and the command are stand-ins, so nothing is confirmed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const file = path.join(__dirname, '..', 'features/platform/calendar/components/HoldActions.tsx');
const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
});
const nodes = (node) => (Array.isArray(node) ? node.flatMap(nodes) : node?.props ? [node, ...nodes(node.props.children)] : []);
const chart = (value, label) => ({ value, label });
const MAIN = chart('main', 'Main v1'), CLUB = chart('club', 'Club v1');

function form(charts) {
  const slots = [], sent = [], pages = [];
  let index = 0, refusal = '';
  const jsx = (type, props) => ({ type, props });
  const ports = {
    react: { useState(initial) { const slot = slots[index++] ??= { value: typeof initial === 'function' ? initial() : initial }; return [slot.value, (value) => { slot.value = value; }]; } },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' }, 'next/navigation': { useRouter: () => ({ push: (href) => pages.push(href) }) },
    '@/components/ui/button': { Button: 'button' }, '@/components/ui/input': { Input: 'input' }, '@/components/ui/single-select': { __esModule: true, default: 'select' },
    '../../components/ActionButton': { ActionButton: 'action' },
    '../../lib/commands': { runTyped: async (name, _type, input) => { assert.equal(name, 'confirmHold'); sent.push(input); if (refusal) throw new Error(refusal); return { eventId: 'show' }; } },
  };
  const out = {};
  Function('exports', 'require', outputText)(out, (id) => { assert.ok(id in ports, id); return ports[id]; });
  const view = () => { index = 0; return nodes(out.HoldActions({ holdId: 'hold', status: 'held', artist: 'Act', charts })); };
  const button = (label) => view().find((node) => node.type === 'button' && node.props.children === label);
  const picker = () => view().find((node) => node.type === 'select' && node.props.placeholder === 'Published chart').props;
  const title = () => view().find((node) => node.props['aria-label'] === 'Event title').props;
  button('Confirm').props.onClick();
  return {
    sent, pages, picker, title, ready: () => !button('Confirm date').props.disabled,
    refresh(next) { charts = next; }, refuse(message) { refusal = message; },
    notice: () => view().find((node) => node.props.role === 'status')?.props.children,
    error: () => view().find((node) => node.props.className === 'text-sm text-destructive')?.props.children,
    async confirm() { const { disabled, onClick } = button('Confirm date').props; if (!disabled) await onClick(); },
  };
}

test('a chart that is no longer offered is not sent; the rest of the form is kept and another chart confirms', async () => {
  const hold = form([MAIN]);
  hold.title().onChange({ target: { value: 'Winter Gala' } });
  assert.equal(hold.ready(), true);
  hold.refresh([CLUB]);
  assert.equal(hold.picker().value, '');
  assert.equal(hold.ready(), false);
  assert.match(hold.notice(), /no longer available/);
  await hold.confirm();
  assert.deepEqual(hold.sent, []);

  hold.picker().onChange('club');
  assert.equal(hold.notice(), undefined);
  await hold.confirm();
  assert.equal(hold.sent[0].seatingChartId, 'club');
  assert.equal(hold.sent[0].title, 'Winter Gala');
  assert.deepEqual(hold.pages, ['/dashboard/platform/events/show']);
});

test('nothing can be sent when the venue has no published chart left', async () => {
  const hold = form([MAIN]);
  hold.refresh([]);
  await hold.confirm();
  assert.deepEqual(hold.sent, []);
  assert.equal(hold.ready(), false);
});

test('a refresh that still offers the chosen chart keeps it, even when a newer version is listed first', async () => {
  const hold = form([MAIN, CLUB]);
  hold.picker().onChange('club');
  hold.refresh([chart('main-2', 'Main v2'), MAIN, { ...CLUB }]);
  assert.equal(hold.picker().value, 'club');
  assert.equal(hold.notice(), undefined);
  await hold.confirm();
  assert.equal(hold.sent[0].seatingChartId, 'club');
});

test('the first chart is preselected, a venue without charts shows no notice, and a refusal can be retried', async () => {
  assert.equal(form([]).notice(), undefined);
  assert.equal(form([]).ready(), false);
  const hold = form([MAIN, CLUB]);
  assert.equal(hold.picker().value, 'main');
  hold.refuse('Earlier ranked hold must be released');
  await hold.confirm();
  assert.equal(hold.error(), 'Earlier ranked hold must be released');
  hold.refuse('');
  await hold.confirm();
  assert.deepEqual(hold.sent.map((input) => input.seatingChartId), ['main', 'main']);
  assert.equal(hold.sent[0].idempotencyKey, hold.sent[1].idempotencyKey);
});
