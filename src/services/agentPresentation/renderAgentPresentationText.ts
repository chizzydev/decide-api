// decide-api/src/services/agentPresentation/renderAgentPresentationText.ts

import { AgentPresentation } from '../../types/agentPresentation'
import { formatFullNaira } from '../../utils/formatPrice'

const renderPhoneLine = (
  phone?: AgentPresentation['primary_phone']
): string | null => {
  if (!phone) return null

  const parts = [phone.name, `(${formatFullNaira(phone.price_ngn)})`]

  if (typeof phone.match_percentage === 'number') {
    parts.push(`• ${phone.match_percentage}% match`)
  }

  if (phone.tag) {
    parts.push(`• ${phone.tag}`)
  }

  if (phone.reason) {
    parts.push(`• ${phone.reason}`)
  }

  return parts.join(' ')
}

export const renderAgentPresentationText = (
  presentation: AgentPresentation
): string => {
  const lines: string[] = []

  lines.push(presentation.title)

  if (presentation.summary) {
    lines.push(presentation.summary)
  }

  if (presentation.breakdown) {
    lines.push(presentation.breakdown)
  }

  if (presentation.verdict) {
    lines.push(`${presentation.verdict.headline}: ${presentation.verdict.subheadline}`)
  }

  if (presentation.budget?.message) {
    lines.push(presentation.budget.message)
  }

  const primaryPhoneLine = renderPhoneLine(presentation.primary_phone)
  if (primaryPhoneLine) {
    lines.push(`Recommendation: ${primaryPhoneLine}`)
  }

  if (presentation.reasons.length > 0) {
    lines.push('Why this works')
    for (const reason of presentation.reasons) {
      lines.push(`• ${reason}`)
    }
  }

  if (presentation.tradeoffs.length > 0) {
    lines.push('Tradeoffs')
    for (const tradeoff of presentation.tradeoffs) {
      lines.push(`• ${tradeoff}`)
    }
  }

  if (presentation.alternatives.length > 0) {
    lines.push('Alternatives')
    for (const phone of presentation.alternatives) {
      const line = renderPhoneLine(phone)
      if (line) {
        lines.push(`• ${line}`)
      }
    }
  }

  if (presentation.comparison_rows && presentation.comparison_rows.length > 0) {
    lines.push('Comparison details')
    for (const row of presentation.comparison_rows) {
      const winner =
        row.winner === 'a'
          ? 'First phone'
          : row.winner === 'b'
          ? 'Second phone'
          : 'Tie'

      lines.push(
        `• ${row.label}: First ${String(row.phone_a_value)} • Second ${String(
          row.phone_b_value
        )} • Winner: ${winner}`
      )
    }
  }

  if (presentation.actions.length > 0) {
    lines.push('Next actions')
    for (const action of presentation.actions) {
      lines.push(`• ${action.label}`)
    }
  }

  return lines.join('\n')
}