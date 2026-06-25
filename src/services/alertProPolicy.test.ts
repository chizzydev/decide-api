import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { alertPolicy } from '../config/alertPolicy'

const readSource = (relativePath: string): string =>
  readFileSync(join(process.cwd(), relativePath), 'utf8')

describe('Alert Pro policy', () => {
  it('keeps Free exact and trusted while Pro unlocks Smart Nearby and Jiji', () => {
    const free = alertPolicy.getEntitlement('free')
    const premium = alertPolicy.getEntitlement('premium')

    expect(free.max_active_alerts).toBe(1)
    expect(free.marketplace_alerts_enabled).toBe(false)
    expect(free.smart_nearby_alerts_enabled).toBe(false)

    expect(premium.max_active_alerts).toBe(10)
    expect(premium.marketplace_alerts_enabled).toBe(true)
    expect(premium.smart_nearby_alerts_enabled).toBe(true)
    expect(premium.default_max_above_target_percent).toBe(15)
    expect(premium.max_smart_notifications_per_alert_per_week).toBe(3)
  })

  it('keeps Smart Nearby and marketplace notification history idempotent', () => {
    const querySource = readSource('src/db/queries/alertQueries.ts')
    const migrationSource = readSource(
      'src/db/migrations/021_alert_pro_smart_nearby.sql'
    )

    expect(querySource).toContain('findSmartTriggerable')
    expect(querySource).toContain("ent.plan = 'premium'")
    expect(querySource).toContain('a.nearby_deals_enabled = true')
    expect(querySource).toContain('a.marketplace_alerts_enabled = true')
    expect(querySource).toContain("an.created_at >= NOW() - INTERVAL '7 days'")
    expect(querySource).toContain('ON CONFLICT (notification_key) DO NOTHING')
    expect(migrationSource).toContain('alert_notifications')
    expect(migrationSource).toContain('notification_key TEXT NOT NULL')
  })

  it('only sends Smart Nearby alerts for post-alert movement and limits noisy batches', () => {
    const querySource = readSource('src/db/queries/alertQueries.ts')
    const serviceSource = readSource('src/services/alertService.ts')

    expect(querySource).toContain('latest_price.scraped_at > a.created_at')
    expect(querySource).toContain('latest_price.price_ngn < previous_price.price_ngn')
    expect(querySource).toContain('mo.scraped_at > a.created_at')
    expect(querySource).toContain('ROW_NUMBER() OVER')
    expect(querySource).toContain('WHERE alert_rank = 1')
    expect(querySource).toContain('Worth checking nearby')

    expect(serviceSource).toContain(
      'MAX_NEARBY_ALERT_EMAILS_PER_RECIPIENT_PER_CHECK = 2'
    )
    expect(serviceSource).toContain('alerts.nearby_deferred')
  })

  it('does not mix Jiji into trusted exact alert matching', () => {
    const querySource = readSource('src/db/queries/alertQueries.ts')
    const exactQuery = querySource.slice(
      querySource.indexOf('findTriggerable'),
      querySource.indexOf('findSmartTriggerable')
    )

    expect(exactQuery).toContain("pr.store IN ('jumia', 'slot')")
    expect(exactQuery).toContain('pr.in_stock = true')
    expect(exactQuery).toContain("a.store IS DISTINCT FROM 'jiji'")
    expect(exactQuery).toContain("CASE WHEN pr.store = 'jiji' THEN 'exact_marketplace'")
    expect(exactQuery).not.toContain(
      "AND a.store IS DISTINCT FROM 'jiji'\n         AND p.is_active = true"
    )
  })

  it('marks exact Jiji alerts as triggered after their notification is sent', () => {
    const serviceSource = readSource('src/services/alertService.ts')

    expect(serviceSource).toContain(
      "alert.alert_kind === 'exact_marketplace'"
    )
    expect(serviceSource.indexOf('markNotificationSent')).toBeLessThan(
      serviceSource.indexOf('markTriggered')
    )
  })
})
