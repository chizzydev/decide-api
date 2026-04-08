// decide-api/src/services/phoneDataService.ts
// Fetches phone specs from the GSMArena RapidAPI endpoint
// and upserts them into the phones table.
// Called exclusively by the dataSync cron job — never by controllers.
// Any phone in our catalogue whose source_id matches a GSMArena device ID
// gets its specs refreshed automatically every Sunday.

import axios from 'axios'
import pool from '../config/db'
//import { phoneQueries } from '../db/queries/phoneQueries'
import { logger } from '../utils/logger'
import { env } from '../config/env'

// Shape returned by the GSMArena RapidAPI for a single device
interface GSMArenaDevice {
  id: string
  name: string
  brand: string
  specs: {
    display?: { size?: string; type?: string; resolution?: string }
    platform?: { chipset?: string; cpu?: string; gpu?: string }
    memory?: { ram?: string; storage?: string }
    main_camera?: { main?: string; setup?: string; video?: string }
    selfie_camera?: { main?: string }
    battery?: { capacity?: string; charging?: string }
    body?: { weight?: string; build?: string; ip?: string }
    network?: { technology?: string }
    comms?: { nfc?: string }
    misc?: { os?: string }
  }
}

// Result summary returned to the cron job for logging
interface SyncResult {
  updated: number
  added: number
  failed: number
}

// Safely parse an integer from a string like "6.6 inches" → 6
// Returns null if parsing fails
const parseIntSafe = (value: string | undefined): number | null => {
  if (!value) return null
  const parsed = parseInt(value, 10)
  return Number.isNaN(parsed) ? null : parsed
}

// Safely parse a float from a string like "6.6 inches" → 6.6
const parseFloatSafe = (value: string | undefined): number | null => {
  if (!value) return null
  const parsed = parseFloat(value)
  return Number.isNaN(parsed) ? null : parsed
}

// Extracts a megapixel count from strings like "50 MP" or "50MP" → 50
const parseMp = (value: string | undefined): number | null => {
  if (!value) return null
  const match = value.match(/(\d+)\s*MP/i)
  return match ? parseInt(match[1], 10) : null
}

// Extracts wattage from strings like "25W" or "25 watts" → 25
const parseWatts = (value: string | undefined): number | null => {
  if (!value) return null
  const match = value.match(/(\d+)\s*W/i)
  return match ? parseInt(match[1], 10) : null
}

// Extracts mAh from strings like "5000 mAh" → 5000
const parseMah = (value: string | undefined): number | null => {
  if (!value) return null
  const match = value.match(/(\d+)\s*mAh/i)
  return match ? parseInt(match[1], 10) : null
}

// Extracts refresh rate from strings like "120Hz" or "144 Hz" → 120
const parseRefreshRate = (value: string | undefined): number | null => {
  if (!value) return null
  const match = value.match(/(\d+)\s*Hz/i)
  return match ? parseInt(match[1], 10) : null
}

