// decide-api/src/services/emailService.ts
// Sends transactional emails via Resend.
// Handles price alerts and password resets with inline HTML templates.

import { Resend } from 'resend'
import { env } from '../config/env'
import { TriggeredAlert } from '../types'
import type { FeedbackSubmission } from '../db/queries/feedbackQueries'

const resend = new Resend(env.RESEND_API_KEY)

const formatNaira = (amount: number): string =>
  `\u20A6${amount.toLocaleString('en-NG')}`

const formatStoreName = (store: string): string =>
  store === 'jiji' ? 'Jiji marketplace' : store.charAt(0).toUpperCase() + store.slice(1)

const stripTrailingSlash = (value: string): string => value.replace(/\/+$/, '')

const ensurePasswordResetPath = (value: string): string => {
  const cleaned = stripTrailingSlash(value.trim())

  try {
    const url = new URL(cleaned)
    const normalizedPath = stripTrailingSlash(url.pathname)

    if (normalizedPath.toLowerCase().endsWith('/reset-password')) {
      return stripTrailingSlash(url.toString())
    }

    url.pathname = `${normalizedPath}/reset-password`

    return stripTrailingSlash(url.toString())
  } catch {
    return cleaned.toLowerCase().endsWith('/reset-password')
      ? cleaned
      : `${cleaned}/reset-password`
  }
}

const isLocalHttpUrl = (value: string): boolean =>
  /^https?:\/\/(localhost|127(?:\.\d+){0,2}\.\d+)(:\d+)?$/i.test(value.trim())

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const getPasswordResetBaseUrl = (): string => {
  if (env.PASSWORD_RESET_URL_BASE?.trim()) {
    return ensurePasswordResetPath(env.PASSWORD_RESET_URL_BASE)
  }

  if (isLocalHttpUrl(env.FRONTEND_URL)) {
    // Local QA should use an HTTP handoff page that can open the native app from Gmail.
    return `http://127.0.0.1:${env.PORT}/reset-password`
  }

  return ensurePasswordResetPath(env.PUBLIC_FRONTEND_URL)
}

const getPasswordResetUrl = (token: string): string => {
  const base = getPasswordResetBaseUrl()
  const separator = base.includes('?') ? '&' : '?'

  return `${base}${separator}token=${encodeURIComponent(token)}`
}

const getEmailVerificationUrl = (token: string): string =>
  `${env.PUBLIC_FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}`

const getAlertPhoneUrl = (alert: TriggeredAlert): string => {
  const slug = alert.matched_phone_slug ?? alert.phone_slug
  const base = `${env.PUBLIC_FRONTEND_URL}/phones/${slug}`

  return alert.variant_id
    ? `${base}?variant_id=${alert.variant_id}#variant-pricing`
    : base
}

