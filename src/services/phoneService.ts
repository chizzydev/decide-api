// decide-api/src/services/phoneService.ts
// Handles all phone data operations.
// Called by phoneController — never touches req or res directly.

import { phoneQueries, PhoneListRow } from '../db/queries/phoneQueries'
import {
  PhoneDetail,
  PhoneFilters,
} from '../types'

export const phoneService = {

  // Returns a paginated, filtered list of phones.
  // Each result includes current prices per store and tags —
  // populated inline by findAll via lateral subqueries.
  getPhones: async (filters: PhoneFilters): Promise<PhoneListRow[]> => {
    return phoneQueries.findAll(filters)
  },

  // Returns the full detail of a single phone by its slug.
  // Includes current prices across all stores and tags.
  // Returns null if the phone does not exist or is inactive —
  // the controller decides whether to send a 404.
  getPhoneBySlug: async (slug: string): Promise<PhoneDetail | null> => {
    return phoneQueries.findBySlug(slug)
  },

  // Returns phones by OS type.
  getPhonesByOs: async (
    os_type: 'android' | 'ios',
    limit?: number,
    offset?: number
  ): Promise<PhoneListRow[]> => {
    return phoneQueries.findAll({
      os_type,
      limit: limit ?? 20,
      offset: offset ?? 0,
    })
  },

  // Returns phones filtered by brand slug.
  getPhonesByBrand: async (
    brand_slug: string,
    limit?: number,
    offset?: number
  ): Promise<PhoneListRow[]> => {
    return phoneQueries.findAll({
      brand_slug,
      limit: limit ?? 20,
      offset: offset ?? 0,
    })
  },

  // Returns phones whose name matches the search term.
  // Used by the global search bar and the compare phone search.
  searchPhones: async (
    search: string,
    limit?: number
  ): Promise<PhoneListRow[]> => {
    const trimmed = search.trim()
    if (!trimmed) return []

    return phoneQueries.findAll({
      search: trimmed,
      limit: limit ?? 10,
    })
  },

  // Returns featured phones only.
  // Used on the landing page and the top of the browse page.
  getFeaturedPhones: async (): Promise<PhoneListRow[]> => {
    return phoneQueries.findAll({
      is_featured: true,
      limit: 6,
    })
  },
}