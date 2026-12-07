import { SlidersHorizontal, X } from 'lucide-react'
import { brands } from '@/data/brands'
import { categories } from '@/data/categories'
import {
  countActiveFilters,
  defaultFilters,
  type ProductFilters,
} from '@/lib/productFilters'
import { cx, formatNaira } from '@/lib/format'
import { Drawer } from '@/components/ui/overlay'

const PRICE_MAX = 150000
const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '30', '32', '34', '36', '38', '46', '48', '50', '52']
const ALL_COLORS = ['Black', 'White', 'Navy', 'Grey', 'Olive', 'Khaki', 'Stone', 'Camel', 'Champagne', 'Wine', 'Tan', 'Ivory']

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-5 last:border-0">
      <h3 className="text-xs font-semibold tracking-[0.1em] text-muted uppercase">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  )
}

function CheckRow({
  label,
  checked,
  onChange,
  count,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  count?: number
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
      <input type="checkbox" className="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx('flex-1', checked ? 'text-ink' : 'text-muted')}>{label}</span>
      {count != null && <span className="text-xs text-faint">{count}</span>}
    </label>
  )
}

function toggleList<T extends string>(list: T[], value: T, on: boolean): T[] {
  return on ? [...list, value] : list.filter((v) => v !== value)
}

export function FilterPanel({
  filters,
  onChange,
}: {
  filters: ProductFilters
  onChange: (next: ProductFilters) => void
}) {
  const set = (patch: Partial<ProductFilters>) => onChange({ ...filters, ...patch })

  return (
    <div>
      <div className="flex items-center justify-between pb-1">
        <span className="text-sm font-semibold">Filters</span>
        {countActiveFilters(filters) > 0 && (
          <button
            type="button"
            className="text-xs font-medium text-accent underline-offset-2 hover:underline"
            onClick={() => onChange({ ...defaultFilters, query: filters.query, sort: filters.sort })}
          >
            Clear all ({countActiveFilters(filters)})
          </button>
        )}
      </div>

      <Section title="Category">
        {categories.map((c) => (
          <CheckRow
            key={c.id}
            label={c.name}
            checked={filters.categories.includes(c.id)}
            onChange={(on) => set({ categories: toggleList(filters.categories, c.id, on) })}
          />
        ))}
      </Section>

      <Section title="Price">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Minimum price"
            value={filters.minPrice ?? ''}
            onChange={(e) => set({ minPrice: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })}
            className="field h-10 text-xs"
          />
          <span className="text-faint">–</span>
          <input
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Maximum price"
            value={filters.maxPrice ?? ''}
            onChange={(e) => set({ maxPrice: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })}
            className="field h-10 text-xs"
          />
        </div>
        <input
          type="range"
          min={0}
          max={PRICE_MAX}
          step={5000}
          value={filters.maxPrice ?? PRICE_MAX}
          aria-label="Max price slider"
          onChange={(e) => set({ maxPrice: Number(e.target.value) >= PRICE_MAX ? undefined : Number(e.target.value) })}
          className="mt-3 w-full accent-accent"
        />
        <p className="mt-1 text-xs text-muted">
          {filters.minPrice != null ? formatNaira(filters.minPrice) : '₦0'} — {filters.maxPrice != null ? formatNaira(filters.maxPrice) : formatNaira(PRICE_MAX) + '+'}
        </p>
      </Section>

      <Section title="Brand">
        {brands.map((b) => (
          <CheckRow
            key={b.id}
            label={b.name}
            checked={filters.brands.includes(b.name)}
            onChange={(on) => set({ brands: toggleList(filters.brands, b.name, on) })}
          />
        ))}
      </Section>

      <Section title="Size">
        <div className="flex flex-wrap gap-1.5">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set({ sizes: toggleList(filters.sizes, s, !filters.sizes.includes(s)) })}
              className={cx('chip min-w-10', filters.sizes.includes(s) ? 'chip-active' : 'chip-outline')}
            >
              {s}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Colour">
        <div className="flex flex-wrap gap-1.5">
          {ALL_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => set({ colors: toggleList(filters.colors, c, !filters.colors.includes(c)) })}
              className={cx('chip', filters.colors.includes(c) ? 'chip-active' : 'chip-outline')}
            >
              {c}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Availability">
        <CheckRow
          label="In stock only"
          checked={filters.inStockOnly}
          onChange={(on) => set({ inStockOnly: on })}
        />
        <CheckRow
          label="On sale"
          checked={filters.onSaleOnly}
          onChange={(on) => set({ onSaleOnly: on })}
        />
      </Section>
    </div>
  )
}

export function FilterButton({ active, onClick }: { active: number; onClick?: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-outline btn-sm lg:hidden"
      onClick={onClick}
    >
      <SlidersHorizontal className="size-4" />
      Filters
      {active > 0 && <span className="badge badge-accent">{active}</span>}
    </button>
  )
}

export function FilterDrawer({
  open,
  onClose,
  filters,
  onChange,
}: {
  open: boolean
  onClose: () => void
  filters: ProductFilters
  onChange: (next: ProductFilters) => void
}) {
  return (
    <Drawer open={open} onClose={onClose} side="left" title="Filters" width="max-w-sm">
      <div className="px-5 pb-6">
        <FilterPanel filters={filters} onChange={onChange} />
        <button type="button" className="btn btn-primary btn-block mt-4" onClick={onClose}>
          <X className="size-4" /> Done
        </button>
      </div>
    </Drawer>
  )
}
