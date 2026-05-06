import { describe, expect, it } from 'vitest'
import { isJijiBlockedHtml } from '../utils/jijiBlockDetection'

describe('marketplaceScrapingService', () => {
  it('detects Cloudflare challenge pages from Jiji as blocked scraper responses', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Just a moment...</title>
          <script src="https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1"></script>
        </head>
        <body>
          <script>window._cf_chl_opt = { cType: 'managed' }</script>
        </body>
      </html>
    `

    expect(isJijiBlockedHtml(html)).toBe(true)
  })

  it('does not treat normal listing-like HTML as blocked', () => {
    const html = `
      <html>
        <body>
          <a href="/mobile-phones/apple-iphone-13">Apple iPhone 13 128 GB</a>
          <div>₦430,000</div>
        </body>
      </html>
    `

    expect(isJijiBlockedHtml(html)).toBe(false)
  })
})
