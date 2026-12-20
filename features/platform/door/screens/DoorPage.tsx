import { notFound } from 'next/navigation';
import { requireAnyPermission } from '../../lib/guard';
import { gql } from '../../lib/gql';
import { when } from '../../lib/format';
import { Page, Row, Rows, Stat } from '../../components/ui-bits';
import { ScanConsole } from '../components/ScanConsole';
import { isVenueToday } from '../../operations/lib/today';

export async function DoorPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  await requireAnyPermission('canScanTickets');
  const { event: selected } = await searchParams;
  if (selected !== undefined && (typeof selected !== 'string' || !selected.trim())) notFound();
  const clock = new Date(); const nowIso = clock.toISOString();
  // Bound each group independently so completed shows cannot hide an open door.
  const groups = await gql(`query DoorEvents($now: DateTime!) {
    active: events(where: { status: { in: ["doors", "in_progress"] } },
      orderBy: [{ showAt: desc }, { id: asc }], take: 30) { ...DoorShow }
    upcoming: events(where: { status: { in: ["on_sale", "sold_out"] }, showAt: { gte: $now } },
      orderBy: [{ showAt: asc }, { id: asc }], take: 30) { ...DoorShow }
    recent: events(where: { status: { in: ["on_sale", "sold_out", "completed"] }, showAt: { lt: $now } },
      orderBy: [{ showAt: desc }, { id: asc }], take: 30) { ...DoorShow }
    undated: events(where: { status: { in: ["on_sale", "sold_out", "completed"] }, showAt: { equals: null } },
      orderBy: [{ id: asc }], take: 30) { ...DoorShow }
  }
  fragment DoorShow on Event { id title status showAt venue { timezone } }`, { now: nowIso });
  const list = { events: [...groups.active, ...groups.upcoming, ...groups.recent, ...groups.undated] };
  // Time zones are free text. Use the same default as when() and isVenueToday().
  const zones = new Map<string, string>();
  function zone(event: any) {
    const name = event.venue?.timezone?.trim() || 'America/Los_Angeles';
    if (!zones.has(name)) {
      try {
        zones.set(name, new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        zones.set(name, 'America/Los_Angeles');
      }
    }
    return zones.get(name)!;
  }
  const rank = (e: any) => isVenueToday(e.showAt, zone(e), clock) ? 0 : e.showAt >= nowIso ? 1 : 2;
  list.events.sort((a: any, b: any) => rank(a) - rank(b) || (rank(a) === 2 ? String(b.showAt).localeCompare(String(a.showAt)) : String(a.showAt).localeCompare(String(b.showAt))));
  // A named event that is not open for scanning is a 404, never another event's door.
  let named = selected === undefined ? null : list.events.find((e: any) => e.id === selected);
  if (selected !== undefined && !named) {
    const found = await gql(`query($id: ID!) { events(where: { id: { equals: $id }, status: { in: ["on_sale", "sold_out", "doors", "in_progress", "completed"] } }, take: 1) { id title status showAt venue { timezone } } }`, { id: selected });
    named = found.events[0];
    if (!named) notFound();
  }
  const current = named || list.events.find((e: any) => ['doors', 'in_progress'].includes(e.status)) || list.events.find((e: any) => rank(e) < 2) || list.events[0];
  const detail = current ? await gql(`query($id: ID!) { admitted: ticketsCount(where: { event: { id: { equals: $id } }, status: { equals: "checked_in" } }) total: ticketsCount(where: { event: { id: { equals: $id } } }) scans: scanEvents(where: { event: { id: { equals: $id } } }, orderBy: [{ at: desc }], take: 15) { id gate result at ticket { ticketCode } } event(where: { id: $id }) { venue { capacity } } }`, { id: current.id }) : null;
  return (
    <Page title="Door scan">
      {current && detail ? <section className="space-y-3"><h2 className="text-base font-semibold">{current.title} <span className="font-normal text-muted-foreground">· {when(current.showAt, zone(current))}</span></h2>
        <div className="grid grid-cols-3 gap-3"><Stat name="Admitted" value={detail.admitted} /><Stat name="Tickets" value={detail.total} /><Stat name="Capacity" value={detail.event?.venue?.capacity ?? ''} /></div>
        {['doors', 'in_progress'].includes(current.status) ? <ScanConsole key={current.id} eventId={current.id} /> : <p className="text-sm text-muted-foreground">{current.status === 'completed' ? 'This show is over. Scanning is closed.' : 'Scanning opens when the event is at doors.'}</p>}
        <h3 className="pt-2 text-sm font-medium">Latest scans</h3>
        <Rows empty="No scans yet.">{detail.scans.map((s: any) => <Row key={s.id} title={s.ticket?.ticketCode} status={['admitted', 'reentry'].includes(s.result) ? 'confirmed' : 'void'} meta={`${s.gate} · ${s.result.replace(/_/g, ' ')}`} right={when(s.at, zone(current))} />)}</Rows></section> : null}
      <section className="space-y-2"><h2 className="text-sm font-medium">{current ? 'Other events' : 'Events'}</h2>
        <Rows empty={current ? 'No other events.' : 'No events are open for scanning.'}>{list.events.filter((e: any) => e.id !== current?.id).map((e: any) => <Row key={e.id} href={`/dashboard/platform/door?event=${e.id}`} title={e.title} status={e.status} meta={when(e.showAt, zone(e))} />)}</Rows></section>
    </Page>
  );
}
