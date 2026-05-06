export const isJijiBlockedHtml = (html: string): boolean => {
  const normalized = html.toLowerCase()

  return (
    normalized.includes('just a moment') &&
    normalized.includes('challenges.cloudflare.com') &&
    normalized.includes('cf_chl')
  )
}