const buildPriceAlertHtml = (alert: TriggeredAlert): string => {
  const storeName = formatStoreName(alert.store)
  const currentPrice = formatNaira(alert.current_price)
  const targetPrice = formatNaira(alert.target_price)
  const phoneUrl = getAlertPhoneUrl(alert)
  const storeUrl = alert.store_url ?? phoneUrl
  const manageUrl = `${env.PUBLIC_FRONTEND_URL}/alerts`
  const phoneDisplayName = alert.variant_label
    ? `${alert.matched_phone_name ?? alert.phone_name} (${alert.variant_label})`
    : alert.matched_phone_name ?? alert.phone_name
  const isNearby = alert.alert_kind === 'nearby_trusted' || alert.alert_kind === 'nearby_marketplace'
  const isMarketplace = alert.store === 'jiji'
  const eyebrow = isNearby
    ? 'Smart Nearby Alert'
    : isMarketplace
      ? 'Marketplace Alert'
      : 'Price Drop Alert'
  const movementNote = isNearby
    ? 'Decide is sending this because this nearby option appeared or moved after your alert was set.'
    : isMarketplace
      ? 'Decide is sending this because a Jiji lead matched your alert after your marketplace watch was enabled.'
      : 'Decide is sending this because a tracked store price matched your alert.'
  const actionLabel = isMarketplace ? 'Open marketplace lead' : `Check on ${storeName}`

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Price Drop Alert - ${escapeHtml(phoneDisplayName)}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:40px auto;">
        <tr>
          <td style="background-color:#FFFFFF;border:1px solid #E2E8F0;border-bottom:none;border-radius:20px 20px 0 0;padding:28px 32px;">
            <p style="margin:0;font-size:22px;font-weight:800;color:#0F172A;letter-spacing:-0.02em;">
              deci<span style="color:#14B8A6;">de</span>
            </p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#FFFFFF;border-left:1px solid #E2E8F0;border-right:1px solid #E2E8F0;padding:32px;">
            <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#0D9488;">
              ${escapeHtml(eyebrow)}
            </p>
            <h1 style="margin:0 0 16px 0;font-size:24px;font-weight:800;color:#0F172A;line-height:1.2;letter-spacing:-0.02em;">
              ${escapeHtml(alert.verdict_label)}: ${escapeHtml(phoneDisplayName)} is now ${currentPrice}
            </h1>
            <p style="margin:0 0 28px 0;font-size:15px;color:#334155;line-height:1.6;">
              ${escapeHtml(alert.verdict_note)}
              <br><br>
              ${escapeHtml(movementNote)}
              <br><br>
              ${escapeHtml(storeName)} now has this phone at ${currentPrice},
              ${
                alert.current_price <= alert.target_price
                  ? `which is at or below your target of ${targetPrice}.`
                  : `which is close to your target of ${targetPrice}.`
              }
              ${
                alert.store === 'jiji'
                  ? ' This is a marketplace lead, not a trusted retail-store price, so inspect the seller and phone before paying.'
                  : ''
              }
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F0FDFA;border:1px solid #99F6E4;border-radius:16px;margin-bottom:28px;">
              <tr>
                <td style="padding:20px 24px;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#64748B;padding-bottom:4px;">Your target price</td>
                      <td style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#64748B;padding-bottom:4px;text-align:right;">Current price on ${escapeHtml(storeName)}</td>
                    </tr>
                    <tr>
                      <td style="font-size:22px;font-weight:800;color:#0F172A;">${targetPrice}</td>
                      <td style="font-size:22px;font-weight:800;color:#0D9488;text-align:right;">${currentPrice}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <a href="${escapeHtml(storeUrl)}" style="display:block;background-color:#14B8A6;color:#FFFFFF;text-decoration:none;text-align:center;font-size:15px;font-weight:800;padding:16px 24px;border-radius:14px;margin-bottom:16px;letter-spacing:0.01em;">
              ${escapeHtml(actionLabel)} ->
            </a>
            <a href="${escapeHtml(phoneUrl)}" style="display:block;text-align:center;font-size:13px;color:#0D9488;text-decoration:none;margin-bottom:28px;font-weight:700;">
              View full specs and other stores on Decide
            </a>
            <hr style="border:none;border-top:1px solid #E2E8F0;margin:0 0 20px 0;">
            <p style="margin:0;font-size:12px;color:#64748B;line-height:1.6;">
              You set this alert on Decide. Prices can change quickly -
              we recommend buying soon if you are ready.
              <a href="${escapeHtml(manageUrl)}" style="color:#0D9488;font-weight:700;">Manage your alerts</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#ECFEFF;border:1px solid #E2E8F0;border-top:none;border-radius:0 0 20px 20px;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#64748B;">Decide - Nigeria's smartest phone advisor</p>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `
}

const buildPriceAlertText = (alert: TriggeredAlert): string => {
  const storeName = formatStoreName(alert.store)
  const currentPrice = formatNaira(alert.current_price)
  const targetPrice = formatNaira(alert.target_price)
  const phoneUrl = getAlertPhoneUrl(alert)
  const storeUrl = alert.store_url ?? phoneUrl
  const phoneDisplayName = alert.variant_label
    ? `${alert.matched_phone_name ?? alert.phone_name} (${alert.variant_label})`
    : alert.matched_phone_name ?? alert.phone_name
  const headline =
    alert.alert_kind === 'nearby_trusted' || alert.alert_kind === 'nearby_marketplace'
      ? 'Smart Nearby Alert'
      : alert.store === 'jiji'
        ? 'Marketplace Alert'
        : 'Price Drop Alert'
  const movementNote =
    alert.alert_kind === 'nearby_trusted' || alert.alert_kind === 'nearby_marketplace'
      ? 'Decide is sending this because this nearby option appeared or moved after your alert was set.'
      : alert.store === 'jiji'
        ? 'Decide is sending this because a Jiji lead matched your alert after your marketplace watch was enabled.'
        : 'Decide is sending this because a tracked store price matched your alert.'

  return `
${headline} - Decide

${alert.verdict_label}: ${phoneDisplayName} is now ${currentPrice} on ${storeName}.
${alert.verdict_note}
${movementNote}
${alert.store === 'jiji' ? 'This is a marketplace lead, not a trusted retail-store price. Inspect the seller and phone before paying.' : ''}

Your target price: ${targetPrice}
Current price: ${currentPrice}
Store: ${storeName}

Buy now: ${storeUrl}
View on Decide: ${phoneUrl}

Manage your alerts: ${env.PUBLIC_FRONTEND_URL}/alerts

You set this alert on Decide - Nigeria's smartest phone advisor.
  `.trim()
}

