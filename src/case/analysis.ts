import { generateRaw } from '../ai';
import { AnalysisResult, CaseData, CaseState, CaseStateProposal, ConsultationStageAnalysis, ConsultationStageName, ContactStatus, DecisionStageName, DecisionStateProposal, TurnAction, TurnCustomerNeedKind, TurnCustomerNeedStatus, TurnDecision, TurnDecisionShadowRecord, WeChatReplyContinuityJudgment, WeChatReplyExecutionProposal, WeChatReplyProcessingStage } from '../types';
import { CASE_FIELD_KEYS } from './CaseData';
import { CaseExtraction } from './caseSync';

const CONTACT_STATUSES: ContactStatus[] = ['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'];
const CONSULTATION_STAGES: ConsultationStageName[] = ['信息收集期', '探需期', '分析总结期', '建立信任期', '引导付费电话咨询期'];
const DECISION_STAGES: DecisionStageName[] = ['陌生', '开始倾诉', '认可分析', '认可导师', '相信导师能解决', '愿意电话咨询', '愿意成交'];
const WECHAT_REPLY_STAGES: WeChatReplyProcessingStage[] = ['情绪承接阶段', '信息收集阶段', '事实验证阶段', '建立专业认知阶段', '建立信任阶段', '电话咨询引导阶段'];
const WECHAT_CONTINUITY_JUDGMENTS: WeChatReplyContinuityJudgment[] = ['new_issue', 'continuation', 'goal_completed', 'new_fact'];
const TURN_NEED_KINDS: TurnCustomerNeedKind[] = ['flow_answer', 'customer_question', 'trust_concern', 'emotional_need', 'solution_request', 'refusal', 'critical_update', 'other'];
const TURN_NEED_STATUSES: TurnCustomerNeedStatus[] = ['new', 'ongoing', 'resolved'];
const TURN_ACTIONS: TurnAction[] = ['CONTINUE_FLOW', 'CLARIFY', 'ANSWER_ONLY', 'ANSWER_AND_CONTINUE', 'GIVE_LIMITED_GUIDANCE', 'DEFER_FIELD', 'SUMMARIZE', 'INVITE_PHONE', 'RESPECT_PHONE_REFUSAL'];
const WECHAT_SYSTEM_INSTRUCTION = `你是LoveEngine微信探需AI。
你需要严格依据调用方提供的业务阶段、案件事实、客户消息和JSON输出协议完成判断与回复。
不得自行修改正式业务阶段，不得把推测当作已确认事实，不得编造客户信息或公司政策。
只输出符合调用方协议的合法JSON，不输出JSON以外的说明。`;

export async function extractCaseData(prompt: string, signal?: AbortSignal, maxOutputTokens = 300): Promise<CaseExtraction> {
  const raw = await generateRaw(
    prompt,
    0.2,
    signal,
    maxOutputTokens,
    WECHAT_SYSTEM_INSTRUCTION,
    { deepseekThinking: 'disabled' }
  );
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI 返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as {
    data?: Partial<CaseData>;
    dataSuggestions?: Partial<CaseData>;
    identified?: unknown;
    missing?: unknown;
    nextQuestions?: unknown;
    caseState?: unknown;
    decisionState?: unknown;
    consultationStage?: unknown;
    consultationAdvice?: unknown;
    customerSummary?: unknown;
    suggestedReply?: unknown;
    replyExecution?: unknown;
    turnDecision?: unknown;
  };
  const data = { ...(parsed.dataSuggestions || parsed.data || {}) };
  if (data.contactStatus && !CONTACT_STATUSES.includes(data.contactStatus)) delete data.contactStatus;
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  const caseState = parseCaseStateProposal(parsed.caseState);
  const decisionState = parseDecisionStateProposal(parsed.decisionState);
  const consultationStage = parseConsultationStage(parsed.consultationStage)
    ?? parseConsultationAdvice(parsed.consultationAdvice);
  return {
    data,
    identified: strings(parsed.identified),
    missing: strings(parsed.missing),
    nextQuestions: strings(parsed.nextQuestions),
    caseState,
    decisionState,
    consultationStage,
    customerSummary: typeof parsed.customerSummary === 'string' ? parsed.customerSummary : '',
    suggestedReply: typeof parsed.suggestedReply === 'string' ? parsed.suggestedReply : '',
    replyExecution: parseReplyExecution(parsed.replyExecution),
    turnDecision: parseTurnDecision(parsed.turnDecision),
  };
}

