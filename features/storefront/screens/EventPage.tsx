import type { Show } from '../lib/content';
import { ShowPoster } from '../components/ShowPoster';
import { EventBuy } from './EventBuy';

export function EventPage({ show: s, buyer }: { show: Show; buyer?: { name: string; email: string } | null }) {
  return (
    <main data-cards data-bill>
      <ShowPoster show={s} />
      <div className="mt-4 rounded-3xl bg-[#f7f7f7] px-5 pb-5 md:px-8 md:pb-8 [&>section:first-child]:mt-0 [&>section:first-child]:border-0">
        {s.description ? <p className="max-w-prose pt-6">{s.description}</p> : null}
        <EventBuy eventId={s.id} status={s.status} buyer={buyer} />
      </div>
    </main>
  );
}
