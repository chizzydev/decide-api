import type {
  BuyNowWaitLabel,
  EditorialComputationContext,
  EditorialVerdict,
} from '../types'

const pushUnique = (target: string[], value: string): void => {
  if (!target.includes(value)) {
    target.push(value)
  }
}

const isIphone = (context: EditorialComputationContext): boolean =>
  context.phone.os_type === 'ios' ||
  context.phone.brand_name.toLowerCase() === 'apple' ||
  context.phone.name.toLowerCase().includes('iphone')

const getAndroidFamily = (context: EditorialComputationContext): string => {
  const brand = context.phone.brand_name.toLowerCase()
  const name = context.phone.name.toLowerCase()

  if (brand.includes('samsung')) return 'samsung'
  if (brand.includes('xiaomi') || name.includes('redmi') || name.includes('poco')) {
    return 'xiaomi'
  }
  if (brand.includes('tecno') || brand.includes('infinix') || brand.includes('itel')) {
    return 'transsion'
  }
  if (brand.includes('oppo') || brand.includes('vivo') || brand.includes('realme')) {
    return 'bbk'
  }
  if (brand.includes('google') || name.includes('pixel')) return 'pixel'
  if (brand.includes('oneplus')) return 'oneplus'

  return 'other'
}

const isRealisticUsedIphoneBuy = (
  context: EditorialComputationContext
): boolean => {
  const age = context.longevity_signal.years_since_release

  return (
    isIphone(context) &&
    age != null &&
    age >= 3 &&
    age <= 7 &&
    context.repair_support_signal.outlook !== 'weak'
  )
}

const isRealisticBudgetAndroidBuy = (
  context: EditorialComputationContext
): boolean => {
  const age = context.longevity_signal.years_since_release
  const family = getAndroidFamily(context)
  const hasLocalPath =
    context.repair_support_signal.outlook === 'strong' ||
    context.repair_support_signal.outlook === 'fair'

  if (
    context.phone.os_type !== 'android' ||
    age == null ||
    age < 2 ||
    !hasLocalPath ||
    context.phone.gray_market_risk === 'high' ||
    context.phone.score_value < 7
  ) {
    return false
  }

  if (family === 'samsung') return age <= 5
  if (family === 'transsion' || family === 'bbk') return age <= 4
  if (family === 'xiaomi') return age <= 4

  return false
}

const buildReasons = (context: EditorialComputationContext): string[] => {
  const reasons: string[] = []
  const { phone, price_signal, longevity_signal, resale_value_signal } = context
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)

  if (realisticUsedIphoneBuy) {
    pushUnique(
      reasons,
      'For many Nigerian buyers, this is still a realistic iPhone tier if the unit is clean and the price is fair.'
    )
  }

  if (realisticBudgetAndroidBuy) {
    pushUnique(
      reasons,
      'For this budget range, the phone can still make sense if the unit is clean and parts will not be a headache.'
    )
  }

  if (price_signal.price_position === 'near_low') {
    pushUnique(
      reasons,
      'Current tracked pricing is already close to the lower end of what Decide has seen recently.'
    )
  }

  if (price_signal.recent_drop_count > 0) {
    pushUnique(
      reasons,
      `Decide has already seen ${price_signal.recent_drop_count} recent store drop${price_signal.recent_drop_count === 1 ? '' : 's'} on this phone.`
    )
  }

  if (phone.score_value >= 8) {
    pushUnique(reasons, 'Its Decide value score is already strong for what it costs.')
  }

  if (
    longevity_signal.support_outlook === 'strong' ||
    longevity_signal.support_outlook === 'good'
  ) {
    pushUnique(reasons, 'It still has a healthy support runway for a buyer planning to keep it.')
  } else if (realisticUsedIphoneBuy) {
    pushUnique(
      reasons,
      'The support runway is shorter now, but that does not automatically make it a bad buy for someone shopping within this budget.'
    )
  } else if (realisticBudgetAndroidBuy) {
    pushUnique(
      reasons,
      'Shorter update runway matters, but a fair price and decent local support can still make this a practical buy.'
    )
  }

  if (resale_value_signal.outlook === 'strong') {
    pushUnique(reasons, 'It should hold value better than most nearby alternatives later on.')
  }

  if (reasons.length === 0) {
    pushUnique(reasons, price_signal.summary)
  }

  return reasons
}

