import { useEffect } from 'react'
import { site } from '@/config/site'

interface PageMeta {
  title?: string
  description?: string
  noIndex?: boolean
}

function setMeta(selector: string, attribute: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (content == null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attribute, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Per-page title/description/robots meta. */
export function usePageMeta({ title, description = site.description, noIndex = false }: PageMeta = {}) {
  useEffect(() => {
    document.title = title ? `${title} — ${site.name}` : `${site.name} — ${site.tagline}`
    setMeta('meta[name="description"]', 'name', 'description', description)
    setMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex' : null)
  }, [title, description, noIndex])
}
