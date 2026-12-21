const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function load(path, imports = {}) {
  const fileName = `features/storefront/${path}`;
  const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
    fileName, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  assert.equal(diagnostics.length, 0);
  const out = {};
  Function('exports', 'require', outputText)(out, id => {
    assert.ok(Object.hasOwn(imports, id), id);
    return imports[id];
  });
  return out;
}
const imports = {
  'react/jsx-runtime': require('react/jsx-runtime'), 'next/link': { default: 'a' },
  'lucide-react': { ArrowRight: 'svg', MapPin: 'svg' },
  '../lib/format': load('lib/format.ts'), '../lib/content': { billLine: () => '', genreOf: () => '' },
};
const poster = load('components/ShowPoster.tsx', imports);
const { EventsHome } = load('screens/EventsHome.tsx', {
  ...imports, '../components/ShowPoster': poster, '../lib/ui': {}, '../components/Photo': { Photo: 'img' },
});

function links(shows) {
  const results = [];
  function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node?.props) return;
    if (node.type === poster.ShowPoster) return walk(node.type(node.props));
    const p = node.props;
    if (node.type === 'a' && p.href.startsWith('/events/') && !p['aria-hidden']) {
      results.push([p.href, p['aria-label'] || [].concat(p.children).filter(c => typeof c === 'string').join('').trim()]);
    }
    walk(p.children);
  }
  walk(EventsHome({ shows, venues: [], signedIn: true }));
  return results;
}
const show = { id: 'a', title: 'Residency', status: 'on_sale', showAt: '2030-07-02T02:00:00Z',
  venue: { name: 'Hall', timezone: 'America/Los_Angeles' }, artists: [{ name: 'Duo', billing: 'headliner' }] };

test('same title, different performances: title and action link names identify the local performance', () => {
  const rows = links([show, { ...show, id: 'b', showAt: '2030-07-02T04:00:00Z' }]);
  assert.deepEqual(rows.map(([href]) => href), ['/events/a', '/events/a', '/events/a', '/events/b', '/events/b']);
  for (const [href, name] of rows) {
    assert.match(name, /Residency/);
    assert.match(name, /Hall/);
    assert.match(name, href === '/events/a' ? /7:00 PM/ : /9:00 PM/);
    assert.match(name, /Jul 1/);
  }
  assert.match(rows[0][1], /^Get tickets/);
  assert.match(rows[1][1], /^Residency/);
  assert.match(rows[2][1], /^Tickets/);
});

test('same title and date TBA: use the billed artist even when not first', () => {
  const base = { ...show, status: 'announced', showAt: null, venue: null };
  const rows = links(['One', 'Two'].map(name => ({ ...base, id: name,
    artists: [{ name: 'Opening act', billing: 'opener' }, { name, billing: 'headliner' }] })));
  assert.equal(rows.length, 5);
  for (const [href, label] of rows) assert.ok(label.includes(href.split('/').pop()));
  assert.match(rows[0][1], /^See details/);
  assert.match(rows[2][1], /^Details/);
});

test('no date, venue or artist keeps the title and action without empty separators', () => {
  assert.deepEqual(links([{ ...show, showAt: null, venue: null, artists: [] }]).map(row => row[1]),
    ['Get tickets: Residency', 'Residency', 'Tickets: Residency']);
});
