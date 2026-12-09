import { EventsHome } from '@/features/storefront/screens/EventsHome';
import { listedShows } from '@/features/storefront/lib/content';
import { currentCustomer, storeContact } from '@/features/storefront/lib/session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [data, store, me] = await Promise.all([listedShows(), storeContact(), currentCustomer()]);
  return <EventsHome {...data} storeName={store.name} signedIn={Boolean(me)} />;
}
