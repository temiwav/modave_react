import type { BlogPost, FaqItem } from '@/types'

export const blogPosts: BlogPost[] = [
  {
    id: 'bp-1', slug: 'how-to-build-a-capsule-wardrobe', title: 'How to build a capsule wardrobe that actually works',
    excerpt: 'Fewer pieces, more outfits. A practical guide to editing your wardrobe down to what you will really wear.',
    content: [
      'A capsule wardrobe is not about owning less for its own sake — it is about owning pieces that work harder together. Start with what you actually wear in a normal week, not the fantasy version.',
      'Pick a tight palette: two neutrals, one accent. For most people that means black or navy, white or cream, and one colour that lifts everything. Every new piece should match at least three things you already own.',
      'Invest in fit before fabric. An affordable blazer that fits perfectly will always beat an expensive one that pulls at the shoulders. Budget for alterations — they are the cheapest upgrade in fashion.',
      'Review twice a year. If something has not been worn in two seasons, it is a candidate to sell, donate or store. The goal is a wardrobe where getting dressed takes two minutes.',
    ],
    image: '/images/blog/blog-grid-1.jpg', author: 'Modave Studio', category: 'Style guide', date: '2026-11-28T09:00:00Z', readMinutes: 5,
  },
  {
    id: 'bp-2', slug: 'detty-december-style-guide', title: 'Detty December: what to wear to every event',
    excerpt: 'From beach days to Owambe nights — a head-to-toe plan for the busiest social month of the year.',
    content: [
      'December in Lagos is a marathon, not a sprint. The trick is planning outfits by occasion type so you are never caught out.',
      'Daytime events call for breathable fabrics — linen shirts, light dresses, comfortable sandals. Evenings are where you dial it up: satin, tailoring, a statement bag.',
      'For Owambe, coordinate early. Aso-ebi sells out and tailors get fully booked by mid-November.',
      'Finally, invest in one really good pair of shoes you can stand in for six hours. Your feet will thank you by New Year.',
    ],
    image: '/images/blog/blog-grid-2.jpg', author: 'Modave Studio', category: 'Seasonal', date: '2026-11-20T09:00:00Z', readMinutes: 4,
  },
  {
    id: 'bp-3', slug: 'bag-care-101', title: 'Bag care 101: make your investment pieces last',
    excerpt: 'Storage, cleaning and handling habits that keep leather goods looking new for years.',
    content: [
      'Good bags age beautifully when they are looked after — and terribly when they are not. The basics are simple.',
      'Stuff bags with tissue when storing and keep them in their dust bags, away from direct sunlight. Never hang a heavy bag by its handles.',
      'Clean leather with a barely-damp cloth, condition twice a year, and keep pens capped. For suede, brush gently in one direction only.',
      'Caught in the rain? Let the bag air-dry naturally. Heat is the enemy — no radiators, no hair dryers.',
    ],
    image: '/images/blog/blog-grid-3.jpg', author: 'Modave Studio', category: 'Care guide', date: '2026-11-12T09:00:00Z', readMinutes: 3,
  },
  {
    id: 'bp-4', slug: 'size-guide-getting-the-right-fit', title: 'Getting the right fit: our honest size guide',
    excerpt: 'How we size our pieces, how to measure yourself, and when to size up or down.',
    content: [
      'Sizing is the number one reason for returns — so here is exactly how our pieces fit.',
      'Our women’s line runs true to size with a relaxed cut. If you are between sizes, size down for fitted pieces and up for oversized styles.',
      'Menswear shirts are a regular fit through the body. The tailored suit runs half a size small — most customers take one size up from their usual.',
      'Measure your best-fitting garment flat and compare with the size chart on each product page. When in doubt, contact us — we answer sizing questions daily.',
    ],
    image: '/images/blog/blog-grid-4.jpg', author: 'Modave Studio', category: 'Help', date: '2026-11-05T09:00:00Z', readMinutes: 4,
  },
  {
    id: 'bp-5', slug: 'behind-the-brand-modave', title: 'Behind the brand: why we started Modave',
    excerpt: 'Fashion that fits real life — the story and standards behind the store.',
    content: [
      'Modave started with a simple frustration: finding well-made, well-fitting clothes locally without paying international shipping or gambling on quality.',
      'Every piece in the store is something we would wear ourselves. We photograph products honestly, describe fit accurately, and keep the edit tight.',
      'We are building slowly on purpose — better a small store you can trust than a big one you cannot.',
    ],
    image: '/images/blog/blog-grid-5.jpg', author: 'Modave Studio', category: 'Modave', date: '2026-10-28T09:00:00Z', readMinutes: 3,
  },
  {
    id: 'bp-6', slug: 'styling-satin-three-ways', title: 'One satin skirt, three ways to wear it',
    excerpt: 'The most versatile piece of the season — styled for work, weekends and evenings.',
    content: [
      'The bias-cut satin skirt is quietly the most useful thing you can buy right now.',
      'Work: tuck in a crisp shirt, add a structured blazer and a low heel. Weekend: oversized knit, sneakers, done. Evening: camisole, statement earrings, heeled sandals.',
      'Champagne and black are the easiest colourways to start with — they behave like neutrals.',
    ],
    image: '/images/blog/blog-grid-6.jpg', author: 'Modave Studio', category: 'Style guide', date: '2026-10-19T09:00:00Z', readMinutes: 3,
  },
]

