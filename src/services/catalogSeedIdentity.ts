const normalizeIdentityValue = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const stripLeadingBrandIdentity = (
  brandSlug: string,
  normalizedName: string
): string => {
  const normalizedBrand = normalizeIdentityValue(brandSlug.replace(/-/g, ' '))

  if (!normalizedBrand.length) {
    return normalizedName
  }

  const brandPrefix = `${normalizedBrand} `
  return normalizedName.startsWith(brandPrefix)
    ? normalizedName.slice(brandPrefix.length)
    : normalizedName
}

export const normalizeCatalogSeedNameIdentity = (
  brandSlug: string,
  name: string
): string => stripLeadingBrandIdentity(brandSlug, normalizeIdentityValue(name))

export const buildCatalogSeedLookupKey = (
  brandSlug: string,
  name: string
): string =>
  `${brandSlug.trim().toLowerCase()}::${normalizeCatalogSeedNameIdentity(
    brandSlug,
    name
  )}`

const CATALOG_SEED_NAME_ALIAS_MAP = new Map<string, string[]>([
  [buildCatalogSeedLookupKey('apple', 'iPhone SE (3rd Gen)'), ['iPhone SE (2022)']],
  [buildCatalogSeedLookupKey('apple', 'iPhone Air'), ['iPhone 17 Air']],
  [buildCatalogSeedLookupKey('itel', 'Itel S26 Ultra'), ['Itel Super 26 Ultra']],
])

const getCatalogSeedNameAliases = (
  brandSlug: string,
  name: string
): string[] => CATALOG_SEED_NAME_ALIAS_MAP.get(buildCatalogSeedLookupKey(brandSlug, name)) ?? []

export const buildCatalogSeedLookupMap = <T extends { brand_slug: string; name: string }>(
  rows: readonly T[]
): Map<string, T> => {
  const map = new Map<string, T>()

  for (const row of rows) {
    const key = buildCatalogSeedLookupKey(row.brand_slug, row.name)
    if (!map.has(key)) {
      map.set(key, row)
    }

     for (const alias of getCatalogSeedNameAliases(row.brand_slug, row.name)) {
      const aliasKey = buildCatalogSeedLookupKey(row.brand_slug, alias)
      if (!map.has(aliasKey)) {
        map.set(aliasKey, row)
      }
    }
  }

  return map
}
