import { ArrowRight, BatteryCharging, PackageCheck, PlugZap, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAsync } from '@/hooks/useAsync'
import { usePageMeta } from '@/hooks/usePageMeta'
import { catalogService } from '@/services/catalog'
import type { BlogPost, Category, Product } from '@/types'
import { ProductCarousel } from '@/components/product/ProductCarousel'
import { ProductCard } from '@/components/product/ProductCard'

/* ---------- Hero — split layout, ink headline with blue accent ---------- */

function Hero() {
  return (
    <section className="bg-canvas">
      <div className="container-page grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="kicker">Portable power stations</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
            Reliable backup power for <span className="text-accent">life without the grid</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted sm:text-base">
            Power stations, solar generators and backup accessories that keep your
            lights, laptops, routers and appliances running through every outage.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="btn btn-primary btn-lg">
              Shop power stations
              <ArrowRight className="size-4" />
            </Link>
            <Link to="/contact" className="btn btn-outline btn-lg">
              Contact us
            </Link>
          </div>
        </div>
        <div className="relative">
          <div className="overflow-hidden rounded-card-lg border border-line bg-paper p-8 shadow-sm sm:p-12">
            <img
              src="/images/products/hithium-heroee-light-1-portable-power-station.jpeg"
              alt="HiTHIUM HeroEE Light 1 portable power station"
              className="mx-auto aspect-square w-full max-w-md object-contain"
            />
          </div>
          <div className="absolute bottom-5 left-5 rounded-card border border-line bg-paper px-4 py-3 shadow-md">
            <p className="text-xs text-muted">Best seller</p>
            <p className="mt-0.5 text-sm font-semibold">HiTHIUM HeroEE Light 1</p>
            <p className="mt-0.5 text-sm font-bold text-accent">₦275,800</p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Category cards ---------- */

function CategoryGrid({ categories }: { categories: Category[] }) {
  const featured = categories.filter((c) => c.featured)
  if (!featured.length) return null
  return (
    <section className="section">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">Explore by category</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Everything for backup power</h2>
          </div>
          <Link to="/shop" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            View all
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {featured.map((cat) => (
            <Link key={cat.id} to={`/shop/${cat.slug}`} className="group">
              <div className="overflow-hidden rounded-card-lg bg-canvas">
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-contain p-6 transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">{cat.name}</h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">{cat.description}</p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Featured products ---------- */

function FeaturedSection({ products }: { products: Product[] }) {
  const featured = products.filter((p) => p.featured).slice(0, 8)
  if (!featured.length) return null
  return (
    <section className="section pt-0">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">Featured products</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Hand-picked for Nigerian homes</h2>
          </div>
          <Link to="/shop" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            View all
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Dual promo tiles — dark + light, per the reference ---------- */

function PromoTiles() {
  return (
    <section className="section pt-0">
      <div className="container-page grid gap-5 md:grid-cols-2">
        <Link to="/shop/power-stations" className="group relative overflow-hidden rounded-card-lg bg-ink p-8 text-white sm:p-10">
          <Sun className="size-8 text-accent" aria-hidden />
          <h3 className="mt-4 font-display text-2xl font-bold sm:text-3xl">Grid down? Stay powered.</h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/70">
            From 320Wh pocket units to 1kWh home backup — a power station for every load and budget.
          </p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-white underline-offset-4 group-hover:underline">
            Shop power stations <ArrowRight className="size-4" />
          </span>
        </Link>
        <Link to="/shop/solar-charging" className="group relative overflow-hidden rounded-card-lg bg-accent-soft p-8 sm:p-10">
          <BatteryCharging className="size-8 text-accent" aria-hidden />
          <h3 className="mt-4 font-display text-2xl font-bold text-ink sm:text-3xl">Charge it with the sun</h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Solar panels and charging gear that keep your station topped up through extended outages.
          </p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 group-hover:underline">
            Shop solar &amp; charging <ArrowRight className="size-4" />
          </span>
        </Link>
      </div>
    </section>
  )
}

/* ---------- Buying guide ---------- */

const GUIDE_STEPS = [
  {
    icon: BatteryCharging,
    title: 'Capacity (Wh)',
    text: 'How long it runs. 300Wh covers phones, laptops and routers for hours; 1kWh keeps a home office going through a full outage.',
  },
  {
    icon: PlugZap,
    title: 'Output (W)',
    text: 'What it can power at once. Match the rated watts to your heaviest device — 300W for essentials, 500W+ for TVs and fans.',
  },
  {
    icon: Sun,
    title: 'Charging inputs',
    text: 'How it refills. Fast AC charging for daily use, solar input for extended blackouts and true off-grid independence.',
  },
] as const

function BuyingGuide() {
  return (
    <section className="section bg-canvas">
      <div className="container-page">
        <div className="max-w-xl">
          <p className="kicker">How to choose</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Three numbers that matter</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Every product page lists these specs so you can compare like for like —
            no guesswork, no surprises.
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {GUIDE_STEPS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-card-lg border border-line bg-paper p-6">
              <span className="flex size-11 items-center justify-center rounded-control bg-accent-soft text-accent">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-8">
          <Link to="/blog/choosing-a-power-station" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent underline-offset-4 hover:underline">
            Read the full buying guide <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- Guides preview ---------- */

function GuidesPreview({ posts }: { posts: BlogPost[] }) {
  if (!posts.length) return null
  return (
    <section className="section">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">Guides</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Power knowledge, plainly explained</h2>
          </div>
          <Link to="/blog" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            All articles
          </Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.id} to={`/blog/${post.slug}`} className="group">
              <div className="overflow-hidden rounded-card bg-canvas">
                <img
                  src={post.image}
                  alt={post.title}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-contain p-8 transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <p className="mt-3 text-xs text-muted">{post.category} · {post.readMinutes} min read</p>
              <h3 className="mt-1 line-clamp-2 font-medium group-hover:text-accent">{post.title}</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Delivery promise ---------- */

function DeliveryStrip() {
  return (
    <section className="section pt-0">
      <div className="container-page">
        <div className="flex flex-col items-start gap-6 rounded-card-lg border border-line bg-paper p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="flex items-start gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
              <PackageCheck className="size-5" />
            </span>
            <div>
              <h3 className="text-lg font-semibold">Nationwide delivery, tracked end to end</h3>
              <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted">
                Free standard delivery on orders over ₦50,000. Pay securely online with
                ALATPay or Bachs — or choose pay on delivery in eligible states with a
                small commitment payment.
              </p>
            </div>
          </div>
          <Link to="/shop" className="btn btn-primary shrink-0">
            Start shopping
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ---------- Newsletter ---------- */

function Newsletter() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  return (
    <section className="section pt-0">
      <div className="container-page">
        <div className="rounded-card-lg bg-canvas p-8 sm:p-12">
          <div className="max-w-lg">
            <p className="kicker">Stay in the loop</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">New stock and restock alerts</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Join the list for new arrivals, restocks and practical power guides.
              No spam — just the good stuff.
            </p>
            {done ? (
              <p className="mt-5 rounded-control border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
                You're in — watch your inbox for the next update.
              </p>
            ) : (
              <form
                className="mt-5 flex max-w-md gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (email.includes('@')) setDone(true)
                }}
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address"
                  className="field"
                />
                <button type="submit" className="btn btn-primary shrink-0">Subscribe</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Page ---------- */

export function HomePage() {
  usePageMeta()
  const { data: all } = useAsync('home:products', () => catalogService.list())
  const { data: categories } = useAsync('home:categories', () => catalogService.listCategories())
  const { data: posts } = useAsync('home:blog', () => catalogService.listBlogPosts(3))

  const products = all ?? []
  const bestSellers = products.filter((p) => p.tags?.includes('best-seller')).slice(0, 8)
  const newArrivals = products.filter((p) => p.tags?.includes('new')).slice(0, 8)

  return (
    <>
      <Hero />
      <CategoryGrid categories={categories ?? []} />
      <FeaturedSection products={products} />
      <PromoTiles />
      <ProductCarousel
        kicker="Customer favourites"
        title="Best Sellers"
        products={bestSellers.length ? bestSellers : products.slice(0, 8)}
        viewAllHref="/shop"
      />
      <BuyingGuide />
      {newArrivals.length > 0 && (
        <ProductCarousel kicker="Just landed" title="New Arrivals" products={newArrivals} viewAllHref="/shop" />
      )}
      <GuidesPreview posts={posts ?? []} />
      <DeliveryStrip />
      <Newsletter />
    </>
  )
}
