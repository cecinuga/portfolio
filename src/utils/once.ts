import { useEffect, useState } from 'react'

/** Something that is loaded a single time, and from then on is there at once. */
export interface Once<T> {
  /** The value, if it has arrived. */
  now(): T | undefined
  load(): Promise<T>
}

/** Remembers what `load` brings. A failed attempt is forgotten, so the next one tries again. */
export function once<T>(load: () => Promise<T>): Once<T> {
  let value: T | undefined
  let pending: Promise<T> | undefined
  return {
    now: () => value,
    load() {
      pending ??= load().then(
        (loaded) => (value = loaded),
        (error) => {
          pending = undefined
          throw error
        },
      )
      return pending
    },
  }
}

/** The loaded value, or undefined until it is there. It stays undefined if loading fails. */
export function useOnce<T>(source: Once<T>): T | undefined {
  // Kept in an object, because a state setter would call a value that is a function or class.
  const [state, setState] = useState(() => ({ value: source.now() }))
  useEffect(() => {
    if (state.value) return
    let cancelled = false
    source.load().then(
      (value) => !cancelled && setState({ value }),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [source, state.value])
  return state.value
}
