import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { brands } from '@/data/brands'
import { categories } from '@/data/categories'
import { blogPosts, testimonials } from '@/data/content'
import { onSaleProducts, products, productsByTag } from '@/data/products'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cx, discountPercent, formatNaira } from '@/lib/format'
import { ProductCarousel } from '@/components/product/ProductCarousel'
import { ProductCard } from '@/components/product/ProductCard'
import { Rating } from '@/components/ui/primitives'

/* ---------- Hero slider (mirrors .mdv-slider) ---------- */

const SLIDES = [
  {
    image: '/images/slider/slider-women1.jpg',
    kicker: 'New season',
    title: 'Flash Sale Madness',
    text: 'Up to 25% off selected lines — dresses, sets and statement pieces for the season.',
    cta: 'Shop new arrivals',
    href: '/shop',
  },
  {
    image: '/images/slider/slider-women2.jpg',
    kicker: 'The edit',
    title: 'Find Your Signature Style',
    text: 'Curated essentials and occasion pieces, chosen for quality and made to last.',
    cta: 'Explore the collection',
    href: '/shop/women',
  },
]

function HeroSlider() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 7000)
    return () => window.clearInterval(id)
  }, [])

  const slide = SLIDES[index]!

  return (
    <section className="relative overflow-hidden bg-canvas" aria-roledescription="carousel" aria-label="Featured">
      <div className="relative h-[440px] sm:h-[540px] lg:h-[620px]">
        {SLIDES.map((s, i) => (
          <img
            key={s.image}
            src={s.image}
            alt=""
            aria-hidden={i !== index}
            className={cx(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-700',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-ink/60 via-ink/25 to-transparent" />

        <div className="container-page relative flex h-full items-center">
          <div className="max-w-lg text-white" key={index}>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase animate-slide-up">{slide.kicker}</p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl lg:text-6xl animate-slide-up">
              {slide.title}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-base animate-slide-up">
              {slide.text}
            </p>
            <div className="mt-8 animate-slide-up">
              <Link to={slide.href} className="btn btn-accent btn-lg">
                {slide.cta}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className={cx('h-1.5 rounded-full transition-all', i === index ? 'w-8 bg-white' : 'w-3 bg-white/40')}
            />
          ))}
        </div>

        <button type="button" aria-label="Previous slide" onClick={() => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length)} className="absolute top-1/2 left-4 hidden size-11 -translate-y-1/2 items-center justify-center rounded-control bg-paper/90 text-ink shadow-sm hover:bg-paper sm:flex">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" aria-label="Next slide" onClick={() => setIndex((i) => (i + 1) % SLIDES.length)} className="absolute top-1/2 right-4 hidden size-11 -translate-y-1/2 items-center justify-center rounded-control bg-paper/90 text-ink shadow-sm hover:bg-paper sm:flex">
          <ChevronRight className="size-5" />
        </button>
      </div>
    </section>
  )
}

/* ---------- Category grid (mirrors collections section) ---------- */

