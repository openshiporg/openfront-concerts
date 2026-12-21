import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { Show, PublicVenue } from '../lib/content';
import { billLine, genreOf } from '../lib/content';
import { clock, dayParts } from '../lib/format';
import { btn, btnQuiet, card, input } from '../lib/ui';
import { Photo } from '../components/Photo';
import { canBuy, saleLine, showLinkName, ShowPoster } from '../components/ShowPoster';

const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.2em] text-black/60';
const directions = (v: PublicVenue) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name, v.address, v.city].filter(Boolean).join(', '))}`;

export function EventsHome({ shows, venues, directoryUnavailable, storeName, signedIn }: { shows: Show[]; venues: PublicVenue[]; directoryUnavailable?: boolean; storeName: string; signedIn?: boolean }) {
  const next = shows.find(canBuy) || shows[0];
  return (
    <main data-cards data-bill className="space-y-6">
      {next ? <ShowPoster show={next} featured /> : <h1 className="px-3 text-4xl font-bold tracking-tight">{storeName}</h1>}
      <section id="shows" className="scroll-mt-4 px-1 md:px-4">
        <header className="flex flex-wrap items-center justify-between gap-x-3 pb-3">
          <h2 className="text-2xl font-bold tracking-tight md:text-4xl">Upcoming shows</h2>
          <Link href="/lookup" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline underline-offset-4">Find my order <ArrowRight className="size-4" aria-hidden /></Link>
        </header>
        {!directoryUnavailable && !shows.length ? <p className="mt-3 text-black/70">No shows are listed right now.</p> : null}
        <ul className="divide-y divide-black/15 border-y border-black/20">
          {shows.map((s) => {
            const tz = s.venue?.timezone;
            const date = s.showAt && dayParts(s.showAt, tz);
            const bill = billLine(s);
            const linkName = showLinkName(s);
            const action = canBuy(s) ? 'Tickets' : 'Details';
            return (
              <li key={s.id} className="grid grid-cols-[3rem_minmax(0,1fr)_6rem] items-center gap-x-3 gap-y-2 py-4 md:grid-cols-[4rem_5rem_minmax(0,1fr)_auto_auto] md:gap-x-6 md:py-5">
                <div className="text-center font-bold leading-none">
                  {date ? <><div className="text-xs uppercase tracking-wider text-neutral-600">{date.month}</div><div className="text-3xl tracking-tight md:text-4xl">{date.date.padStart(2, '0')}</div></> : 'TBA'}
                </div>
                <div className="hidden md:block">{s.photo ? <Link href={'/events/' + s.id} tabIndex={-1} aria-hidden><Photo src={s.photo} alt="" className="aspect-square" /></Link> : null}</div>
                <div className="col-span-2 border-l border-black/15 pl-3 [overflow-wrap:anywhere] md:col-span-1 md:pl-6">
                  <h3 className="text-lg font-bold leading-tight tracking-tight md:text-2xl"><Link href={'/events/' + s.id} aria-label={linkName} className="hover:underline underline-offset-4">{s.title}</Link></h3>
                  {bill ? <p className="text-sm">{bill}</p> : null}
                  <p className="mt-1 text-sm text-black/75">{[date && date.weekday + ' ' + clock(s.showAt, tz), s.venue?.name, genreOf(s)].filter(Boolean).join(' · ')}</p>
                </div>
                <p className="col-span-2 text-sm font-medium md:col-span-1 md:whitespace-nowrap md:text-right">{saleLine(s)}</p>
                <Link href={'/events/' + s.id} aria-label={action + ': ' + linkName} className={canBuy(s) ? btn : btnQuiet}>{action}</Link>
              </li>
            );
          })}
        </ul>
        {shows.length ? <p className="mt-4 text-sm text-black/70">Tickets by email · Scan in at the door</p> : null}
      </section>

      {directoryUnavailable ? (
        <section id="venues" className={`${card} scroll-mt-4`}>
          <h2 className="text-2xl font-semibold tracking-tight">Shows and venues unavailable</h2>
          <form action="/#venues" method="get" className="mt-4">
            <button type="submit" className={btnQuiet}>Try again</button>
          </form>
        </section>
      ) : null}
      {venues.length === 1 ? venues.map((v) => (
        <section key={v.id} id="venues" className={`${card} grid scroll-mt-4 items-center gap-6 ${v.photo ? 'sm:grid-cols-[5fr_6fr]' : ''} sm:gap-8`}>
          {v.photo ? <Photo src={v.photo} alt={v.name} className="aspect-[4/3] sm:aspect-[9/10]" /> : null}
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
                {v.photo ? <Photo src={v.photo} alt={v.name} className="aspect-[4/3]" /> : null}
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
