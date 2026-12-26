// Calendar: every hold can be reached, upcoming dates first. The real page, list kit and formats render against the
// checked-in GraphQL schema over in-memory rows. No database, network or browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { buildSchema, graphql } = require('graphql');

const root = path.join(__dirname, '..', 'features/platform');
const schema = buildSchema(fs.readFileSync(path.join(__dirname, '..', 'schema.graphql'), 'utf8'));
const load = (file, ports) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const out = {};
  Function('exports', 'require', outputText)(out, (id) => {
    if (id === 'react/jsx-runtime') return require(id);
    assert.ok(id in ports, `Unexpected import ${id}`);
    return ports[id];
  });
  return out;
};

const matches = (row, where = {}) => Object.entries(where).every(([key, want]) => {
  if (key === 'OR') return want.some((part) => matches(row, part));
  const at = row[key] === null ? null : +new Date(row[key]);
  return Object.entries(want).every(([op, value]) => {
    if (op === 'equals') return value === null ? at === null : at === +new Date(value);
    assert.ok(op === 'lt' || op === 'gte', op);
    return at !== null && (op === 'lt' ? at < +new Date(value) : at >= +new Date(value));
  });
});
// Like Postgres: rows that tie on every requested key may come back in a different order on each read, and nulls sort last ascending.
const sorted = (rows, orderBy, read) => (read % 2 ? [...rows].reverse() : [...rows]).sort((a, b) => {
  for (const [key, direction] of orderBy.flatMap(Object.entries)) {
    if (a[key] === b[key]) continue;
    const order = a[key] === null ? 1 : b[key] === null ? -1 : a[key] < b[key] ? -1 : 1;
    return direction === 'desc' ? -order : order;
  }
  return 0;
});

const NOW = '2026-12-16T01:00:00.000Z'; // 5 pm on 15 December in Los Angeles
const venue = (over) => ({ id: 'v1', name: 'Main Hall', city: 'LA', timezone: 'America/Los_Angeles', ...over });
const on = (offset) => new Date(Date.UTC(2026, 11, 15 + offset)).toISOString();
const hold = (id, date, over) => ({ id, date, rank: 1, status: 'held', expiresAt: '2027-06-01T00:00:00.000Z', venue: venue(), artist: { name: `Act ${id}.` }, event: null, ...over });
const many = (count, make) => Array.from({ length: count }, (_, i) => make(i, String(i).padStart(3, '0')));

function calendar(t, holds, { venues = [venue()], canManageEvents = true } = {}) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(NOW) });
  const link = ({ href, children, ...rest }) => React.createElement('a', { href, 'aria-label': rest['aria-label'] }, children);
  let reads = 0;
  const gql = async (source, variableValues) => {
    const { data, errors } = await graphql({ schema, source, variableValues, rootValue: {
      venues, artists: [], seatingCharts: [],
      dateHolds: ({ where, orderBy, take, skip = 0 }) => sorted(holds.filter((row) => matches(row, where)), orderBy, ++reads).slice(skip, skip + take),
    } });
    if (errors) throw errors[0];
    return data;
  };
  const format = load('lib/format.ts', {});
  const kit = load('components/ui-bits.tsx', {
    'next/link': { __esModule: true, default: link }, '@/lib/utils': { cn: (...names) => names.filter(Boolean).join(' ') }, '../lib/format': format,
    '@/features/dashboard/components/PageBreadcrumbs': { PageBreadcrumbs: () => null },
  });
  const { CalendarPage } = load('calendar/screens/CalendarPage.tsx', {
    'next/link': { __esModule: true, default: link }, '../../lib/gql': { gql }, '../../lib/guard': { roleFlags: async () => ({ canManageEvents }) },
    '../../lib/format': format, '../../components/ui-bits': kit,
    '../components/HoldActions': { HoldActions: ({ holdId }) => React.createElement('i', null, `actions:${holdId};`) },
    '../components/PlaceHoldForm': { PlaceHoldForm: () => React.createElement('b', null, 'Place hold') },
  });
  /** Opens an address the way a click does. */
  return async (href = '/dashboard/platform/calendar') => {
    const url = new URL(href, 'https://check.invalid');
    assert.equal(url.pathname, '/dashboard/platform/calendar');
    const html = renderToStaticMarkup(await CalendarPage({ searchParams: Promise.resolve(Object.fromEntries(url.searchParams)) }));
    const links = Object.fromEntries([...html.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[2], m[1].replaceAll('&amp;', '&')]));
    return { html, links, ids: [...html.matchAll(/Act ([\w-]+)\./g)].map((m) => m[1]) };
  };
}
async function walk(open, page) {
  const ids = [...page.ids];
  for (let i = 0; page.links.Next; i++) { assert.ok(i < 20, 'endless pages'); page = await open(page.links.Next); ids.push(...page.ids); }
  return ids;
}

test('a long history never hides an upcoming hold or its actions', async (t) => {
  const open = calendar(t, [...many(200, (i, n) => hold(`old-${n}`, on(-201 + i), { status: 'released' })), hold('tonight', on(0)), hold('next', on(3))]);
  const page = await open();
  assert.deepEqual(page.ids, ['tonight', 'next']);
  assert.match(page.html, /actions:tonight;/);
  assert.match(page.html, /actions:next;/);
});

test('every upcoming hold is reached once, in date and rank order, and Previous leads back', async (t) => {
  const holds = many(125, (i, n) => hold(`h-${n}`, on(Math.floor(i / 3)), { rank: (i % 3) + 1 }));
  const open = calendar(t, [...holds].reverse());
  const first = await open();
  assert.deepEqual(await walk(open, first), holds.map((h) => h.id));
  const second = await open(first.links.Next);
  assert.deepEqual((await open(second.links.Previous)).ids, first.ids);
  assert.equal(first.links.Previous, undefined);
});

