import { useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data: T | undefined
  loading: boolean
  error: string | null
  reload: () => void
}

/** Generic data-fetching hook — services never touch React state. */
export function useAsync<T>(key: string, load: () => Promise<T>): AsyncState<T> {
  const [state, setState] = useState<Omit<AsyncState<T>, 'reload'>>({
    data: undefined,
    loading: true,
    error: null,
  })
  const loadRef = useRef(load)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    loadRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setState({
            data: undefined,
            loading: false,
            error: error instanceof Error ? error.message : 'Something went wrong.',
          })
      })
    return () => {
      cancelled = true
    }
  }, [key, tick])

  return { ...state, reload: () => setTick((t) => t + 1) }
}
