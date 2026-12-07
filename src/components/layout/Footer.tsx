import { Clock3, CreditCard, MapPin, RotateCcw, ShieldCheck, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { footerNav } from '@/config/navigation'
import { site } from '@/config/site'

const PERKS = [
  { icon: Truck, title: 'Free delivery', text: 'On orders over ₦50,000' },
  { icon: RotateCcw, title: 'Easy returns', text: '7-day return window' },
  { icon: ShieldCheck, title: 'Secure payment', text: 'Powered by Paystack' },
  { icon: Clock3, title: 'Support', text: 'Weekdays 9am – 6pm' },
]

/** Dark ink footer — mirrors .mdv-footer. */
export function Footer() {
  return (
    <footer className="mt-auto">
      {/* Perks strip */}
      <div className="border-y border-line bg-paper">
        <div className="container-page grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-accent" />
              <div>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main footer — ink surface */}
      <div className="bg-ink text-white">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <img src="/images/logo/logo-white.svg" alt="Modave" className="h-6 w-auto" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              A curated fashion and lifestyle store — clothes, bags and
              accessories chosen for quality and made for real life in Nigeria.
            </p>
            <div className="mt-6 flex flex-col gap-2 text-sm text-white/60">
              <span className="inline-flex items-center gap-2">
                <MapPin className="size-4" /> {site.address}
              </span>
              <span>{site.email}</span>
              <span>{site.phone}</span>
            </div>
            <div className="mt-6 flex gap-2">
              {Object.entries(site.social).map(([name, href]) => (
                <a
                  key={name}
                  href={href}
                  aria-label={name}
                  className="flex h-9 items-center rounded-control border border-white/15 px-3 text-xs font-semibold tracking-wide text-white/70 uppercase transition-colors hover:border-white/40 hover:text-white"
                >
                  {name === 'x' ? 'X' : name.slice(0, 2)}
                </a>
              ))}
            </div>
          </div>

          {[
            { title: 'Shop', links: footerNav.shop },
            { title: 'Support', links: footerNav.support },
            { title: 'Account', links: footerNav.account },
          ].map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="text-sm font-semibold tracking-[0.08em] text-white/40 uppercase">{col.title}</h3>
              <ul className="mt-4 flex flex-col gap-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link to={l.href} className="text-sm text-white/60 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-xs text-white/40 sm:flex-row">
            <p>© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
            <p className="inline-flex items-center gap-2">
              <CreditCard className="size-4" /> Secure checkout — Paystack · Bank transfer · Pay on delivery
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
