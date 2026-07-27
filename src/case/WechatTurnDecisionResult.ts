import {
  AppState,
  CaseData,
  ChatMessage,
  TurnDecision,
  WechatAiValidationResult,
} from '../types';
import {
  alignEightQuestionConversationPosition,
  applyAiEightQuestionCandidates,
  calculateAiEightQuestionConversationProgress,
} from './CaseData';
import { updateCaseState } from './CaseState';
import { updateDecisionState } from './DecisionState';
import { toAnalysisResult } from './analysis';
import { mergeCustomerIntelligence } from '../customer/CustomerIntelligence';
import { buildWeChatIntelligencePatch } from '../customer/wechatIntelligence';
import {
  advanceWechatFlowState,
  confirmWechatConsultationEntryFromTurnDecision,
} from './WechatFlow';

export interface WechatTurnDecisionResultInput {
  turnDecision: TurnDecision;
  suggestions: Partial<CaseData>;
  recommendedNextField: keyof CaseData | null;
  analyzedCustomerMessages: ChatMessage[];
  latestMessageAt: number | null;
  transcriptHash: string;
  validationResult: WechatAiValidationResult;
}

export function applyWechatTurnDecisionResult(
  current: AppState,
  input: WechatTurnDecisionResultInput,
  appliedAt = Date.now()
): AppState {
  const candidateState = applyAiEightQuestionCandidates(
    current.eightQuestionState,
    input.suggestions,
    appliedAt,
    input.turnDecision.fieldUpdates
  );
  const conversationProgress = calculateAiEightQuestionConversationProgress(
    current.eightQuestionState,
    candidateState,
    current.eightQuestionConversationProgress,
    input.recommendedNextField,
    appliedAt
  );
  const nextCaseState = updateCaseState(
    current.caseState,
    undefined,
    current.caseData,
    current.caseFieldSources,
    input.latestMessageAt,
    input.transcriptHash
  );
  const nextDecisionState = updateDecisionState(
    current.decisionState,
    undefined,
    input.latestMessageAt,
    input.transcriptHash
  );
  const chatAnalysis = toAnalysisResult(input.turnDecision, nextCaseState);
  const acceptedFieldUpdates = Object.keys(input.suggestions).length > 0;
  const consultationEntryState = confirmWechatConsultationEntryFromTurnDecision(
    current.wechatConsultationEntryState,
    input.turnDecision,
    input.analyzedCustomerMessages.map((message) => message.text),
    acceptedFieldUpdates,
    appliedAt
  );
  const eightQuestionState = alignEightQuestionConversationPosition(
    candidateState,
    conversationProgress
  );
  const generatedFormalSummary = current.wechatFlowStage === 'ANALYSIS_SUMMARY'
    && input.turnDecision.action === 'SUMMARIZE'
    && Boolean(input.turnDecision.customerSummary.trim())
    && Boolean(input.turnDecision.suggestedReply.trim());
  const flow = generatedFormalSummary
    ? {
        wechatFlowStage: current.wechatFlowStage,
        formalSummaryState: {
          status: 'generated' as const,
          content: input.turnDecision.customerSummary.trim(),
          generatedAt: appliedAt,
          sourceChatFingerprint: input.transcriptHash,
        },
      }
    : advanceWechatFlowState(
        current.wechatFlowStage,
        consultationEntryState,
        eightQuestionState,
        current.caseWorkspace.formalSummaryState
      );
  let customerIntelligence = current.customerIntelligence;
  try {
    customerIntelligence = mergeCustomerIntelligence(
      current.customerIntelligence,
      buildWeChatIntelligencePatch(
        current.customerIntelligence,
        nextCaseState,
        input.turnDecision
      )
    );
  } catch {
    // Customer intelligence is auxiliary and must not invalidate a legal TurnDecision.
  }

  return {
    ...current,
    caseState: nextCaseState,
    decisionState: nextDecisionState,
    customerIntelligence,
    eightQuestionState,
    eightQuestionConversationProgress: conversationProgress,
    wechatConsultationEntryState: consultationEntryState,
    wechatFlowStage: flow.wechatFlowStage,
    caseWorkspace: {
      ...current.caseWorkspace,
      chatAnalysis,
      lastTurnDecision: input.turnDecision,
      formalSummaryState: flow.formalSummaryState,
      wechatAiValidationResult: input.validationResult,
    },
  };
}
