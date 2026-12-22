import { useEffect, useState } from 'react'

export interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

const LOADING: AsyncState<never> = { data: null, loading: true, error: null }

/** Results by key, for as long as the tab is open: a page seen once shows at once. */
const results = new Map<string, unknown>()

function initialState<T>(key: string): AsyncState<T> {
  return results.has(key)
    ? { data: results.get(key) as T, loading: false, error: null }
    : LOADING
}

/**
 * Runs an async loader once per key and tracks loading/error state. The key
 * names the data across the whole site. A result that `isComplete` turns down
 * is shown but not kept, so the next visit tries again; errors never are.
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  key: string,
  isComplete: (data: T) => boolean = () => true,
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>(() => initialState(key))

  useEffect(() => {
    let cancelled = false
    setState(initialState(key))
    if (results.has(key)) return
    loader().then(
      (data) => {
        if (isComplete(data)) results.set(key, data)
        if (!cancelled) setState({ data, loading: false, error: null })
      },
      (err: Error) =>
        !cancelled && setState({ data: null, loading: false, error: err.message }),
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state
}