function CategoryGrid() {
  const featured = categories.filter((c) => c.featured)
  return (
    <section className="section">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">Shop by category</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Explore the collections</h2>
          </div>
          <Link to="/shop" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            View all
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-5">
          {featured.map((cat) => (
            <Link key={cat.id} to={`/shop/${cat.slug}`} className="group">
              <div className="overflow-hidden rounded-card bg-canvas">
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  className="aspect-[3/4] w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">{cat.name}</h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">{cat.description}</p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-ink" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Promo banners (mirrors .mdv-banner) ---------- */

function PromoBanners() {
  return (
    <section className="section pt-0">
      <div className="container-page grid gap-5 md:grid-cols-2">
        <Link to="/shop/bags" className="group relative overflow-hidden rounded-card-lg">
          <img src="/images/banner/banner-w-text1.jpg" alt="The Bag Edit" loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
          <div className="absolute bottom-0 p-6 text-white sm:p-8">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase">Accessories</p>
            <h3 className="mt-2 font-display text-2xl font-bold sm:text-3xl">The Bag Edit</h3>
            <p className="mt-1 text-sm text-white/80">Structured shapes for the season</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">
              Shop bags <ArrowRight className="size-4" />
            </span>
          </div>
        </Link>
        <Link to="/shop/men" className="group relative overflow-hidden rounded-card-lg">
          <img src="/images/banner/banner-w-text2.jpg" alt="Menswear refresh" loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
          <div className="absolute bottom-0 p-6 text-white sm:p-8">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase">Menswear</p>
            <h3 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Menswear Refresh</h3>
            <p className="mt-1 text-sm text-white/80">Tailoring and everyday essentials</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">
              Shop men <ArrowRight className="size-4" />
            </span>
          </div>
        </Link>
      </div>
    </section>
  )
}

/* ---------- On-sale grid ---------- */

function SaleSection() {
  const sale = onSaleProducts().slice(0, 8)
  return (
    <section className="section bg-canvas">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">On sale</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Season deals worth a look</h2>
          </div>
          <Link to="/shop" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            View all
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
          {sale.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Brand marquee (mirrors .mdv-marquee) ---------- */

function BrandStrip() {
  const logos = [...brands, ...brands]
  return (
    <section className="border-y border-line py-10" aria-label="Our brands">
      <div className="overflow-hidden">
        <div className="flex w-max animate-marquee items-center gap-16 px-8">
          {logos.map((b, i) => (
            <img
              key={`${b.id}-${i}`}
              src={b.logo}
              alt={b.name}
              loading="lazy"
              className="h-7 w-auto opacity-50 grayscale transition-all hover:opacity-100 hover:grayscale-0"
            />
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Flash deal banner ---------- */

function FlashDeal() {
  const best = onSaleProducts().sort(
    (a, b) => discountPercent(b.price, b.originalPrice) - discountPercent(a.price, a.originalPrice),
  )[0]
  if (!best) return null
  const pct = discountPercent(best.price, best.originalPrice)
  return (
    <section className="section">
      <div className="container-page">
        <div className="grid items-center gap-8 overflow-hidden rounded-card-lg bg-ink lg:grid-cols-2">
          <div className="order-2 p-8 text-white sm:p-12 lg:order-1">
            <p className="text-xs font-semibold tracking-[0.2em] text-accent-soft uppercase">Flash deal</p>
            <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
              Up to {pct}% off the season's best
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
              {best.name} and more marked-down pieces — while stock lasts.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link to="/shop" className="btn btn-accent">
                Shop the sale
              </Link>
              <span className="text-sm text-white/60">
                From <span className="font-semibold text-white">{formatNaira(best.price)}</span>
              </span>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <img src="/images/section/flash-sale.png" alt="Flash sale" loading="lazy" className="h-full w-full object-cover lg:aspect-[4/3]" />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Testimonials ---------- */

function Testimonials() {
  return (
    <section className="section bg-canvas">
      <div className="container-page">
        <div className="text-center">
          <p className="kicker">Customer feedback</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Loved by our customers</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {testimonials.map((t) => (
            <figure key={t.name} className="flex flex-col rounded-card-lg border border-line bg-paper p-6">
              <Rating value={t.rating} />
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-muted">“{t.quote}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <img src={t.image} alt="" loading="lazy" className="size-10 rounded-full object-cover" />
                <div>
                  <p className="text-sm font-semibold">{t.name}</p>
                  <p className="text-xs text-muted">{t.location}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Journal preview ---------- */

function JournalPreview() {
  const posts = blogPosts.slice(0, 3)
  return (
    <section className="section">
      <div className="container-page">
        <div className="flex items-end justify-between">
          <div>
            <p className="kicker">The journal</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Style notes & guides</h2>
          </div>
          <Link to="/blog" className="hidden text-sm font-medium text-accent underline-offset-4 hover:underline sm:block">
            All articles
          </Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.id} to={`/blog/${post.slug}`} className="group">
              <div className="overflow-hidden rounded-card">
                <img src={post.image} alt={post.title} loading="lazy" className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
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

/* ---------- Newsletter (mirrors auto-pop.php form intent) ---------- */

function Newsletter() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  return (
    <section className="section pt-0">
      <div className="container-page">
        <div className="grid items-center gap-8 rounded-card-lg bg-canvas p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <p className="kicker">Stay in the loop</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Get 10% off your first order</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              Join the list for new drops, restocks and subscriber-only deals. No spam — just the good stuff.
            </p>
            {done ? (
              <p className="mt-5 rounded-control border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
                You're in — check your inbox for the welcome code.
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
          <div className="hidden justify-end lg:flex">
            <img src="/images/section/newsletter.jpg" alt="" loading="lazy" className="aspect-[4/3] w-full max-w-md rounded-card object-cover" />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Page ---------- */

export function HomePage() {
  usePageMeta()
  const newArrivals = productsByTag('new').slice(0, 8)
  const bestSellers = productsByTag('best-seller').slice(0, 8)
  const trending = products.filter((p) => p.tags?.includes('trending')).slice(0, 8)

  return (
    <>
      <HeroSlider />
      <CategoryGrid />
      <ProductCarousel
        kicker="Just landed"
        title="New Arrivals"
        products={newArrivals.length ? newArrivals : products.slice(0, 8)}
        viewAllHref="/shop"
      />
      <PromoBanners />
      <ProductCarousel
        kicker="Customer favourites"
        title="Best Sellers"
        products={bestSellers}
        viewAllHref="/shop"
      />
      <FlashDeal />
      <SaleSection />
      {trending.length > 0 && (
        <ProductCarousel kicker="Trending now" title="Trending" products={trending} viewAllHref="/shop" />
      )}
      <BrandStrip />
      <Testimonials />
      <JournalPreview />
      <Newsletter />
    </>
  )
}
