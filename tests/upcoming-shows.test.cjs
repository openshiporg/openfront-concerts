const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const fileName = 'features/storefront/lib/content.ts';
const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
  fileName, reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
assert.equal(diagnostics.length, 0);

// The database cutoff is bound when the request starts, not when its rows arrive.
async function discover(rows, delay = 2000) {
  const started = Date.parse('2030-12-31T23:59:59.000Z');
  let now = started;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  let request;
  const Event = { async findMany(input) {
    request = input;
    await Promise.resolve();
    now += delay;
    return rows;
  } };
  const out = {};
  Function('exports', 'require', 'Date', outputText)(out, name => {
    assert.equal(name, '@/features/keystone/context');
    return { keystoneContext: { sudo: () => ({ query: { Event } }) } };
  }, Clock);
  const result = await out.listedShows();
  assert.deepEqual(request.where.OR, [
    { showAt: { gt: new Date(started).toISOString() } }, { showAt: { equals: null } },
  ]);
  return result;
}

const row = (id, showAt, venue = 'one') => ({ id, showAt, status: 'announced', venue: { id: venue } });

test('a show starting during the read is no longer upcoming or counted at its venue', async () => {
  const { shows, venues } = await discover([
    row('crossed', '2031-01-01T00:00:00Z'),
    row('next', '2031-01-01T00:00:01.001Z'),
    row('undated', null),
  ]);
  assert.deepEqual(shows.map(s => s.id), ['next', 'undated']);
  assert.deepEqual(venues.map(v => [v.id, v.shows]), [['one', 2]]);
});

test('the strict cutoff excludes equality across offsets and removes empty venues', async () => {
  const { shows, venues } = await discover([
    row('boundary', '2030-12-31T19:00:01-05:00'),
    row('future', '2030-12-31T19:00:02-05:00', 'two'),
  ]);
  assert.deepEqual(shows.map(s => s.id), ['future']);
  assert.deepEqual(venues.map(v => v.id), ['two']);
});

test('a prompt response keeps all still-upcoming rows in source order, including TBA', async () => {
  const { shows } = await discover([
    row('soon', '2031-01-01T00:00:00Z'), row('later', '2031-02-01T00:00:00Z'), row('tba', null),
  ], 0);
  assert.deepEqual(shows.map(s => s.id), ['soon', 'later', 'tba']);
});
