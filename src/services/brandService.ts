// decide-api/src/services/brandService.ts
// Handles all brand data operations.
// Intentionally simple — brands are mostly static reference data.
// Called by brandController — never touches req or res directly.

import { brandQueries } from '../db/queries/brandQueries'
import { Brand } from '../types'

export const brandService = {

  // Returns all active brands.
  // Used to populate the brand picker in the assistant flow
  // and the brands browse page.
  getAllBrands: async (): Promise<Brand[]> => {
    const brands = await brandQueries.findAll()
    return brands
  },

  // Returns all active Android brands only.
  // Used in Step 2 of the assistant flow when the user picks Android.
  getAndroidBrands: async (): Promise<Brand[]> => {
    const brands = await brandQueries.findByOsType('android')
    return brands
  },

  // Returns a single brand by its slug.
  // Returns null if the brand does not exist or is inactive —
  // the controller sends the 404.
  getBrandBySlug: async (slug: string): Promise<Brand | null> => {
    const brand = await brandQueries.findBySlug(slug)
    return brand
  },
}