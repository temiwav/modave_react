import type { BlogPost, FaqItem } from '@/types'

export const blogPosts: BlogPost[] = [
  {
    id: 'bp-1', slug: 'choosing-a-power-station', title: 'How to choose a power station for your home',
    excerpt: 'Capacity, output wattage and battery chemistry — the three numbers that decide whether a power station actually fits your needs.',
    content: [
      'Start with capacity, measured in watt-hours (Wh). Add up the wattage of the devices you want to run and how many hours you need them — a 1kWh station runs a 100W load for roughly 8–10 hours after conversion losses.',
      'Next, check the rated output in watts (W). This is the maximum load the inverter can supply at once. A 300W unit handles laptops, fans and routers comfortably but will not run a microwave or pressing iron.',
      'Battery chemistry matters for longevity. LiFePO4 packs typically last thousands of cycles — three to five times more than standard lithium-ion — and are safer in hot environments.',
      'Finally, look at how it recharges. AC wall charging is fastest for daily use; solar input lets you stay powered through extended outages. MPPT controllers extract noticeably more from panels than basic PWM.',
    ],
    image: '/images/products/hithium-heroee-light-1-portable-power-station.jpeg', author: 'Modave', category: 'Buying guide', date: '2026-12-08T09:00:00Z', readMinutes: 5,
  },
  {
    id: 'bp-2', slug: 'lifepo4-vs-lithium-ion', title: 'LiFePO4 vs lithium-ion: what the label means for you',
    excerpt: 'Two battery chemistries dominate portable power stations. Here is how they differ in lifespan, safety and price.',
    content: [
      'Most modern power stations use one of two lithium chemistries: LiFePO4 (lithium iron phosphate) or conventional lithium-ion (NMC/Li-ion).',
      'LiFePO4 batteries routinely deliver 3,000–11,000 charge cycles before dropping to 80% capacity — often a decade of daily use. They are also more thermally stable, which matters in Nigerian heat.',
      'Conventional lithium-ion packs are lighter and usually cheaper, but typical cycle ratings run 500–800 cycles. For a unit you will charge daily, LiFePO4 almost always wins on cost per year.',
      'When comparing products, check the spec sheet for the cycle rating — it is the single best predictor of how long the station will serve you.',
    ],
    image: '/images/products/sbaoh-300w-portable-power-station.jpeg', author: 'Modave', category: 'Tech explained', date: '2026-12-08T09:00:00Z', readMinutes: 4,
  },
  {
    id: 'bp-3', slug: 'solar-charging-basics', title: 'Pairing a solar panel with your power station',
    excerpt: 'Solar input keeps a power station running through long outages — but only if the panel, voltage and connectors match.',
    content: [
      'Every power station accepts solar input within a specific voltage range — check the PV input specification before buying a panel. Panels rated 12–40V are common for mid-size units.',
      'Panel wattage determines recharge speed. A 60W panel might add a few hundred watt-hours on a good day; a 200W panel can refill a 1kWh station in 6–8 hours of direct sun.',
      'MPPT (Maximum Power Point Tracking) controllers harvest significantly more energy than PWM, especially when the sun is not at full strength. Stations with built-in MPPT get more out of any panel.',
      'Position matters as much as wattage — an unshaded panel tilted toward midday sun can double the output of a poorly placed one.',
    ],
    image: '/images/products/ratel-base-external-solar-panel.jpeg', author: 'Modave', category: 'Buying guide', date: '2026-12-08T09:00:00Z', readMinutes: 4,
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
      { question: 'What payment methods do you accept?', answer: 'We accept secure online payment via ALATPay (card, transfer and virtual account) and Bachs, plus pay-on-delivery in eligible states.' },
      { question: 'How does pay on delivery work?', answer: 'For eligible states you pay a small commitment payment online before dispatch and settle the remaining balance when your order arrives.' },
      { question: 'Is my payment secure?', answer: 'Yes. Online payments are processed by licensed payment providers — we never see or store your card details.' },
    ],
  },
  {
    group: 'Products',
    items: [
      { question: 'What can a power station actually run?', answer: 'It depends on the rated output. A 300W unit handles laptops, fans, TVs and routers; larger appliances need higher-rated units. Check the wattage rating on each product page against your device\'s power draw.' },
      { question: 'How long will a power station last on a charge?', answer: 'Divide the battery capacity in watt-hours by the watts your devices draw — a 1kWh station runs a 100W load for roughly 8–10 hours after conversion losses.' },
      { question: 'Can I charge with solar panels?', answer: 'Most stations we sell accept solar input — check the PV input range on the product page and pair it with a compatible panel for off-grid charging.' },
    ],
  },
  {
    group: 'Returns & support',
    items: [
      { question: 'What is your return policy?', answer: 'Items can be returned within 7 days of delivery if unused and in original packaging. Contact us to start a return.' },
      { question: 'When will I get my refund?', answer: 'Approved refunds are processed within 3–5 working days to the original payment method.' },
      { question: 'Do products come with a warranty?', answer: 'Warranty coverage varies by brand — any warranty terms supplied by the manufacturer are listed in the product\'s specifications.' },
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

// No testimonials until real customer reviews exist — never fabricate them.
export const testimonials: Array<{
  name: string
  location: string
  quote: string
  rating: number
  image: string
}> = []
