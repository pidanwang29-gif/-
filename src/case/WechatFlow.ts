import {
  AnalysisResult,
  EightQuestionState,
  WechatConsultationEntryState,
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

function hasValidSummary(chatAnalysis: AnalysisResult | null | undefined): boolean {
  return typeof chatAnalysis?.customerSummary === 'string' && chatAnalysis.customerSummary.trim().length > 0;
}

function hasCompletedConsultationEntry(state: WechatConsultationEntryState): boolean {
  return state.consultationDemandStatus === 'confirmed' && state.aiAcknowledgementCompleted;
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
  chatAnalysis: AnalysisResult | null | undefined
): boolean {
  if (stage === 'CONSULTATION_ENTRY') return hasCompletedConsultationEntry(consultationEntryState);
  if (stage === 'QUESTION_COLLECTION') return hasConfirmedEightQuestions(eightQuestionState);
  if (stage === 'ANALYSIS_SUMMARY') {
    return hasConfirmedEightQuestions(eightQuestionState) && hasValidSummary(chatAnalysis);
  }
  return false;
}

/**
 * Advances the persisted program stage through already-satisfied prerequisites
 * in order. A later stage can never be reached without passing its prior
 * program-controlled conditions, and AI-provided stage fields are ignored.
 */
export function calculateWechatFlowStage(
  currentStage: WechatFlowStage,
  consultationEntryState: WechatConsultationEntryState,
  eightQuestionState: EightQuestionState,
  chatAnalysis: AnalysisResult | null | undefined
): WechatFlowStage {
  const safeStage = isWechatFlowStage(currentStage) ? currentStage : 'CONSULTATION_ENTRY';
  let index = STAGE_ORDER.indexOf(safeStage);
  while (index >= 0 && index < STAGE_ORDER.length - 1 && canAdvanceFrom(
    STAGE_ORDER[index],
    consultationEntryState,
    eightQuestionState,
    chatAnalysis
  )) {
    index += 1;
  }
  return STAGE_ORDER[index] ?? 'CONSULTATION_ENTRY';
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
  chatAnalysis: AnalysisResult | null | undefined
): WechatFlowStage {
  if (isWechatFlowStage(storedValue)) {
    return storedValue === 'CONSULTATION_ENTRY' || hasCompletedConsultationEntry(consultationEntryState)
      ? storedValue
      : 'CONSULTATION_ENTRY';
  }
  if (!hasCompletedConsultationEntry(consultationEntryState)) return 'CONSULTATION_ENTRY';
  if (hasConfirmedEightQuestions(eightQuestionState) && hasValidSummary(chatAnalysis)) return 'PHONE_GUIDE';
  if (hasConfirmedEightQuestions(eightQuestionState)) return 'ANALYSIS_SUMMARY';
  return 'QUESTION_COLLECTION';
}