const buildPasswordResetHtml = (name: string, token: string): string => {
  const resetUrl = getPasswordResetUrl(token)
  const firstName = name.split(' ')[0] || 'there'

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset your password - Decide</title>
</head>
<body style="margin:0;padding:24px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
    <tr>
      <td style="padding:0 0 16px 0;">
        <p style="margin:0;font-size:28px;font-weight:800;color:#0F172A;letter-spacing:-0.03em;">
          deci<span style="color:#14B8A6;">de</span>
        </p>
      </td>
    </tr>
    <tr>
      <td style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:24px;padding:32px;">
        <p style="margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#0D9488;">Password Reset</p>
        <h1 style="margin:0 0 14px;font-size:28px;font-weight:800;color:#0F172A;line-height:1.2;letter-spacing:-0.03em;">
          Hi ${escapeHtml(firstName)}, reset your password
        </h1>
        <p style="margin:0 0 18px;font-size:15px;color:#334155;line-height:1.7;">
          We received a request to reset the password for your Decide account.
          Open the button below to continue in Decide and choose a new password.
        </p>
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#ECFEFF;border:1px solid #99F6E4;border-radius:16px;margin:0 0 24px 0;">
          <tr>
            <td style="padding:18px 20px;">
              <p style="margin:0 0 6px 0;font-size:13px;font-weight:800;color:#0D9488;">Security note</p>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#334155;">
                This reset link expires in 1 hour and should only be used on a device you trust.
              </p>
            </td>
          </tr>
        </table>
        <a href="${escapeHtml(resetUrl)}" style="display:block;background:#14B8A6;color:#FFFFFF;text-decoration:none;text-align:center;font-size:16px;font-weight:800;padding:16px 24px;border-radius:14px;margin-bottom:16px;">
          Open reset screen
        </a>
        <p style="margin:0 0 24px 0;font-size:13px;color:#475569;line-height:1.6;">
          If the button does not open Decide, copy and open this link in your phone browser:<br>
          <a href="${escapeHtml(resetUrl)}" style="color:#0D9488;text-decoration:none;word-break:break-all;">${escapeHtml(resetUrl)}</a>
        </p>
        <hr style="border:none;border-top:1px solid #E2E8F0;margin:0 0 18px;">
        <p style="margin:0;font-size:12px;color:#64748B;line-height:1.7;">
          If you did not request this, you can safely ignore this email and your password will stay the same.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 4px 0 4px;text-align:center;">
        <p style="margin:0;font-size:11px;color:#94A3B8;">Decide · Nigeria's smartest phone advisor</p>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim()
}

const buildPasswordResetText = (name: string, token: string): string => {
  const resetUrl = getPasswordResetUrl(token)
  const firstName = name.split(' ')[0] || 'there'

  return `
Password Reset - Decide

Hi ${firstName},

Open this link to reset your Decide password: ${resetUrl}

This link expires in 1 hour.

If the button in the email does not open the app, paste this link into your phone browser.

If you did not request this, you can safely ignore this email and your password will stay the same.

- Decide · Nigeria's smartest phone advisor
  `.trim()
}

