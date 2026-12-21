import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { Show } from '../lib/content';
import { billLine, genreOf } from '../lib/content';
import { day, clock, ages, usd } from '../lib/format';

const labels: Record<string, string> = {
  sold_out: 'Sold out', postponed: 'Postponed', presale: 'Presale', announced: 'On sale soon',
};

export const canBuy = (s: Show) => s.status === 'on_sale' || s.status === 'presale';
export const saleLine = (s: Show) => [
  labels[s.status],
  s.fromCents != null && s.status !== 'postponed' ? 'From ' + usd(s.fromCents, s.currencyCode) : '',
].filter(Boolean).join(' · ');

// A links list has no surrounding bill, venue or date to distinguish repeat performances.
export function showLinkName(s: Show) {
  const tz = s.venue?.timezone;
  const leads = s.artists.filter(a => a.billing === 'headliner' || a.billing === 'co_headliner');
  const artists = (leads.length ? leads : s.artists.slice(0, 1)).map(a => a.name.trim())
    .filter(name => name && name.toLowerCase() !== s.title.trim().toLowerCase());
  const when = s.showAt ? day(s.showAt, tz) + ' ' + clock(s.showAt, tz) : '';
  return [s.title, ...new Set(artists), when, s.venue?.name].filter(Boolean).join(', ');
}

export function ShowPoster({ show: s, featured = false }: { show: Show; featured?: boolean }) {
  const tz = s.venue?.timezone;
  const venue = [s.venue?.name, !featured && s.venue?.address, s.venue?.city].filter(Boolean).join(', ');
  const bill = billLine(s);
  return (
    <header className="relative isolate overflow-hidden rounded-3xl bg-[#181524] text-white [overflow-wrap:anywhere]">
      {s.photo ? <div className="absolute inset-y-0 right-0 -z-10 w-full md:w-[52%]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.photo} alt="" className="size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-r from-[#181524] via-[#181524]/80 to-[#181524]/50 md:via-transparent md:to-transparent" />
      </div> : null}
      <div className={s.photo ? 'md:w-[52%]' : ''}>
        <div className={featured ? 'p-6 md:p-10 lg:p-12' : 'p-6 md:p-8'}>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold uppercase tracking-widest text-[#d5ff68]">
            <span>{s.showAt ? day(s.showAt, tz) : 'Date TBA'}</span>
            {s.showAt ? <span className="border-l border-current pl-3">{clock(s.showAt, tz)}</span> : null}
          </p>
          <h1 className="mt-4 text-balance text-[2.5rem] font-bold leading-none tracking-tight md:text-5xl lg:text-6xl">{s.title}</h1>
          {bill ? <p className="mt-2 font-medium">{bill}</p> : null}
          {venue ? <p className="mt-4 flex items-start gap-2 font-medium"><MapPin aria-hidden className="mt-1 size-4 shrink-0" />{venue}</p> : null}
          <p className="mt-1 text-sm leading-6 text-white/90">{[s.doorsAt && 'Doors ' + clock(s.doorsAt, tz), ages(s.ageRestriction), genreOf(s)].filter(Boolean).join(' · ')}</p>
          {featured ? (
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={'/events/' + s.id} aria-label={(canBuy(s) ? 'Get tickets: ' : 'See details: ') + showLinkName(s)} className="inline-flex min-h-12 items-center gap-3 rounded-full bg-[#d5ff68] px-6 font-semibold text-[#181524] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                {canBuy(s) ? 'Get tickets' : 'See details'} <ArrowRight aria-hidden className="size-4" />
              </Link>
              <span className="text-sm font-semibold">{saleLine(s)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
