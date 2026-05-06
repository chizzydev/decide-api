// decide-api/src/services/agentPresentation/formatAgentPresentation.ts

import { RecommendationResult, PhoneDetail } from '../../types'
import { AnalyzeResult } from '../analyzeService'
import { CompareResult } from '../compareService'
import { AgentPresentation } from '../../types/agentPresentation'
import { formatRecommendPresentation } from './formatRecommendPresentation'
import { formatAnalyzePresentation } from './formatAnalyzePresentation'
import { formatComparePresentation } from './formatComparePresentation'
import { formatLookupPresentation } from './formatLookupPresentation'
import { formatAnalyzeOverviewPresentation } from './formatAnalyzeOverviewPresentation'

type FormatAgentPresentationInput =
  | {
      mode: 'recommend'
      result: RecommendationResult
    }
  | {
      mode: 'analyze'
      result: AnalyzeResult
    }
  | {
      mode: 'analyze_overview'
      result: PhoneDetail
    }
  | {
      mode: 'compare'
      result: CompareResult
    }
  | {
      mode: 'lookup'
      result: PhoneDetail
    }

export const formatAgentPresentation = (
  input: FormatAgentPresentationInput
): AgentPresentation => {
  switch (input.mode) {
    case 'recommend':
      return formatRecommendPresentation(input.result)

    case 'analyze':
      return formatAnalyzePresentation(input.result)

    case 'analyze_overview':
      return formatAnalyzeOverviewPresentation(input.result)

    case 'compare':
      return formatComparePresentation(input.result)

    case 'lookup':
      return formatLookupPresentation(input.result)
  }
}

export const formatAdvisorResponse = formatAgentPresentation