const buildEmailVerificationHtml = (name: string, token: string): string => {
  const verifyUrl = getEmailVerificationUrl(token)
  const firstName = name.split(' ')[0] || 'there'

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your email - Decide</title>
</head>
<body style="margin:0;padding:24px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
    <tr>
      <td style="padding:0 0 16px 0;">
        <p style="margin:0;font-size:28px;font-weight:800;color:#0F172A;letter-spacing:-0.03em;">
          deci<span style="color:#14B8A6;">de</span>
        </p>
      </td>
    </tr>
    <tr>
      <td style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:24px;padding:32px;">
        <p style="margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#0D9488;">Email verification</p>
        <h1 style="margin:0 0 14px;font-size:28px;font-weight:800;color:#0F172A;line-height:1.2;letter-spacing:-0.03em;">
          Hi ${escapeHtml(firstName)}, verify your Decide account
        </h1>
        <p style="margin:0 0 18px;font-size:15px;color:#334155;line-height:1.7;">
          Thanks for creating a Decide account. Verify this email before signing in so we can protect your alerts, saved phones, and account activity.
        </p>
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#ECFEFF;border:1px solid #99F6E4;border-radius:16px;margin:0 0 24px 0;">
          <tr>
            <td style="padding:18px 20px;">
              <p style="margin:0 0 6px 0;font-size:13px;font-weight:800;color:#0D9488;">Security note</p>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#334155;">
                This verification link expires in 24 hours. If you did not create this account, you can ignore this email.
              </p>
            </td>
          </tr>
        </table>
        <a href="${escapeHtml(verifyUrl)}" style="display:block;background:#14B8A6;color:#FFFFFF;text-decoration:none;text-align:center;font-size:16px;font-weight:800;padding:16px 24px;border-radius:14px;margin-bottom:16px;">
          Verify email
        </a>
        <p style="margin:0 0 24px 0;font-size:13px;color:#475569;line-height:1.6;">
          If the button does not work, copy and open this link:<br>
          <a href="${escapeHtml(verifyUrl)}" style="color:#0D9488;text-decoration:none;word-break:break-all;">${escapeHtml(verifyUrl)}</a>
        </p>
        <hr style="border:none;border-top:1px solid #E2E8F0;margin:0 0 18px;">
        <p style="margin:0;font-size:12px;color:#64748B;line-height:1.7;">
          Decide does not sell phones directly. We help you compare Nigerian phone prices before you pay elsewhere.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 4px 0 4px;text-align:center;">
        <p style="margin:0;font-size:11px;color:#94A3B8;">Decide - Nigeria's phone buying intelligence</p>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim()
}

const buildEmailVerificationText = (name: string, token: string): string => {
  const verifyUrl = getEmailVerificationUrl(token)
  const firstName = name.split(' ')[0] || 'there'

  return `
Email Verification - Decide

Hi ${firstName},

Thanks for creating a Decide account. Verify this email before signing in:

${verifyUrl}

This verification link expires in 24 hours.

If you did not create this account, you can safely ignore this email.

- Decide - Nigeria's phone buying intelligence
  `.trim()
}

