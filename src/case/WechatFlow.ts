import {
  AnalysisResult,
  EightQuestionState,
  TurnDecision,
  WechatConsultationEntryState,
  WechatFormalSummaryState,
  WechatFlowStage,
} from '../types';

const STAGE_ORDER: WechatFlowStage[] = [
  'CONSULTATION_ENTRY',
  'QUESTION_COLLECTION',
  'ANALYSIS_SUMMARY',
  'PHONE_GUIDE',
];

export function isWechatFlowStage(value: unknown): value is WechatFlowStage {
  return typeof value === 'string' && STAGE_ORDER.includes(value as WechatFlowStage);
}

function hasConfirmedEightQuestions(eightQuestionState: EightQuestionState): boolean {
  return Object.values(eightQuestionState.fields).every((status) => status === 'confirmed');
}

function hasCompletedConsultationEntry(state: WechatConsultationEntryState): boolean {
  return state.consultationDemandStatus === 'confirmed' && state.aiAcknowledgementCompleted;
}

export function migrateWechatFormalSummaryState(
  value: unknown,
  storedStage: unknown
): WechatFormalSummaryState {
  if (value && typeof value === 'object') {
    const stored = value as Partial<WechatFormalSummaryState>;
    if (stored.status === 'not_started' || stored.status === 'pending' || stored.status === 'generated') {
      return {
        status: stored.status,
        content: typeof stored.content === 'string' ? stored.content : '',
        generatedAt: typeof stored.generatedAt === 'number' ? stored.generatedAt : null,
        sourceChatFingerprint: typeof stored.sourceChatFingerprint === 'string'
          ? stored.sourceChatFingerprint
          : null,
      };
    }
  }

  if (storedStage === 'PHONE_GUIDE') {
    return {
      status: 'generated',
      content: '',
      generatedAt: null,
      sourceChatFingerprint: null,
    };
  }
  if (storedStage === 'ANALYSIS_SUMMARY') {
    return {
      status: 'pending',
      content: '',
      generatedAt: null,
      sourceChatFingerprint: null,
    };
  }
  return {
    status: 'not_started',
    content: '',
    generatedAt: null,
    sourceChatFingerprint: null,
  };
}

export function hasValidConsultationEntryAnalysis(
  chatAnalysis: AnalysisResult | null | undefined
): boolean {
  const advice = chatAnalysis?.consultationStage;
  return Boolean(
    chatAnalysis?.suggestedReply?.trim()
    && advice?.basis.trim()
    && advice.coreGoal.trim()
  );
}

export function confirmWechatConsultationEntry(
  current: WechatConsultationEntryState,
  chatAnalysis: AnalysisResult,
  confirmedAt = Date.now()
): WechatConsultationEntryState {
  if (!hasValidConsultationEntryAnalysis(chatAnalysis)) return current;
  return {
    consultationDemandStatus: 'confirmed',
    aiAcknowledgementCompleted: true,
    confirmedAt,
  };
}

export function confirmWechatConsultationEntryFromTurnDecision(
  current: WechatConsultationEntryState,
  decision: TurnDecision,
  analyzedCustomerMessages: string[],
  acceptedFieldUpdates: boolean,
  confirmedAt = Date.now()
): WechatConsultationEntryState {
  if (hasCompletedConsultationEntry(current)) return current;
  const validReply = Boolean(
    decision.suggestedReply.trim()
    && decision.replyGoal.trim()
    && decision.internalAdvice.trim()
    && decision.decisionBasis.trim()
  );
  if (!validReply) return current;

  const customerText = analyzedCustomerMessages.join('\n');
  const explicitConsultationText = /挽回|前任|分手|复合|感情|恋爱|男朋友|女朋友|老公|老婆|对象/.test(customerText);
  const explicitConsultationNeed = ['emotional_need', 'solution_request', 'critical_update'].includes(
    decision.customerNeed.kind
  );
  if (!acceptedFieldUpdates && !explicitConsultationText && !explicitConsultationNeed) return current;

  return {
    consultationDemandStatus: 'confirmed',
    aiAcknowledgementCompleted: true,
    confirmedAt,
  };
}

