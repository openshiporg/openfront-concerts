import Link from 'next/link';
import { gql } from '../../lib/gql';
import { roleFlags } from '../../lib/guard';
import { day } from '../../lib/format';
import { FilterTabs, Page, Row, Rows } from '../../components/ui-bits';
import { HoldActions } from '../components/HoldActions';
import { PlaceHoldForm } from '../components/PlaceHoldForm';

const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

const BASE = '/dashboard/platform/calendar';
const PAGE_SIZE = 50;

/** Hold dates are stored as midnight UTC of the venue's day. The earliest "today" among the venues keeps tonight's date upcoming everywhere. */
function firstUpcomingDay(zones: (string | null | undefined)[], now: Date) {
  const today = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const days = (zones.length ? zones : ['']).map((zone) => { try { return today(zone || 'America/Los_Angeles'); } catch { return today('America/Los_Angeles'); } });
  return `${days.sort()[0]}T00:00:00.000Z`;
}

export async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const params = await searchParams;
  const past = params.view === 'past';
  const page = Math.min(10000, Math.max(1, Math.floor(Number(params.page)) || 1));
  const can = await roleFlags('canManageEvents');
  const data = await gql(`{
    venues(orderBy: [{ name: asc }], take: 100) { id name city timezone }
    artists(orderBy: [{ name: asc }], take: 300) { id name }
    seatingCharts(where: { status: { equals: "published" } }, take: 200) { id name version venue { id } }
  }`);
  const venues = data.venues.map((v: any) => ({ value: v.id, label: `${v.name}, ${v.city}` }));
  const artists = data.artists.map((a: any) => ({ value: a.id, label: a.name }));
  const chartsFor = (venueId?: string) => data.seatingCharts.filter((c: any) => c.venue?.id === venueId).map((c: any) => ({ value: c.id, label: `${c.name} v${c.version}` }));
  const now = new Date();
  const from = firstUpcomingDay(data.venues.map((v: any) => v.timezone), now);
  const { dateHolds } = await gql(`query($where: DateHoldWhereInput!, $orderBy: [DateHoldOrderByInput!]!, $take: Int!, $skip: Int!) {
    dateHolds(where: $where, orderBy: $orderBy, take: $take, skip: $skip) { id date rank status expiresAt venue { id name timezone } artist { name } event { id title } }
  }`, {
    where: past ? { date: { lt: from } } : { OR: [{ date: { gte: from } }, { date: { equals: null } }] },
    orderBy: [{ date: past ? 'desc' : 'asc' }, { rank: 'asc' }, { id: 'asc' }], take: PAGE_SIZE + 1, skip: (page - 1) * PAGE_SIZE,
  });
  const shown = dateHolds.slice(0, PAGE_SIZE);
  const next = dateHolds[PAGE_SIZE];
  const href = (p: number) => { const v = new URLSearchParams(); if (past) v.set('view', 'past'); if (p > 1) v.set('page', String(p)); return v.size ? `${BASE}?${v}` : BASE; };
  const groups = new Map<string, any[]>();
  for (const h of shown) { const key = `${h.venue?.name} · ${day(h.date)}`; groups.set(key, [...(groups.get(key) || []), h]); }
  return (
    <Page title="Calendar and holds" action={can.canManageEvents ? <PlaceHoldForm venues={venues} artists={artists} /> : null}>
      <FilterTabs base={BASE} param="view" current={past ? 'past' : ''} options={[{ value: '', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
      {[...groups.entries()].map(([key, holds]) => (
        <section key={key} className="space-y-2"><h2 className="text-sm font-medium">{key}</h2>
          <Rows>{holds.map((h) => { const live = ['held', 'challenged'].includes(h.status); const lapsed = live && h.expiresAt && new Date(h.expiresAt) <= now; return <Row key={h.id} title={`${ordinal(h.rank)} hold: ${h.artist?.name || 'Open'}`} status={lapsed ? 'expired' : h.status} meta={h.event ? h.event.title : h.expiresAt ? `${lapsed ? 'Expired' : live ? 'Expires' : 'Was due to expire'} ${day(h.expiresAt)}` : null} right={h.event || !can.canManageEvents ? null : <HoldActions holdId={h.id} status={h.status} lapsed={Boolean(lapsed)} charts={chartsFor(h.venue?.id)} artist={h.artist?.name} />} />; })}</Rows>
        </section>
      ))}
      {!groups.size ? <Rows empty={page > 1 ? 'No holds on this page.' : past ? 'No past holds.' : 'No upcoming holds.'}>{[]}</Rows> : null}
      {page > 1 || next ? (
        <nav aria-label="Hold pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>Page {page}{next && next.date === shown[PAGE_SIZE - 1].date ? ` · ${day(next.date)} continues on the next page` : ''}</span>
          <div className="flex gap-3">
            {page > 1 && !shown.length ? <Link href={href(1)} className="inline-flex min-h-11 items-center underline">First page</Link> : null}
            {page > 1 && shown.length ? <Link href={href(page - 1)} className="inline-flex min-h-11 items-center underline">Previous</Link> : null}
            {next ? <Link href={href(page + 1)} className="inline-flex min-h-11 items-center underline">Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </Page>
  );
}