export const emailService = {
  getReceivedEmailContent: async (emailId: string) => {
    const { data, error } = await resend.emails.receiving.get(emailId)

    if (error || !data) {
      throw new Error(
        `Resend failed to load received email ${emailId}: ${error?.message ?? 'No email data returned'}`
      )
    }

    return data
  },

  sendPriceAlert: async (alert: TriggeredAlert): Promise<void> => {
    const phoneDisplayName = alert.variant_label
      ? `${alert.matched_phone_name ?? alert.phone_name} (${alert.variant_label})`
      : alert.matched_phone_name ?? alert.phone_name

    const isNearby =
      alert.alert_kind === 'nearby_trusted' || alert.alert_kind === 'nearby_marketplace'
    const subjectPrefix = isNearby
      ? 'Worth checking near your alert'
      : alert.store === 'jiji'
        ? 'Jiji lead for your alert'
        : 'Price alert'

    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: alert.email,
      subject: `${subjectPrefix}: ${phoneDisplayName} is now ${formatNaira(alert.current_price)} on ${formatStoreName(alert.store)}`,
      html: buildPriceAlertHtml(alert),
      text: buildPriceAlertText(alert),
    })

    if (error) {
      throw new Error(`Resend failed to send alert ${alert.alert_id}: ${error.message}`)
    }
  },

  sendPasswordReset: async ({
    to,
    name,
    token,
  }: {
    to: string
    name: string
    token: string
  }): Promise<void> => {
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: 'Reset your Decide password',
      html: buildPasswordResetHtml(name, token),
      text: buildPasswordResetText(name, token),
    })

    if (error) {
      throw new Error(`Resend failed to send password reset to ${to}: ${error.message}`)
    }
  },

  sendEmailVerification: async ({
    to,
    name,
    token,
  }: {
    to: string
    name: string
    token: string
  }): Promise<void> => {
    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: 'Verify your Decide email',
      html: buildEmailVerificationHtml(name, token),
      text: buildEmailVerificationText(name, token),
    })

    if (error) {
      throw new Error(`Resend failed to send verification email to ${to}: ${error.message}`)
    }
  },

  sendFeedbackSubmission: async ({
    to,
    submission,
    userAgent,
  }: {
    to: string
    submission: FeedbackSubmission
    userAgent: string | null
  }): Promise<void> => {
    const categoryLabel = submission.category.replace(/_/g, ' ')
    const contact = submission.contact || submission.user_email || 'Anonymous'
    const pageUrl = submission.page_url || 'Not captured'

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Decide feedback</title>
</head>
<body style="margin:0;padding:24px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;margin:0 auto;">
    <tr>
      <td style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:24px;">
        <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#0D9488;">Decide feedback</p>
        <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:800;color:#0F172A;line-height:1.25;">
          ${escapeHtml(categoryLabel)}
        </h1>
        <p style="margin:0 0 6px 0;font-size:13px;color:#334155;"><strong>Contact:</strong> ${escapeHtml(contact)}</p>
        <p style="margin:0 0 6px 0;font-size:13px;color:#334155;"><strong>Page:</strong> ${escapeHtml(pageUrl)}</p>
        <p style="margin:0 0 18px 0;font-size:13px;color:#334155;"><strong>User agent:</strong> ${escapeHtml(userAgent || 'Not captured')}</p>
        <pre style="white-space:pre-wrap;font-size:14px;line-height:1.7;color:#334155;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px;">${escapeHtml(submission.message)}</pre>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim()

    const text = `
New Decide feedback

Category: ${categoryLabel}
Contact: ${contact}
Page: ${pageUrl}
User agent: ${userAgent || 'Not captured'}

${submission.message}
    `.trim()

    const { error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: `[Decide Feedback] ${categoryLabel}`,
      html,
      text,
      replyTo: submission.contact || submission.user_email || undefined,
    })

    if (error) {
      throw new Error(`Resend failed to send feedback notification: ${error.message}`)
    }
  },

  forwardSupportInboxMessage: async ({
    receivedEmailId,
    forwardTo,
    originalFrom,
    originalTo,
    subject,
    textBody,
    htmlBody,
  }: {
    receivedEmailId: string
    forwardTo: string
    originalFrom: string
    originalTo: string
    subject: string
    textBody: string
    htmlBody: string | null
  }): Promise<void> => {
    const safeSubject = subject.trim() || '(No subject)'
    const supportSubject = `[Decide Support Inbox] ${safeSubject}`

    const fallbackHtmlBody = `
      <pre style="white-space:pre-wrap;font-size:13px;line-height:1.6;color:#334155;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px;">${escapeHtml(textBody || '(No body text)')}</pre>
    `

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(supportSubject)}</title>
</head>
<body style="margin:0;padding:24px 16px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;margin:0 auto;">
    <tr>
      <td style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:24px;">
        <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#0D9488;">Forwarded support message</p>
        <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:800;color:#0F172A;line-height:1.25;">
          ${escapeHtml(safeSubject)}
        </h1>
        <p style="margin:0 0 6px 0;font-size:13px;color:#334155;"><strong>From:</strong> ${escapeHtml(originalFrom)}</p>
        <p style="margin:0 0 18px 0;font-size:13px;color:#334155;"><strong>To:</strong> ${escapeHtml(originalTo)}</p>
        ${htmlBody?.trim() ? htmlBody : fallbackHtmlBody}
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim()

    const text = `
Forwarded support message

Subject: ${safeSubject}
From: ${originalFrom}
To: ${originalTo}

${textBody || '(No body text)'}
    `.trim()

    const { error } = await resend.emails.send(
      {
        from: env.EMAIL_FROM,
        to: forwardTo,
        subject: supportSubject,
        html,
        text,
        replyTo: originalFrom,
      },
      { idempotencyKey: `support-forward/${receivedEmailId}` }
    )

    if (error) {
      throw new Error(
        `Resend failed to forward support inbox message to ${forwardTo}: ${error.message}`
      )
    }
  },
}