test('holds that tie on date and rank are neither repeated nor skipped between pages', async (t) => {
  const open = calendar(t, many(120, (i, n) => hold(`t-${n}`, on(1), { venue: venue({ id: `v${n}`, name: `Hall ${n}` }) })));
  const ids = await walk(open, await open());
  assert.equal(ids.length, 120);
  assert.equal(new Set(ids).size, 120);
});

test('past holds stay reachable, latest first, through their own pages', async (t) => {
  const open = calendar(t, [...many(60, (i, n) => hold(`p-${n}`, on(-1 - i))), hold('next', on(1))]);
  const past = await open((await open()).links.Past);
  assert.deepEqual(await walk(open, past), many(60, (i, n) => `p-${n}`));
  assert.match(past.links.Next, /view=past/);
  assert.deepEqual((await open(past.links.Upcoming)).ids, ['next']);
});

test('today is the venue day: tonight is upcoming after midnight UTC, and the venue furthest behind decides', async (t) => {
  const holds = [hold('yesterday', on(-1)), hold('tonight', on(0)), hold('tomorrow', on(1))];
  const sydney = venue({ id: 'v2', timezone: 'Australia/Sydney' });
  assert.deepEqual((await calendar(t, holds)()).ids, ['tonight', 'tomorrow']);
  t.mock.timers.reset();
  assert.deepEqual((await calendar(t, holds, { venues: [sydney] })()).ids, ['tomorrow']);
  t.mock.timers.reset();
  assert.deepEqual((await calendar(t, holds, { venues: [sydney, venue(), venue({ timezone: 'Not/AZone' }), venue({ timezone: null })] })()).ids, ['tonight', 'tomorrow']);
});

test('a date split between pages says so', async (t) => {
  const open = calendar(t, many(51, (i, n) => hold(`s-${n}`, on(4), { rank: i + 1 })));
  assert.match((await open()).html, /Dec 19, 2026 continues on the next page/);
  t.mock.timers.reset();
  assert.doesNotMatch((await calendar(t, many(51, (i, n) => hold(`d-${n}`, on(i))))()).html, /continues/);
});

test('exactly one full page offers no empty next page', async (t) => {
  const page = await calendar(t, many(50, (i, n) => hold(`f-${n}`, on(i))))();
  assert.equal(page.ids.length, 50);
  assert.equal(page.links.Next, undefined);
});

test('an old link past the end leads back, and unreadable addresses open the first upcoming page', async (t) => {
  const open = calendar(t, [hold('next', on(1))]);
  const beyond = await open('/dashboard/platform/calendar?page=9');
  assert.match(beyond.html, /No holds on this page/);
  assert.deepEqual((await open(beyond.links['First page'])).ids, ['next']);
  for (const query of ['page=0', 'page=-2', 'page=x', 'page=1.5', 'view=nope']) assert.deepEqual((await open(`/dashboard/platform/calendar?${query}`)).ids, ['next'], query);
});

test('undated holds stay visible, empty views say which is empty, and viewers get no actions', async (t) => {
  assert.deepEqual((await calendar(t, [hold('undated', null), hold('next', on(1))])()).ids, ['next', 'undated']);
  t.mock.timers.reset();
  const empty = calendar(t, []);
  assert.match((await empty()).html, /No upcoming holds\./);
  assert.match((await empty('/dashboard/platform/calendar?view=past')).html, /No past holds\./);
  t.mock.timers.reset();
  const viewer = await calendar(t, [hold('next', on(1))], { canManageEvents: false })();
  assert.deepEqual(viewer.ids, ['next']);
  assert.doesNotMatch(viewer.html, /actions:|Place hold/);
});

/** The status and the line under each hold's title. */
const lines = (html) => Object.fromEntries([...html.matchAll(/Act ([\w-]+)\.<\/span>(.*?)(?=<i>|Act |$)/gs)].map((m) => [m[1], m[2].replace(/<[^>]*>/g, '|').split('|').map((part) => part.trim()).filter(Boolean).slice(0, 2)]));

test('a closed hold does not say it is still going to expire', async (t) => {
  const { html } = await calendar(t, [
    hold('released', on(1), { status: 'released' }),
    hold('lapsed-then-released', on(2), { status: 'released', expiresAt: '2026-12-01T00:00:00.000Z' }),
    hold('confirmed', on(3), { status: 'confirmed' }),
  ])();
  assert.deepEqual(lines(html), {
    released: ['released', 'Was due to expire Jun 1, 2027'],
    'lapsed-then-released': ['released', 'Was due to expire Dec 1, 2026'],
    confirmed: ['confirmed', 'Was due to expire Jun 1, 2027'],
  });
});

test('live, lapsed and confirmed-show holds read as before, and a missing expiry leaves no unfinished label', async (t) => {
  const { html } = await calendar(t, [
    hold('held', on(1)), hold('challenged', on(2), { status: 'challenged' }),
    hold('lapsed', on(3), { expiresAt: '2026-12-01T00:00:00.000Z' }),
    hold('show', on(4), { status: 'confirmed', event: { id: 'e1', title: 'Winter Gala' } }),
    hold('undated-expiry', on(5), { status: 'released', expiresAt: null, venue: venue({ name: 'Side Room' }) }),
  ])();
  const shown = lines(html);
  assert.deepEqual(shown.held, ['held', 'Expires Jun 1, 2027']);
  assert.deepEqual(shown.challenged, ['challenged', 'Expires Jun 1, 2027']);
  assert.deepEqual(shown.lapsed, ['expired', 'Expired Dec 1, 2026']);
  assert.deepEqual(shown.show, ['confirmed', 'Winter Gala']);
  assert.deepEqual(shown['undated-expiry'], ['released']);
});
