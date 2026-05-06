import { Request, Response } from 'express'
import { getRecommendations } from '../services/recommendService'
import { analyzePhone } from '../services/analyzeService'
import { compareService } from '../services/compareService'
import { extractAgentIntent } from '../services/agentIntentService'
import {
  mapToRecommendInput,
  mapToAnalyzeInput,
  mapToCompareInput,
} from '../services/agentMapper'
import {
  phoneQueries,
  PhoneResolutionResult,
} from '../db/queries/phoneQueries'
import { AgentInput } from '../validators/agentValidator'
import { sendSuccess } from '../utils/apiResponse'
import { AppError } from '../utils/AppError'
import { env } from '../config/env'
import { formatAgentPresentation } from '../services/agentPresentation/formatAgentPresentation'
import { renderAgentPresentationText } from '../services/agentPresentation/renderAgentPresentationText'
import { CurrentPrice, PhoneDetail } from '../types'

const isDevelopment = env.NODE_ENV !== 'production'

const formatNaira = (amount: number): string =>
  `₦${amount.toLocaleString('en-NG')}`

const sortPricesAsc = (prices?: CurrentPrice[]): CurrentPrice[] =>
  [...(prices ?? [])].sort((a, b) => a.price_ngn - b.price_ngn)

const getLowestPrice = (prices?: CurrentPrice[]): number | null => {
  if (!prices || prices.length === 0) return null
  return Math.min(...prices.map((price) => price.price_ngn))
}

const buildPriceText = (phone: PhoneDetail): string => {
  const sortedPrices = sortPricesAsc(phone.prices)
  const lowestPrice = getLowestPrice(sortedPrices)

  if (sortedPrices.length === 0 || lowestPrice === null) {
    return `I found ${phone.name}, but I do not have a current verified price for it right now.`
  }

  const lines = [
    `${phone.name} currently starts from ${formatNaira(lowestPrice)} in Nigeria.`,
    '',
    'Available prices:',
    ...sortedPrices.map(
      (price) =>
        `• ${price.store}: ${formatNaira(price.price_ngn)}${price.in_stock ? '' : ' (out of stock)'}`
    ),
  ]

  return lines.join('\n')
}

const buildAmbiguousResponse = (
  resolution: Extract<PhoneResolutionResult, { status: 'ambiguous' }>,
  sourceMode: 'lookup' | 'analyze' | 'price' | 'compare',
  context?: {
    target?: 'phone_a' | 'phone_b'
    phone_a?: string
    phone_b?: string
  }
) => ({
  success: true,
  message: `I found multiple close matches for "${resolution.query}". Please choose one.`,
  data: {
    mode: 'ambiguous',
    source_mode: sourceMode,
    query: resolution.query,
    ...context,
    candidates: resolution.candidates.map((candidate) => ({
      id: candidate.id,
      name: candidate.name,
      slug: candidate.slug,
      brand_name: candidate.brand_name,
    })),
  },
})

const handleSinglePhoneResolution = async (
  rawName: string,
  res: Response,
  sourceMode: 'lookup' | 'analyze' | 'price'
): Promise<PhoneDetail | null> => {
  const resolution = await phoneQueries.resolvePhoneMatch(rawName)

  if (resolution.status === 'not_found') {
    throw new AppError(`Could not resolve phone: ${rawName}`, 404)
  }

  if (resolution.status === 'ambiguous') {
    res.status(200).json(buildAmbiguousResponse(resolution, sourceMode))
    return null
  }

  const phone = await phoneQueries.findBySlug(resolution.match.slug)

  if (!phone) {
    throw new AppError(
      `Phone not found after resolution: ${resolution.match.slug}`,
      404
    )
  }

  return phone
}

const handleComparePhoneResolution = async (
  rawName: string,
  res: Response,
  label: 'phone_a' | 'phone_b',
  context: {
    phone_a: string
    phone_b: string
  }
): Promise<PhoneDetail | null> => {
  const resolution = await phoneQueries.resolvePhoneMatch(rawName)

  if (resolution.status === 'not_found') {
    throw new AppError(`Could not resolve phone: ${rawName}`, 404)
  }

  if (resolution.status === 'ambiguous') {
    res.status(200).json(
      buildAmbiguousResponse(resolution, 'compare', {
        target: label,
        ...context,
      })
    )
    return null
  }

  const phone = await phoneQueries.findBySlug(resolution.match.slug)

  if (!phone) {
    throw new AppError(
      `Phone not found after resolution: ${resolution.match.slug}`,
      404
    )
  }

  return phone
}

