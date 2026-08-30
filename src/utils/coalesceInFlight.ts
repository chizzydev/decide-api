// Share overlapping reads only. Completed values and failures are never cached.
export const coalesceInFlight = <Args extends unknown[], Result>(
  keyFor: (...args: Args) => string,
  read: (...args: Args) => Promise<Result>
): ((...args: Args) => Promise<Result>) => {
  const pending = new Map<string, Promise<Result>>()

  return async (...args: Args): Promise<Result> => {
    const key = keyFor(...args)
    let work = pending.get(key)

    if (!work) {
      work = Promise.resolve().then(() => read(...args))
      pending.set(key, work)
    }

    try {
      // Callers may enrich a phone object; do not share their mutable result.
      return structuredClone(await work)
    } finally {
      if (pending.get(key) === work) pending.delete(key)
    }
  }
}