export function parseTurnDecision(value: unknown): TurnDecision | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const decision = value as Record<string, unknown>;
  if (!decision.customerNeed || typeof decision.customerNeed !== 'object') return undefined;
  const need = decision.customerNeed as Record<string, unknown>;
  if (
    typeof need.kind !== 'string'
    || !TURN_NEED_KINDS.includes(need.kind as TurnCustomerNeedKind)
    || typeof need.status !== 'string'
    || !TURN_NEED_STATUSES.includes(need.status as TurnCustomerNeedStatus)
    || (need.topic !== null && typeof need.topic !== 'string')
    || typeof need.evidence !== 'string'
    || !need.evidence.trim()
    || typeof decision.action !== 'string'
    || !TURN_ACTIONS.includes(decision.action as TurnAction)
    || (decision.targetField !== null && !CASE_FIELD_KEYS.includes(decision.targetField as keyof CaseData))
    || typeof decision.replyGoal !== 'string'
    || !decision.replyGoal.trim()
    || typeof decision.decisionBasis !== 'string'
    || !decision.decisionBasis.trim()
  ) return undefined;

  const fieldUpdates = [] as TurnDecision['fieldUpdates'];
  const seenFields = new Set<keyof CaseData>();
  if (Array.isArray(decision.fieldUpdates)) {
    for (const item of decision.fieldUpdates) {
      if (!item || typeof item !== 'object') continue;
      const update = item as Record<string, unknown>;
      if (
        !CASE_FIELD_KEYS.includes(update.field as keyof CaseData)
        || seenFields.has(update.field as keyof CaseData)
        || typeof update.value !== 'string'
        || !update.value.trim()
        || typeof update.evidence !== 'string'
        || !update.evidence.trim()
        || (update.clarity !== 'clear' && update.clarity !== 'ambiguous')
      ) continue;
      const field = update.field as keyof CaseData;
      seenFields.add(field);
      fieldUpdates.push({
        field,
        value: update.value.trim(),
        evidence: update.evidence.trim(),
        clarity: update.clarity,
      });
    }
  }

  return {
    customerNeed: {
      kind: need.kind as TurnCustomerNeedKind,
      topic: typeof need.topic === 'string' && need.topic.trim() ? need.topic.trim() : null,
      status: need.status as TurnCustomerNeedStatus,
      evidence: need.evidence.trim(),
    },
    fieldUpdates,
    action: decision.action as TurnAction,
    targetField: decision.targetField as keyof CaseData | null,
    replyGoal: decision.replyGoal.trim(),
    decisionBasis: decision.decisionBasis.trim(),
  };
}

export function upsertTurnDecisionShadowRecord(
  records: TurnDecisionShadowRecord[],
  record: TurnDecisionShadowRecord
): TurnDecisionShadowRecord[] {
  const existing = records.find((item) => item.chatFingerprint === record.chatFingerprint);
  const replacement = existing ? { ...record, id: existing.id } : record;
  return [
    ...records.filter((item) => item.chatFingerprint !== record.chatFingerprint),
    replacement,
  ].slice(-30);
}

function parseConsultationAdvice(value: unknown): ConsultationStageAnalysis | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const advice = value as Record<string, unknown>;
  const text = (key: string) => typeof advice[key] === 'string' ? advice[key] as string : '';
  return {
    // The program-owned CaseState replaces this compatibility value before display.
    stage: '信息收集期',
    basis: text('basis'),
    coreGoal: text('coreGoal'),
    nextAction: text('nextAction'),
    nextQuestionOrStatement: text('nextQuestionOrStatement'),
    avoid: text('avoid'),
  };
}