const buildTradeoffs = (context: EditorialComputationContext): string[] => {
  const tradeoffs: string[] = []
  const { phone, price_signal, longevity_signal, repair_support_signal } = context
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)
  const androidFamily = getAndroidFamily(context)

  if (price_signal.price_position === 'near_high') {
    pushUnique(
      tradeoffs,
      'The current tracked price still sits toward the high side of its recent range.'
    )
  }

  if (longevity_signal.support_outlook === 'limited') {
    pushUnique(
      tradeoffs,
      realisticUsedIphoneBuy
        ? 'Software support is tighter now, so the unit condition and price must do more of the work.'
        : realisticBudgetAndroidBuy
          ? 'Software updates are tighter now, so the price needs to be honest and the unit should be clean.'
        : 'Remaining software support is getting tighter, so this is better for someone who plans to replace it sooner.'
    )
  }

  if (longevity_signal.support_outlook === 'expired') {
    pushUnique(
      tradeoffs,
      realisticUsedIphoneBuy
        ? 'Software support is at the late stage, so buy for current usefulness, not long-term runway.'
        : realisticBudgetAndroidBuy
          ? 'Software support is late-stage, so this is a budget decision, not a phone to overpay for.'
        : 'Its software support runway is already effectively over.'
    )
  }

  if (realisticUsedIphoneBuy) {
    pushUnique(
      tradeoffs,
      'If a cleaner iPhone 13 or 14 is close in price, that is the better place to put the extra money.'
    )
    pushUnique(
      tradeoffs,
      'Battery health, Face ID, True Tone, iCloud status, and repair history matter more here than colour or seller packaging.'
    )
  }

  if (realisticBudgetAndroidBuy) {
    pushUnique(
      tradeoffs,
      'If a newer model is only a small jump in price, take the newer one for battery, updates, and resale.'
    )

    if (androidFamily === 'xiaomi') {
      pushUnique(
        tradeoffs,
        'For Redmi, Poco, or Xiaomi, confirm Global ROM and avoid units with strange software history.'
      )
    }

    if (androidFamily === 'samsung') {
      pushUnique(
        tradeoffs,
        'For Samsung, run the diagnostic check and avoid units with Knox or display issues.'
      )
    }
  }

  if (repair_support_signal.outlook === 'weak') {
    pushUnique(
      tradeoffs,
      'Repair and local support risk are real tradeoffs if anything goes wrong.'
    )
  }

  if (phone.gray_market_risk === 'high') {
    pushUnique(
      tradeoffs,
      'Grey-market risk is high enough that one bad unit can wipe out whatever you thought you saved.'
    )
  }

  return tradeoffs
}

