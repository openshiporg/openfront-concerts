const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, ports) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'features/platform', file), 'utf8');
  const out = {};
  const { outputText } = ts.transpileModule(source, {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  Function('exports', 'require', outputText)(out, id => {
    if (id === 'react/jsx-runtime') return require(id);
    if (id === 'next/link') return { default: 'a' };
    assert.ok(Object.hasOwn(ports, id), id);
    return ports[id];
  });
  return out;
}

test('an exhausted Orders page is not a failed search or an empty directory', async () => {
  const ui = load('components/ui-bits.tsx', {
    '@/lib/utils': {}, '../lib/format': {}, '@/features/dashboard/components/PageBreadcrumbs': {},
  });
  const skips = [];
  const { OrderListPage } = load('orders/screens/OrderListPage.tsx', {
    '../../components/ui-bits': { ...ui, Page: ({ children }) => children },
    '../../lib/guard': { requireAnyPermission: async () => {} }, '../../lib/format': {},
    '../../box-office/components/BoxOfficeTools': { OrderSearch: () => null },
    '../../lib/gql': { gql: async (_, args) => { skips.push(args.skip); return { ticketOrders: [] }; } },
  });
  for (const q of ['', 'Lee']) {
    const view = async page => renderToStaticMarkup(await OrderListPage({ searchParams: Promise.resolve({ status: 'paid', page, q }) }));
    const later = await view('2');
    assert.match(later, /No orders shown on page 2./);
    assert.doesNotMatch(later, /No orders match|No orders in this view/);
    const previous = later.match(/<a\b[^>]*\bhref="([^"]*)"[^>]*>Previous<\/a>/);
    assert.ok(previous);
    assert.equal(previous[1], '/dashboard/platform/orders?status=paid' + (q ? '&amp;q=Lee' : ''));
    assert.doesNotMatch(later, />Next 20</);
    const first = await view('1');
    assert.ok(first.includes(q ? 'No orders match your search.' : 'No orders in this view.'));
    assert.doesNotMatch(first, />Previous</);
  }
  assert.deepEqual(skips, [20, 0, 20, 0]);
});
