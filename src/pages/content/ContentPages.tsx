import { ChevronDown, Clock3, Mail, MapPin, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { site } from '@/config/site'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useStoreSettings } from '@/hooks/useStoreSettings'
import { settingsService } from '@/services/settings'
import { cx, formatDate } from '@/lib/format'
import { Field, TextArea, TextInput } from '@/components/ui/forms'
import { Breadcrumbs, EmptyState } from '@/components/ui/primitives'
import { useToast } from '@/context/ToastProvider'
import { catalogService } from '@/services/catalog'

/* ---------- Shared page hero ---------- */

function PageHero({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="rounded-card-lg bg-canvas px-6 py-8 sm:px-10 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: title }]} />
      <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{title}</h1>
      {intro && <p className="mt-2 max-w-xl text-sm text-muted">{intro}</p>}
    </div>
  )
}

/* ---------- About ---------- */

export function AboutPage() {
  usePageMeta({ title: 'About us' })
  return (
    <div className="container-page py-8 sm:py-10">
      <PageHero title="About Modave" intro="A Nigerian power station store built on one simple promise — dependable backup power you can trust." />
      <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
        <img src="/images/products/vanpa-400w-1000wh-portable-power-station.jpeg" alt="VANPA 400W portable power station" className="rounded-card-lg bg-canvas object-contain p-8" />
        <div>
          <p className="kicker">Our story</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Power that fits real life</h2>
          <div className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-muted">
            <p>
              Modave started with a simple frustration: staying powered through outages without
              gambling on noisy generators or mystery-spec imports. So we built the store we
              wished existed — a tight, honest catalogue of power stations we would use ourselves.
            </p>
            <p>
              Every product is photographed honestly, specified accurately and priced fairly. We keep
              the range focused on purpose: better a store you can trust than one you can't.
            </p>
            <p>
              From Lagos we deliver nationwide, with pay-on-delivery available in
              eligible states.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-14 grid gap-5 sm:grid-cols-3">
        {[
          { title: 'Curated, not crowded', text: 'Every unit is chosen for capacity, output and reliability — no filler.' },
          { title: 'Honest by default', text: 'Real photos, accurate specifications, fair prices. What you see is what arrives.' },
          { title: 'Built for Nigeria', text: 'Nationwide delivery, local payment options and support that actually answers.' },
        ].map((v) => (
          <div key={v.title} className="rounded-card-lg border border-line bg-paper p-6">
            <h3 className="font-semibold">{v.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{v.text}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Contact ---------- */

export function ContactPage() {
  usePageMeta({ title: 'Contact us' })
  const { toast } = useToast()
  const { settings } = useStoreSettings()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [busy, setBusy] = useState(false)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const res = await settingsService.submitContact(form)
    setBusy(false)
    if (res.ok) {
      toast('Message sent — we will get back to you within one working day.', 'success')
      setForm({ name: '', email: '', subject: '', message: '' })
    } else {
      toast(res.reason ?? 'Could not send your message — please try again.', 'error')
    }
  }

  const email = settings?.contact?.businessEmail || settings?.supportEmail
  const phone = settings?.supportPhone
  const whatsapp = settings?.contact?.whatsapp
  const hours = settings?.contact?.supportHours
  const address = settings?.address
  const social = Object.entries(settings?.social ?? {}).filter(([, v]) => !!v && v !== '#')
  const cards = [
    email && { icon: Mail, label: 'Email', value: email },
    (phone || whatsapp) && {
      icon: Phone,
      label: 'Phone / WhatsApp',
      value: [phone, whatsapp && `WhatsApp: ${whatsapp}`].filter(Boolean).join(' · '),
    },
    address && { icon: MapPin, label: 'Location', value: address },
    hours && { icon: Clock3, label: 'Support hours', value: hours },
  ].filter(Boolean) as Array<{ icon: typeof Mail; label: string; value: string }>

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHero title="Contact us" intro="Questions about an order, a product or choosing the right capacity? We reply within one working day." />
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_360px]">
        <form
          className="rounded-card-lg border border-line bg-paper p-6 sm:p-8"
          onSubmit={(e) => void submit(e)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" required>
              <TextInput required value={form.name} onChange={set('name')} placeholder="Adaeze Okafor" />
            </Field>
            <Field label="Email" required>
              <TextInput required type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Subject" required>
              <TextInput required value={form.subject} onChange={set('subject')} placeholder="Order MDV-…" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Message" required>
              <TextArea required value={form.message} onChange={set('message')} placeholder="How can we help?" />
            </Field>
          </div>
          <button type="submit" className="btn btn-primary mt-6" disabled={busy}>
            {busy ? 'Sending…' : 'Send message'}
          </button>
        </form>

        <aside className="flex flex-col gap-4">
          {cards.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3 rounded-card border border-line bg-paper p-4">
              <Icon className="mt-0.5 size-5 text-accent" />
              <div>
                <p className="text-sm font-semibold">{label}</p>
                <p className="mt-0.5 text-sm text-muted">{value}</p>
              </div>
            </div>
          ))}
          {cards.length === 0 && (
            <p className="rounded-card bg-canvas p-4 text-sm leading-relaxed text-muted">
              Send us a message using the form — we reply within one working day.
            </p>
          )}
          {social.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {social.map(([name, href]) => (
                <a
                  key={name}
                  href={href}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="rounded-control border border-line px-3 py-2 text-xs font-semibold capitalize text-muted hover:text-ink"
                >
                  {name === 'x' ? 'X / Twitter' : name}
                </a>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

/* ---------- FAQ ---------- */

export function FaqPage() {
  usePageMeta({ title: 'FAQs' })
  const [open, setOpen] = useState<string | null>(null)
  const { data: faqs } = useAsync('faqs', () => catalogService.listFaqs())
  const groups = [...new Set((faqs ?? []).map((f) => f.group ?? 'General'))].map((name) => ({
    group: name,
    items: (faqs ?? []).filter((f) => (f.group ?? 'General') === name),
  }))
  return (
    <div className="container-page py-8 sm:py-10">
      <PageHero title="Frequently asked questions" intro="Everything about ordering, delivery, payments and returns." />
      <div className="mx-auto mt-10 max-w-3xl">
        {groups.map((group) => (
          <div key={group.group} className="mb-8">
            <h2 className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">{group.group}</h2>
            <div className="mt-3 overflow-hidden rounded-card-lg border border-line">
              {group.items.map((item, i) => {
                const key = `${group.group}-${i}`
                const isOpen = open === key
                return (
                  <div key={key} className={cx(i > 0 && 'border-t border-line')}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium hover:bg-canvas"
                      onClick={() => setOpen(isOpen ? null : key)}
                    >
                      {item.question}
                      <ChevronDown className={cx('size-4 shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} />
                    </button>
                    {isOpen && <p className="px-5 pb-4 text-sm leading-relaxed text-muted">{item.answer}</p>}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Legal ---------- */

function LegalPage({ title, sections }: { title: string; sections: Array<{ heading: string; body: string[] }> }) {
  return (
    <div className="container-page py-8 sm:py-10">
      <PageHero title={title} />
      <div className="mx-auto mt-10 max-w-3xl">
        {sections.map((s) => (
          <section key={s.heading} className="mb-8">
            <h2 className="text-lg font-semibold">{s.heading}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-3 text-sm leading-relaxed text-muted">{p}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

export function TermsPage() {
  usePageMeta({ title: 'Terms of use' })
  return (
    <LegalPage
      title="Terms of use"
      sections={[
        { heading: '1. Acceptance', body: ['By accessing or using Modave you agree to these terms. If you do not agree, please do not use the site.'] },
        { heading: '2. Products & pricing', body: ['We describe and photograph products as accurately as possible. Prices are in Nigerian Naira (₦) and may change without notice; the price at checkout is the price you pay.', 'Product availability is not guaranteed until your order is confirmed.'] },
        { heading: '3. Orders & payment', body: ['An order is an offer to purchase; we may decline or cancel orders (e.g. pricing errors, stock issues) with a full refund.', 'Payments are processed securely via ALATPay or Bachs. Pay-on-delivery is available in eligible states and requires a commitment payment.'] },
        { heading: '4. Delivery & returns', body: ['Delivery estimates are shown at checkout and are not guaranteed. Risk passes to you on delivery.', 'Items can be returned within 7 days if unused and in original packaging. See our FAQ for the returns process.'] },
        { heading: '5. Your account', body: ['You are responsible for keeping your account credentials confidential and for activity under your account.'] },
        { heading: '6. Contact', body: [`Questions about these terms? Email ${site.email}.`] },
      ]}
    />
  )
}

export function PrivacyPage() {
  usePageMeta({ title: 'Privacy policy' })
  return (
    <LegalPage
      title="Privacy policy"
      sections={[
        { heading: '1. What we collect', body: ['We collect the information needed to run the store: contact details (name, email, phone), delivery addresses, order history and — if you subscribe — your email for marketing.', 'Payment details are handled by our payment providers (ALATPay and Bachs); we never see or store your card number.'] },
        { heading: '2. How we use it', body: ['To fulfil orders, provide support, send order updates and — where you opt in — marketing messages. We do not sell your personal data.'] },
        { heading: '3. Storage & security', body: ['Account and order data is stored with our service providers under industry-standard safeguards. We retain order records as required for accounting and legal purposes.'] },
        { heading: '4. Your rights', body: ['You can request a copy, correction or deletion of your personal data by contacting us. You can unsubscribe from marketing at any time.'] },
        { heading: '5. Contact', body: [`Privacy questions? Email ${site.email}.`] },
      ]}
    />
  )
}

/* ---------- Blog ---------- */

export function BlogPage() {
  usePageMeta({ title: 'Guides' })
  const { data: blogPosts } = useAsync('blog', () => catalogService.listBlogPosts())
  return (
    <div className="container-page py-8 sm:py-10">
      <PageHero title="Guides" intro="Buying guides and practical notes on backup power." />
      <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {(blogPosts ?? []).map((post) => (
          <Link key={post.id} to={`/blog/${post.slug}`} className="group">
            <div className="overflow-hidden rounded-card bg-canvas">
              <img src={post.image} alt={post.title} loading="lazy" className="aspect-[16/10] w-full object-contain p-8 transition-transform duration-300 group-hover:scale-[1.03]" />
            </div>
            <p className="mt-3 text-xs text-muted">
              {post.category} · {formatDate(post.date)} · {post.readMinutes} min read
            </p>
            <h2 className="mt-1.5 font-medium group-hover:text-accent">{post.title}</h2>
            <p className="mt-1.5 line-clamp-2 text-sm text-muted">{post.excerpt}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: blogPosts } = useAsync('blog', () => catalogService.listBlogPosts())
  const post = blogPosts?.find((p) => p.slug === slug)
  usePageMeta({ title: post?.title ?? 'Article' })

  if (!post) {
    return (
      <div className="container-page py-16">
        <EmptyState title="Article not found" action={<Link to="/blog" className="btn btn-primary">Back to the journal</Link>} />
      </div>
    )
  }

  const others = (blogPosts ?? []).filter((p) => p.id !== post.id).slice(0, 3)

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Journal', href: '/blog' }, { label: post.title }]} />
        <p className="mt-8 text-xs text-muted">
          {post.category} · {formatDate(post.date)} · {post.readMinutes} min read · by {post.author}
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{post.title}</h1>
        <img src={post.image} alt={post.title} className="mt-8 aspect-[2/1] w-full rounded-card-lg bg-canvas object-contain p-8" />
        <div className="mt-8 flex flex-col gap-4 text-base leading-relaxed text-muted">
          <p className="text-lg text-ink">{post.excerpt}</p>
          {post.content.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>

      {others.length > 0 && (
        <div className="mt-16">
          <h2 className="text-xl font-semibold">Keep reading</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {others.map((p) => (
              <Link key={p.id} to={`/blog/${p.slug}`} className="group">
                <div className="overflow-hidden rounded-card bg-canvas">
                  <img src={p.image} alt={p.title} loading="lazy" className="aspect-[16/10] w-full object-contain p-8 transition-transform duration-300 group-hover:scale-[1.03]" />
                </div>
                <h3 className="mt-3 line-clamp-2 text-sm font-medium group-hover:text-accent">{p.title}</h3>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 404 ---------- */

export function NotFoundPage() {
  usePageMeta({ title: 'Page not found', noIndex: true })
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-7xl font-bold text-line-strong">404</p>
      <h1 className="mt-6 font-display text-3xl font-bold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page you're looking for doesn't exist or has moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="btn btn-primary">Back home</Link>
        <Link to="/shop" className="btn btn-outline">Browse the shop</Link>
      </div>
    </div>
  )
}
