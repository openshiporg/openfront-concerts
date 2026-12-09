import Link from 'next/link';
import { ArrowRight, Armchair, CalendarDays, MapPin, QrCode, Ticket } from 'lucide-react';
import type { Show, PublicVenue } from '../lib/content';
import { billLine, genreOf } from '../lib/content';
import { usd, day, clock, dayParts, ages, listOf } from '../lib/format';
import { btn, btnQuiet, card, input } from '../lib/ui';
import { Photo } from '../components/Photo';

const state = (s: Show) => (s.status === 'sold_out' ? 'Sold out' : s.status === 'postponed' ? 'Postponed' : s.status === 'presale' ? 'Presale' : s.status === 'announced' ? 'On sale soon' : '');
const action = (s: Show) => (['on_sale', 'presale'].includes(s.status) ? 'Tickets' : 'Details');
const price = (s: Show) => (s.fromCents != null && s.status !== 'postponed' ? `From ${usd(s.fromCents, s.currencyCode)}` : '');
const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.2em] text-black/60';
const directions = (v: PublicVenue) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name, v.address, v.city].filter(Boolean).join(', '))}`;

export function EventsHome({ shows, venues, storeName, signedIn }: { shows: Show[]; venues: PublicVenue[]; storeName: string; signedIn?: boolean }) {
  // The featured show is the soonest one a buyer can act on; a postponed or not-yet-on-sale date stays in the list.
  const next = shows.find((s) => action(s) === 'Tickets') || shows[0];
  // The hero shows a stage from a later date when there is one, so the featured photo is not repeated.
  const heroPhoto = shows.find((s) => s !== next && s.photo)?.photo || next?.photo || venues.find((v) => v.photo)?.photo || null;
  const biggest = Math.max(0, ...venues.map((v) => v.capacity));
  const facts: [typeof Ticket, string][] = [
    [CalendarDays, `${shows.length} upcoming ${shows.length === 1 ? 'show' : 'shows'}`],
    [Armchair, biggest ? `Rooms up to ${biggest.toLocaleString('en-US')}` : venues.length === 1 ? 'One venue' : `${venues.length} venues`],
    [Ticket, 'Tickets by email'],
    [QrCode, 'Scan in at the door'],
  ];
  return (
    <main data-cards className="space-y-4">
      <section className="relative isolate flex min-h-[19rem] flex-col justify-center overflow-hidden rounded-[28px] bg-[#17122e] p-6 text-white md:min-h-[22rem] md:p-10" style={heroPhoto ? undefined : { backgroundImage: 'radial-gradient(ellipse at 80% 0%, rgba(217,70,239,.6), transparent 55%), radial-gradient(ellipse at 60% 100%, rgba(99,102,241,.5), transparent 55%)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {heroPhoto ? <><img src={heroPhoto} alt="" className="absolute inset-0 -z-20 size-full object-cover" /><div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#120d26]/95 via-[#120d26]/70 to-[#120d26]/10" /></> : null}
        <h1 className="max-w-[13ch] text-balance text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">Live music with {storeName}</h1>
        <p className="mt-3 max-w-[19rem] text-[15px] text-white/85">{venues.length ? `Shows at ${listOf(venues.slice(0, 3).map((v) => v.name))}.` : 'Tickets for every show, straight from the promoter.'}</p>
        <div className="mt-6"><Link href="#shows" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#141414] hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Browse shows <ArrowRight className="size-4" aria-hidden /></Link></div>
      </section>

      {shows.length ? (
        <ul className={`${card} grid grid-cols-2 gap-y-6 text-center text-sm font-semibold sm:grid-cols-4 sm:divide-x sm:divide-black/10`}>
          {facts.map(([Icon, text]) => <li key={text} className="flex flex-col items-center gap-2.5 px-3"><Icon className="size-6" strokeWidth={1.5} aria-hidden /><span className="max-w-[9rem] text-balance leading-snug">{text}</span></li>)}
        </ul>
      ) : null}

      <section id="shows" className={`${card} scroll-mt-4`}>
        <header className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 className="text-2xl font-semibold tracking-tight md:text-[1.75rem]">Upcoming shows</h2>
          <Link href="/lookup" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4">Find my order <ArrowRight className="size-4" aria-hidden /></Link>
        </header>
        {!shows.length ? <p className="mt-3 text-black/70">No shows are listed right now.</p> : null}
        <ul className="mt-3 space-y-2.5">
          {shows.map((s) => { const p = dayParts(s.showAt, s.venue?.timezone); return (
            <li key={s.id} className="grid grid-cols-[4rem_2.75rem_1fr] items-center gap-x-3 gap-y-3 rounded-[20px] bg-white/70 p-2 sm:grid-cols-[4.5rem_3rem_1fr_auto] sm:gap-x-4 sm:pr-4">
              <Link href={`/events/${s.id}`} tabIndex={-1} aria-hidden><Photo src={s.photo} alt="" quiet className="aspect-square" /></Link>
              <div className="text-center leading-none"><div className="text-xs font-semibold uppercase">{p.month}</div><div className="mt-1 text-2xl font-bold">{p.date.padStart(2, '0')}</div></div>
              <div className="min-w-0 border-l border-black/10 pl-3 sm:pl-4">
                <h3 className="font-semibold leading-snug"><Link href={`/events/${s.id}`} className="hover:underline underline-offset-4">{s.title}</Link></h3>
                {billLine(s) ? <p className="text-sm">{billLine(s)}</p> : null}
                <p className="text-sm text-black/70">{[genreOf(s), s.venue?.name, `${p.weekday} ${clock(s.showAt, s.venue?.timezone)}`].filter(Boolean).join(' · ')}</p>
                {state(s) || price(s) ? <p className="text-sm text-black/70">{[state(s), price(s)].filter(Boolean).join(' · ')}</p> : null}
              </div>
              <Link href={`/events/${s.id}`} aria-label={`${action(s)}: ${s.title}`} className={`${action(s) === 'Tickets' ? btn : btnQuiet} col-span-3 sm:col-span-1`}>{action(s)}</Link>
            </li>); })}
        </ul>
      </section>

      {next ? (
        <article className={`${card} grid items-center gap-6 sm:grid-cols-[5fr_6fr] sm:gap-8`}>
          <Link href={`/events/${next.id}`} tabIndex={-1} aria-hidden><Photo src={next.photo} alt={next.title} className="aspect-[4/3] sm:aspect-square" /></Link>
          <div>
            <p className={eyebrow}>{action(next) === 'Tickets' ? 'Next show' : 'Featured show'}</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.05] tracking-tight md:text-[2.5rem]"><Link href={`/events/${next.id}`} className="hover:underline underline-offset-4">{next.title}</Link></h2>
            {billLine(next) ? <p className="mt-2">{billLine(next)}</p> : null}
            <p className="mt-2 text-black/70">{[genreOf(next), next.venue ? `${next.venue.name}, ${next.venue.city}` : '', ages(next.ageRestriction)].filter(Boolean).join(' · ')}</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px]"><span className="inline-flex items-center gap-2 font-semibold"><CalendarDays className="size-4" aria-hidden />{day(next.showAt, next.venue?.timezone)}{state(next) ? ` · ${state(next)}` : ''}</span><span>Doors {clock(next.doorsAt, next.venue?.timezone)}</span>{price(next) ? <span>{price(next)}</span> : null}</p>
            <Link href={`/events/${next.id}`} className={`${btn} mt-5 min-h-12 px-6`}>{action(next) === 'Tickets' ? 'Get tickets' : 'See details'} <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        </article>
      ) : null}

      {venues.length === 1 ? venues.map((v) => (
        <section key={v.id} id="venues" className={`${card} grid scroll-mt-4 items-center gap-6 sm:grid-cols-[5fr_6fr] sm:gap-8`}>
          <Photo src={v.photo} alt={v.name} className="aspect-[4/3] sm:aspect-[9/10]" />
          <div>
            <p className={eyebrow}>The venue</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.05] tracking-tight md:text-4xl">{v.name}</h2>
            <p className="mt-3 text-black/70">{[[v.address, v.city].filter(Boolean).join(', '), v.capacity ? `Holds ${v.capacity.toLocaleString('en-US')}` : '', `${v.shows} upcoming ${v.shows === 1 ? 'show' : 'shows'}`].filter(Boolean).join(' · ')}</p>
            {v.address || v.city ? <a href={directions(v)} target="_blank" rel="noreferrer" className={`${btnQuiet} mt-5`}>Get directions <ArrowRight className="size-4" aria-hidden /></a> : null}
          </div>
        </section>
      )) : null}
      {venues.length > 1 ? (
        <section id="venues" className={`${card} scroll-mt-4`}>
          <p className={eyebrow}>The venues</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-[1.75rem]">Where we play</h2>
          <ul className="mt-5 grid gap-x-5 gap-y-8 sm:grid-cols-3">
            {venues.map((v) => (
              <li key={v.id}>
                <Photo src={v.photo} alt={v.name} className="aspect-[4/3]" />
                <h3 className="mt-3 font-semibold leading-snug">{v.name}</h3>
                {v.address || v.city ? <p className="text-sm text-black/70">{[v.address, v.city].filter(Boolean).join(', ')}</p> : null}
                <p className="text-sm text-black/70">{[v.capacity ? `Holds ${v.capacity.toLocaleString('en-US')}` : '', `${v.shows} upcoming ${v.shows === 1 ? 'show' : 'shows'}`].filter(Boolean).join(' · ')}</p>
                {v.address || v.city ? <a href={directions(v)} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4"><MapPin className="size-4" aria-hidden />Directions</a> : null}
              </li>))}
          </ul>
        </section>
      ) : null}

      {!signedIn ? (
        <section className={`${card} text-center`}>
          <h2 className="text-2xl font-semibold tracking-tight md:text-[1.75rem]">Keep every ticket in one place</h2>
          <p className="mx-auto mt-2 max-w-sm text-black/70">Create an account with the email you buy with and open your tickets on any device.</p>
          <form action="/account/sign-up" method="get" className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row">
            <label htmlFor="home-email" className="sr-only">Email</label>
            <input id="home-email" name="email" type="email" required autoComplete="email" placeholder="Enter your email" className={`${input} min-h-12 rounded-full px-5`} />
            <button className={`${btn} min-h-12 shrink-0 px-6`}>Create account</button>
          </form>
        </section>
      ) : null}
    </main>
  );
}