function parseReplyExecution(value: unknown): WeChatReplyExecutionProposal | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const execution = value as Record<string, unknown>;
  if (
    typeof execution.processingStage !== 'string'
    || !WECHAT_REPLY_STAGES.includes(execution.processingStage as WeChatReplyProcessingStage)
    || typeof execution.continuityJudgment !== 'string'
    || !WECHAT_CONTINUITY_JUDGMENTS.includes(execution.continuityJudgment as WeChatReplyContinuityJudgment)
  ) return undefined;
  const text = (key: string) => typeof execution[key] === 'string' ? execution[key] as string : '';
  return {
    previousPurposeCompleted: execution.previousPurposeCompleted === true,
    hasNewInformation: execution.hasNewInformation === true,
    continuityJudgment: execution.continuityJudgment as WeChatReplyContinuityJudgment,
    processingStage: execution.processingStage as WeChatReplyProcessingStage,
    replyPurpose: text('replyPurpose'),
    expectedCustomerReaction: text('expectedCustomerReaction'),
    completedSteps: Array.isArray(execution.completedSteps)
      ? execution.completedSteps.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [],
    transitionReason: text('transitionReason'),
  };
}

export function toAnalysisResult(result: CaseExtraction, caseState?: CaseState): AnalysisResult {
  const consultationStage = result.consultationStage
    ? {
        ...result.consultationStage,
        stage: caseState?.stage ?? result.consultationStage.stage,
        coreGoal: caseState?.coreGoal || result.consultationStage.coreGoal,
      }
    : result.consultationStage;
  return {
    identified: result.identified,
    missing: result.missing,
    nextQuestions: result.nextQuestions,
    consultationStage,
    caseState,
    customerSummary: result.customerSummary,
    suggestedReply: result.suggestedReply,
  };
}

function parseCaseStateProposal(value: unknown): CaseStateProposal | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const state = value as Record<string, unknown>;
  if (typeof state.stage !== 'string' || !CONSULTATION_STAGES.includes(state.stage as ConsultationStageName)) return undefined;
  const completion = Number(state.stageCompletion);
  const text = (key: string) => typeof state[key] === 'string' ? state[key] as string : '';
  return {
    stage: state.stage as ConsultationStageName,
    stageCompletion: Number.isFinite(completion) ? Math.min(100, Math.max(0, Math.round(completion))) : 0,
    coreGoal: text('coreGoal'),
    primaryRisk: text('primaryRisk'),
    coreProblem: text('coreProblem'),
    primaryConflict: text('primaryConflict'),
    customerEmotion: text('customerEmotion'),
    customerNeed: text('customerNeed'),
    mentorTrust: text('mentorTrust'),
    analysisAcceptance: text('analysisAcceptance'),
    paymentIntent: text('paymentIntent'),
    canAdvance: state.canAdvance === true,
    progressed: state.progressed === true,
    majorChange: state.majorChange === true,
  };
}

function parseDecisionStateProposal(value: unknown): DecisionStateProposal | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const state = value as Record<string, unknown>;
  if (typeof state.stage !== 'string' || !DECISION_STAGES.includes(state.stage as DecisionStageName)) return undefined;
  return {
    stage: state.stage as DecisionStageName,
    nextGoal: typeof state.nextGoal === 'string' ? state.nextGoal : '',
    progressed: state.progressed === true,
    majorChange: state.majorChange === true,
  };
}

function parseConsultationStage(value: unknown): ConsultationStageAnalysis | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const stage = value as Record<string, unknown>;
  if (typeof stage.stage !== 'string' || !CONSULTATION_STAGES.includes(stage.stage as ConsultationStageName)) return undefined;
  const text = (key: string) => typeof stage[key] === 'string' ? stage[key] as string : '';
  return {
    stage: stage.stage as ConsultationStageName,
    basis: text('basis'),
    coreGoal: text('coreGoal'),
    nextAction: text('nextAction'),
    nextQuestionOrStatement: text('nextQuestionOrStatement'),
    avoid: text('avoid'),
  };
}