export const decideAgent = async (
  req: Request<unknown, unknown, AgentInput>,
  res: Response
): Promise<void> => {
  const { message } = req.body
  const intent = await extractAgentIntent(message)

  // RECOMMEND
  if (intent.mode === 'recommend') {
    const recommendInput = mapToRecommendInput(intent)
    const result = await getRecommendations(recommendInput)

    const presentation = formatAgentPresentation({
      mode: 'recommend',
      result,
    })

    const text = renderAgentPresentationText(presentation)

    sendSuccess(
      res,
      {
        mode: 'recommend',
        presentation,
        text,
        ...(isDevelopment
          ? {
              debug: {
                intent,
                input: recommendInput,
              },
            }
          : {}),
      },
      'Agent recommendation generated successfully'
    )
    return
  }

  // LOOKUP
  if (intent.mode === 'lookup') {
    const phone = await handleSinglePhoneResolution(intent.phone_name, res, 'lookup')
    if (!phone) return

    const presentation = formatAgentPresentation({
      mode: 'lookup',
      result: phone,
    })

    const text = renderAgentPresentationText(presentation)

    sendSuccess(
      res,
      {
        mode: 'lookup',
        presentation,
        text,
        ...(isDevelopment
          ? {
              debug: {
                intent,
                resolved_slug: phone.slug,
              },
            }
          : {}),
      },
      'Phone lookup successful'
    )
    return
  }

  // ANALYZE
  if (intent.mode === 'analyze') {
    const phone = await handleSinglePhoneResolution(intent.phone_name, res, 'analyze')
    if (!phone) return

    const hasAnalysisContext =
      typeof intent.budget === 'number' ||
      Boolean(intent.usage_type) ||
      Boolean(intent.priorities && intent.priorities.length > 0)

    if (!hasAnalysisContext) {
      const presentation = formatAgentPresentation({
        mode: 'analyze_overview',
        result: phone,
      })

      const text = renderAgentPresentationText(presentation)

      sendSuccess(
        res,
        {
          mode: 'analyze',
          presentation,
          text,
          ...(isDevelopment
            ? {
                debug: {
                  intent,
                  analysis_type: 'overview',
                  resolved_phone: {
                    id: phone.id,
                    name: phone.name,
                    slug: phone.slug,
                  },
                },
              }
            : {}),
        },
        'Agent analysis generated successfully'
      )
      return
    }

    const analyzeInput = mapToAnalyzeInput(intent, phone.slug)
    const result = await analyzePhone(analyzeInput)

    const presentation = formatAgentPresentation({
      mode: 'analyze',
      result,
    })

    const text = renderAgentPresentationText(presentation)

    sendSuccess(
      res,
      {
        mode: 'analyze',
        presentation,
        text,
        ...(isDevelopment
          ? {
              debug: {
                intent,
                analysis_type: 'fit',
                resolved_phone: {
                  id: phone.id,
                  name: phone.name,
                  slug: phone.slug,
                },
                input: analyzeInput,
              },
            }
          : {}),
      },
      'Agent analysis generated successfully'
    )
    return
  }

  // PRICE
  if (intent.mode === 'price') {
    const phone = await handleSinglePhoneResolution(intent.phone_name, res, 'price')
    if (!phone) return

    const presentation = formatAgentPresentation({
      mode: 'lookup',
      result: phone,
    })

    const sortedPrices = sortPricesAsc(phone.prices)
    const lowestPrice = getLowestPrice(sortedPrices)

    presentation.title = `${phone.name} price`
    presentation.summary =
      lowestPrice !== null
        ? `${phone.name} currently starts from ${formatNaira(lowestPrice)} in Nigeria.`
        : `We found ${phone.name}, but there is no current verified price available right now.`

    const text = buildPriceText(phone)

    sendSuccess(
      res,
      {
        mode: 'lookup',
        query_mode: 'price',
        presentation,
        text,
        ...(isDevelopment
          ? {
              debug: {
                intent,
                resolved_slug: phone.slug,
              },
            }
          : {}),
      },
      'Agent price lookup generated successfully'
    )
    return
  }

  // COMPARE
  const compareContext = {
    phone_a: intent.phone_a,
    phone_b: intent.phone_b,
  }

  const phoneA = await handleComparePhoneResolution(
    intent.phone_a,
    res,
    'phone_a',
    compareContext
  )
  if (!phoneA) return

  const phoneB = await handleComparePhoneResolution(
    intent.phone_b,
    res,
    'phone_b',
    compareContext
  )
  if (!phoneB) return

  if (phoneA.slug === phoneB.slug) {
    throw new AppError(
      'Both comparison targets resolved to the same phone',
      400
    )
  }

  const compareInput = mapToCompareInput(intent, phoneA.slug, phoneB.slug)

  const result = await compareService.compareTwoPhones(
    compareInput.slug_a,
    compareInput.slug_b,
    compareInput.priorities
  )

  if (!result) {
    throw new AppError(
      'Comparison failed because one or both phones were not found',
      404
    )
  }

  const presentation = formatAgentPresentation({
    mode: 'compare',
    result,
  })

  const text = renderAgentPresentationText(presentation)

  sendSuccess(
    res,
    {
      mode: 'compare',
      presentation,
      text,
      ...(isDevelopment
        ? {
            debug: {
              intent,
              resolved_phones: {
                phone_a: {
                  id: phoneA.id,
                  name: phoneA.name,
                  slug: phoneA.slug,
                },
                phone_b: {
                  id: phoneB.id,
                  name: phoneB.name,
                  slug: phoneB.slug,
                },
              },
              input: compareInput,
            },
          }
        : {}),
    },
    'Agent comparison generated successfully'
  )
}