export const phoneDataService = {
  // Fetches fresh specs for all phones in our catalogue that have a source_id.
  // Upserts each one — updates if it exists, skips gracefully if not found.
  syncAllPhones: async (): Promise<SyncResult> => {
    const result: SyncResult = { updated: 0, added: 0, failed: 0 }

    // Get all active phones that have a GSMArena source_id set
    const phonesResult = await pool.query<{ id: number; source_id: string; slug: string }>(
      `SELECT id, source_id, slug
       FROM phones
       WHERE is_active = true
         AND source_id IS NOT NULL
       ORDER BY id ASC`
    )

    const phones = phonesResult.rows

    if (phones.length === 0) {
      logger.info('[phoneDataService] No phones with source_id found. Skipping sync.')
      return result
    }

    logger.info(`[phoneDataService] Syncing specs for ${phones.length} phones...`)

    for (const phone of phones) {
      try {
        const device = await phoneDataService.fetchDeviceById(phone.source_id)

        if (!device) {
          logger.warn(
            `[phoneDataService] Device not found on GSMArena: ${phone.source_id} (${phone.slug})`
          )
          result.failed++
          continue
        }

        await phoneDataService.upsertPhoneSpecs(phone.id, device)
        result.updated++

        logger.debug(`[phoneDataService] Updated specs for: ${phone.slug}`)
      } catch (err) {
        logger.error(
          `[phoneDataService] Failed to sync phone ID ${phone.id} (${phone.slug}):`,
          err
        )
        result.failed++
      }
    }

    return result
  },

  // Fetches a single device's specs from the GSMArena RapidAPI
  fetchDeviceById: async (deviceId: string): Promise<GSMArenaDevice | null> => {
    try {
      const response = await axios.get(
        `https://gsmarena-database.p.rapidapi.com/gsmarena/search_by_id.php`,
        {
          params: { id: deviceId },
          headers: {
            //'X-RapidAPI-Key': env.GSMARENA_API_KEY,
            'X-RapidAPI-Host': 'gsmarena-database.p.rapidapi.com',
          },
          timeout: 10000, // 10 second timeout per request
        }
      )

      return response.data ?? null
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        return null
      }
      throw err
    }
  },

  // Maps GSMArena device data to our phones table columns and upserts
  upsertPhoneSpecs: async (
    phoneId: number,
    device: GSMArenaDevice
  ): Promise<void> => {
    const specs = device.specs

    // Parse display
    const displaySize = parseFloatSafe(specs.display?.size)
    const displayType = specs.display?.type ?? null
    const displayRes = specs.display?.resolution ?? null
    const refreshRate = parseRefreshRate(specs.display?.type)

    // Parse platform
    const chipset = specs.platform?.chipset ?? null
    const cpuDesc = specs.platform?.cpu ?? null
    const gpu = specs.platform?.gpu ?? null

    // Parse memory
    const ramGb = parseIntSafe(specs.memory?.ram)
    const storageGb = parseIntSafe(specs.memory?.storage)

    // Parse camera
    const mainCameraMp = parseMp(specs.main_camera?.main)
    const cameraSetup = specs.main_camera?.setup ?? null
    const has4kVideo = (specs.main_camera?.video ?? '').includes('4K')
    const selfieMp = parseMp(specs.selfie_camera?.main)

    // Parse battery
    const batteryMah = parseMah(specs.battery?.capacity)
    const chargingW = parseWatts(specs.battery?.charging)
    const hasWireless = (specs.battery?.charging ?? '').toLowerCase().includes('wireless')

    // Parse body
    const weightGrams = parseIntSafe(specs.body?.weight)
    const buildMaterial = specs.body?.build ?? null
    const ipRating = specs.body?.ip ?? null
    const hasIpRating = ipRating !== null

    // Parse connectivity
    const has5g = (specs.network?.technology ?? '').includes('5G')
    const hasNfc = (specs.comms?.nfc ?? '').toLowerCase().includes('yes')

    // Parse OS version
    const osVersion = specs.misc?.os ?? null

    await pool.query(
      `UPDATE phones SET
         display_size_inches    = $1,
         display_type           = $2,
         display_resolution     = $3,
         refresh_rate_hz        = $4,
         chipset                = $5,
         cpu_description        = $6,
         gpu                    = $7,
         ram_gb                 = $8,
         storage_gb             = $9,
         main_camera_mp         = $10,
         camera_setup           = $11,
         has_4k_video           = $12,
         selfie_camera_mp       = $13,
         battery_mah            = $14,
         charging_speed_w       = $15,
         has_wireless_charging  = $16,
         weight_grams           = $17,
         build_material         = $18,
         ip_rating              = $19,
         has_ip_rating          = $20,
         has_5g                 = $21,
         has_nfc                = $22,
         os_version             = $23,
         updated_at             = NOW()
       WHERE id = $24`,
      [
        displaySize,
        displayType,
        displayRes,
        refreshRate,
        chipset,
        cpuDesc,
        gpu,
        ramGb,
        storageGb,
        mainCameraMp,
        cameraSetup,
        has4kVideo,
        selfieMp,
        batteryMah,
        chargingW,
        hasWireless,
        weightGrams,
        buildMaterial,
        ipRating,
        hasIpRating,
        has5g,
        hasNfc,
        osVersion,
        phoneId,
      ]
    )
  },
}