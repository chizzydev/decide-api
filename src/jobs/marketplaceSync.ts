import { marketplaceScrapingService } from '../services/marketplaceScrapingService'

export const runMarketplaceSync = async (): Promise<void> => {
  await marketplaceScrapingService.syncAllJijiOffers()
}

export const runMarketplaceSyncForPhones = async (
  phones: Array<{ id: number; name: string }>
) => marketplaceScrapingService.syncAllJijiOffers(phones)