export const faqGroups: Array<{ group: string; items: FaqItem[] }> = [
  {
    group: 'Orders & delivery',
    items: [
      { question: 'How long does delivery take?', answer: 'Standard delivery takes 3–7 working days depending on your state. Express delivery (1–3 days) is available at checkout, and Lagos pickups are usually ready the same day.' },
      { question: 'How much is delivery?', answer: 'Delivery fees depend on your state — Lagos is ₦2,500, most southwest states ₦3,500, and other states ₦5,000. Orders over ₦50,000 qualify for free standard delivery.' },
      { question: 'Can I track my order?', answer: 'Yes. Use the Track Order page with your order number (e.g. MDV-XXXXXX-XXXXX) from your confirmation email.' },
      { question: 'Do you offer store pickup?', answer: 'Yes — select Store Pickup at checkout. Orders are typically ready about 6 hours after ordering. Bring your order number and a valid ID.' },
    ],
  },
  {
    group: 'Payments',
    items: [
      { question: 'What payment methods do you accept?', answer: 'We accept secure online payment via Paystack (card, transfer, USSD), direct bank transfer, and pay-on-delivery in eligible states.' },
      { question: 'How does pay on delivery work?', answer: 'For eligible states you pay a small commitment fee online (25% of the order total) and pay the balance when your order arrives.' },
      { question: 'Is my payment secure?', answer: 'Yes. Online payments are processed by Paystack — we never see or store your card details.' },
    ],
  },
  {
    group: 'Returns & exchanges',
    items: [
      { question: 'What is your return policy?', answer: 'Items can be returned within 7 days of delivery if unworn, unwashed and with tags attached. Contact us to start a return.' },
      { question: 'Can I exchange for a different size?', answer: 'Yes — size exchanges are free within 7 days, subject to stock. Reach out with your order number and the size you need.' },
      { question: 'When will I get my refund?', answer: 'Approved refunds are processed within 3–5 working days to the original payment method.' },
    ],
  },
  {
    group: 'Account',
    items: [
      { question: 'Do I need an account to shop?', answer: 'No — you can check out as a guest. An account just makes tracking orders and checking out faster next time.' },
      { question: 'How do I reset my password?', answer: 'Use the Forgot Password link on the sign-in page and we will send a reset link to your email.' },
    ],
  },
]

export const testimonials = [
  { name: 'Adaeze O.', location: 'Lagos', quote: 'The quality genuinely surprised me. The ribbed dress fits exactly as described and delivery was faster than expected.', rating: 5, image: '/images/testimonial/tes-1.jpg' },
  { name: 'Tunde B.', location: 'Ibadan', quote: 'Ordered a suit for a wedding — tailoring was spot on. Customer care answered my sizing question within the hour.', rating: 5, image: '/images/testimonial/tes-2.jpg' },
  { name: 'Blessing O.', location: 'Lagos', quote: 'Clean packaging, honest product photos, zero drama. This is how online shopping should feel.', rating: 4, image: '/images/testimonial/tes-3.jpg' },
  { name: 'Ibrahim M.', location: 'Abuja', quote: 'Pay on delivery made it easy to try the store for the first time. The commitment-fee model is fair.', rating: 4, image: '/images/testimonial/tes-4.jpg' },
]
