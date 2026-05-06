const baseUrl = process.env.LOAD_TEST_BASE_URL ?? 'http://localhost:3001/api/v1'
const concurrency = Number(process.env.LOAD_TEST_CONCURRENCY ?? 4)
const rounds = Number(process.env.LOAD_TEST_ROUNDS ?? 10)

const routes = [
  '/phones?limit=48',
  '/phones?brand_slug=tecno&limit=48',
  '/phones/tecno-spark-40-pro-plus',
  '/brands',
  '/market/deals/radar?limit=20',
  '/market/marketplace-leads?limit=12',
  '/compare/iphone-15-pro/vs/iphone-15-pro-max',
]

const timings = []
let errors = 0

const percentile = (values, p) => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
}

const requestRoute = async (route) => {
  const started = performance.now()
  try {
    const response = await fetch(`${baseUrl}${route}`)
    const elapsed = performance.now() - started
    timings.push(elapsed)

    if (!response.ok) {
      errors += 1
      console.error(`${response.status} ${route}`)
    }

    await response.arrayBuffer()
  } catch (error) {
    errors += 1
    console.error(`ERR ${route}: ${error.message}`)
  }
}

const jobs = []

for (let i = 0; i < rounds; i += 1) {
  for (const route of routes) {
    jobs.push(() => requestRoute(route))
  }
}

for (let i = 0; i < jobs.length; i += concurrency) {
  await Promise.all(jobs.slice(i, i + concurrency).map((job) => job()))
}

const total = timings.length

console.log(JSON.stringify({
  baseUrl,
  routes: routes.length,
  requests: total,
  errors,
  p50_ms: Math.round(percentile(timings, 50)),
  p95_ms: Math.round(percentile(timings, 95)),
  max_ms: Math.round(Math.max(0, ...timings)),
}, null, 2))