export function migrateWechatConsultationEntryState(
  value: unknown,
  storedStage: unknown,
  chatAnalysis: AnalysisResult | null | undefined
): WechatConsultationEntryState {
  if (value && typeof value === 'object') {
    const stored = value as Partial<WechatConsultationEntryState>;
    if (
      (stored.consultationDemandStatus === 'pending' || stored.consultationDemandStatus === 'confirmed')
      && typeof stored.aiAcknowledgementCompleted === 'boolean'
    ) {
      return {
        consultationDemandStatus: stored.consultationDemandStatus,
        aiAcknowledgementCompleted: stored.aiAcknowledgementCompleted,
        confirmedAt: typeof stored.confirmedAt === 'number' ? stored.confirmedAt : null,
      };
    }
  }

  const alreadyAdvanced = isWechatFlowStage(storedStage) && storedStage !== 'CONSULTATION_ENTRY';
  if (alreadyAdvanced || hasValidConsultationEntryAnalysis(chatAnalysis)) {
    return {
      consultationDemandStatus: 'confirmed',
      aiAcknowledgementCompleted: true,
      confirmedAt: null,
    };
  }

  return {
    consultationDemandStatus: 'pending',
    aiAcknowledgementCompleted: false,
    confirmedAt: null,
  };
}

function canAdvanceFrom(
  stage: WechatFlowStage,
  consultationEntryState: WechatConsultationEntryState,
  eightQuestionState: EightQuestionState,
  formalSummaryState: WechatFormalSummaryState
): boolean {
  if (stage === 'CONSULTATION_ENTRY') return hasCompletedConsultationEntry(consultationEntryState);
  if (stage === 'QUESTION_COLLECTION') return hasConfirmedEightQuestions(eightQuestionState);
  if (stage === 'ANALYSIS_SUMMARY') return formalSummaryState.status === 'generated';
  return false;
}

/**
 * Advances the persisted program stage by at most one step. AI-provided stage
 * fields and rolling customer summaries never control this transition.
 */
export function calculateWechatFlowStage(
  currentStage: WechatFlowStage,
  consultationEntryState: WechatConsultationEntryState,
  eightQuestionState: EightQuestionState,
  formalSummaryState: WechatFormalSummaryState
): WechatFlowStage {
  const safeStage = isWechatFlowStage(currentStage) ? currentStage : 'CONSULTATION_ENTRY';
  const index = STAGE_ORDER.indexOf(safeStage);
  if (index >= 0 && index < STAGE_ORDER.length - 1 && canAdvanceFrom(
    safeStage,
    consultationEntryState,
    eightQuestionState,
    formalSummaryState
  )) {
    return STAGE_ORDER[index + 1];
  }
  return safeStage;
}

export function advanceWechatFlowState(
  currentStage: WechatFlowStage,
  consultationEntryState: WechatConsultationEntryState,
  eightQuestionState: EightQuestionState,
  formalSummaryState: WechatFormalSummaryState
): { wechatFlowStage: WechatFlowStage; formalSummaryState: WechatFormalSummaryState } {
  const wechatFlowStage = calculateWechatFlowStage(
    currentStage,
    consultationEntryState,
    eightQuestionState,
    formalSummaryState
  );
  if (currentStage === 'QUESTION_COLLECTION' && wechatFlowStage === 'ANALYSIS_SUMMARY') {
    return {
      wechatFlowStage,
      formalSummaryState: {
        status: 'pending',
        content: '',
        generatedAt: null,
        sourceChatFingerprint: null,
      },
    };
  }
  return { wechatFlowStage, formalSummaryState };
}

/**
 * Migrates old cases that have no program stage. Existing evidence may identify
 * the highest already-completed stage, while future updates still advance only
 * through the ordered prerequisites in calculateWechatFlowStage.
 */
export function migrateWechatFlowStage(
  storedValue: unknown,
  consultationEntryState: WechatConsultationEntryState,
  eightQuestionState: EightQuestionState,
  formalSummaryState: WechatFormalSummaryState
): WechatFlowStage {
  if (isWechatFlowStage(storedValue)) {
    return storedValue === 'CONSULTATION_ENTRY' || hasCompletedConsultationEntry(consultationEntryState)
      ? storedValue
      : 'CONSULTATION_ENTRY';
  }
  if (!hasCompletedConsultationEntry(consultationEntryState)) return 'CONSULTATION_ENTRY';
  if (hasConfirmedEightQuestions(eightQuestionState) && formalSummaryState.status === 'generated') return 'PHONE_GUIDE';
  if (hasConfirmedEightQuestions(eightQuestionState)) return 'ANALYSIS_SUMMARY';
  return 'QUESTION_COLLECTION';
}
