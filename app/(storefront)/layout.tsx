import Link from 'next/link';
import type { Metadata, Viewport } from 'next';
import { StoreLogoMark } from '@/features/storefront/components/StoreLogoMark';
import { SiteMenu } from '@/features/storefront/components/SiteMenu';
import { currentCustomer, storeContact } from '@/features/storefront/lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await storeContact();
  return { title: { default: name, template: `%s · ${name}` }, description: `Tickets for live shows from ${name}.` };
}

// The storefront is one light design; phone controls should match it whatever the system theme.
export const viewport: Viewport = { colorScheme: 'light', themeColor: '#f2f2f2' };

const items = [
  { href: '/', label: 'Shows' },
  { href: '/#venues', label: 'Venues' },
  { href: '/lookup', label: 'Find my order' },
];

const shell = 'rounded-[28px] bg-[#f7f7f7] shadow-[0_1px_2px_rgba(0,0,0,0.05)]';
// The home page lays out its own cards (main[data-cards]); every other page sits in one card.
const page = '[&>main:not([data-cards])]:rounded-[28px] [&>main:not([data-cards])]:bg-[#f7f7f7] [&>main:not([data-cards])]:p-5 [&>main:not([data-cards])]:shadow-[0_1px_2px_rgba(0,0,0,0.05)] md:[&>main:not([data-cards])]:p-8';
const foot = 'inline-flex min-h-11 items-center text-black/70 hover:text-black hover:underline underline-offset-4 sm:min-h-8';

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [me, store] = await Promise.all([currentCustomer(), storeContact()]);
  const account = me ? { href: '/account', label: 'My tickets' } : { href: '/account/sign-in', label: 'Sign in' };
  return (
    <div className="min-h-screen bg-[#f2f2f2] text-[#141414] [color-scheme:light] [font-variant-numeric:tabular-nums]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-3">Skip to content</a>
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 px-3 py-3 md:py-4 has-[main[data-bill]]:max-w-6xl has-[main[data-bill]]:font-sans max-md:[&:has(main[data-bill])>header]:h-14">
        <header className={`${shell} flex h-[4.5rem] items-center justify-between gap-x-6 pl-5 pr-4 md:pl-7`}>
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"><StoreLogoMark withName /></Link>
          <SiteMenu items={items} account={account} storeName={store.name} />
        </header>
        <div id="main" className={`flex-1 ${page}`}>{children}</div>
        <footer className={`${shell} p-5 text-sm md:p-8`}>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-base font-semibold"><StoreLogoMark withName /></div>
              {store.supportEmail || store.supportPhone ? <p className="text-black/70">Questions about an order?<br />{store.supportEmail ? <a className="underline underline-offset-4" href={`mailto:${store.supportEmail}`}>{store.supportEmail}</a> : null}{store.supportEmail && store.supportPhone ? ' · ' : ''}{store.supportPhone ? <a className="underline underline-offset-4" href={`tel:${store.supportPhone.replace(/[^+\d]/g, '')}`}>{store.supportPhone}</a> : null}</p> : null}
            </div>
            <nav aria-label="Shows">
              <p className="font-semibold">Shows</p>
              <ul className="mt-1 flex flex-wrap gap-x-5 sm:block">
                <li><Link className={foot} href="/#shows">Upcoming shows</Link></li>
                <li><Link className={foot} href="/#venues">Venues</Link></li>
              </ul>
            </nav>
            <nav aria-label="Orders">
              <p className="font-semibold">Orders</p>
              <ul className="mt-1 flex flex-wrap gap-x-5 sm:block">
                <li><Link className={foot} href="/lookup">Find my order</Link></li>
                <li><Link className={foot} href={account.href}>{me ? 'My account' : 'Sign in or create an account'}</Link></li>
              </ul>
            </nav>
          </div>
          {store.refundPolicy ? <p className="mt-6 max-w-prose border-t border-black/10 pt-5 text-black/70">{store.refundPolicy}</p> : null}
        </footer>
      </div>
    </div>
  );
}