const buildVerdict = (
  context: EditorialComputationContext
): EditorialVerdict<BuyNowWaitLabel> => {
  const { phone, price_signal, longevity_signal, repair_support_signal } = context
  const age = longevity_signal.years_since_release
  const noTrackedPrice = price_signal.current_best_price_ngn == null
  const realisticUsedIphoneBuy = isRealisticUsedIphoneBuy(context)
  const realisticBudgetAndroidBuy = isRealisticBudgetAndroidBuy(context)

  if (
    (longevity_signal.support_outlook === 'expired' &&
      !realisticUsedIphoneBuy &&
      !realisticBudgetAndroidBuy) ||
    (age != null &&
      age >= 5 &&
      repair_support_signal.outlook === 'weak' &&
      phone.gray_market_risk === 'high')
  ) {
    return {
      label: 'skip',
      headline: 'Skip this one',
      summary:
        'Age, support, and market risk are all pointing the wrong way here. There are safer places to put the money.',
      tone: 'negative',
    }
  }

  if (realisticUsedIphoneBuy && age != null && age >= 7 && phone.gray_market_risk === 'high') {
    return {
      label: 'skip',
      headline: 'Too risky now',
      summary:
        'At this age, the price has to be very low and the unit has to be unusually clean. With high market risk, Decide would rather protect you from a bad copy.',
      tone: 'negative',
    }
  }

  if (noTrackedPrice) {
    return {
      label: 'wait',
      headline: 'Wait for a fresh tracked price',
      summary:
        'Decide needs a reliable in-stock tracked price before calling this a buy window.',
      tone: 'warning',
    }
  }

  if (price_signal.price_position === 'near_low') {
    if (realisticUsedIphoneBuy) {
      return {
        label: 'buy_if_needed',
        headline: 'Buy carefully',
        summary:
          'This can make sense if it is the iPhone your budget reaches. Do the checks properly and do not pay extra for a tired unit.',
        tone: 'neutral',
      }
    }

    if (realisticBudgetAndroidBuy) {
      return {
        label: 'buy_if_needed',
        headline: 'Buy carefully',
        summary:
          'This can be a sensible Android buy at the right price. Check the screen, battery, charging port, network, and software before paying.',
        tone: 'neutral',
      }
    }

    return {
      label: 'buy_now',
      headline: 'Buy now',
      summary:
        'The tracked price already looks close to a good window, so there is not a strong reason to delay if this is the phone you want.',
      tone: 'positive',
    }
  }

  if (
    price_signal.price_position === 'near_high' &&
    ((age == null || age <= 2) || realisticUsedIphoneBuy || realisticBudgetAndroidBuy) &&
    (phone.score_value < 8 || realisticUsedIphoneBuy || realisticBudgetAndroidBuy)
  ) {
    return {
      label: 'wait_for_better_price',
      headline: realisticUsedIphoneBuy || realisticBudgetAndroidBuy
        ? 'Wait for a cleaner price'
        : 'Wait for a better price',
      summary:
        realisticUsedIphoneBuy
          ? 'The phone can still serve the right buyer, but this price leaves too little room for battery, repair, or resale realities.'
          : realisticBudgetAndroidBuy
            ? 'The phone can still work for the right buyer, but this price is too close to newer or safer alternatives.'
          : 'It still looks too close to the high side of its recent range, so a better buying window is likely worth waiting for.',
      tone: 'warning',
    }
  }

  if (realisticUsedIphoneBuy) {
    return {
      label: 'buy_if_needed',
      headline: 'Good if this is your budget',
      summary:
        'A newer iPhone is the safer long-term move, but this one can still be the right buy if the unit is original, clean, and fairly priced.',
      tone: 'neutral',
    }
  }

  if (realisticBudgetAndroidBuy) {
    return {
      label: 'buy_if_needed',
      headline: 'Good if it fits your budget',
      summary:
        'A newer Android is safer if the price gap is small, but this can still be a fair buy when condition, parts, and price line up.',
      tone: 'neutral',
    }
  }

  if (
    price_signal.price_position === 'mid_range' &&
    phone.score_value >= 7
  ) {
    return {
      label: 'buy_if_needed',
      headline: 'Good time if you need it',
      summary:
        'The price is not screamingly low, but the overall value is solid enough that buying now is reasonable if you actually need the phone.',
      tone: 'neutral',
    }
  }

  return {
    label: 'wait',
    headline: 'Wait',
    summary:
      'There is no clear urgency to buy right now, so it is worth watching for either a cleaner price drop or a better alternative.',
    tone: 'warning',
  }
}

export const buyNowWaitService = {
  getResponse(context: EditorialComputationContext): {
    verdict: EditorialVerdict<BuyNowWaitLabel>
    reasons: string[]
    tradeoffs: string[]
  } {
    return {
      verdict: buildVerdict(context),
      reasons: buildReasons(context),
      tradeoffs: buildTradeoffs(context),
    }
  },
}
