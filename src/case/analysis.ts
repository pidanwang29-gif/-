import { generateRaw } from '../ai';
import { AnalysisResult, CaseData, CaseState, CaseStateProposal, ConsultationStageAnalysis, ConsultationStageName, ContactStatus, DecisionStageName, DecisionStateProposal } from '../types';
import { CaseExtraction } from './caseSync';

const CONTACT_STATUSES: ContactStatus[] = ['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'];
const CONSULTATION_STAGES: ConsultationStageName[] = ['信息收集期', '探需期', '分析总结期', '建立信任期', '引导付费电话咨询期'];
const DECISION_STAGES: DecisionStageName[] = ['陌生', '开始倾诉', '认可分析', '认可导师', '相信导师能解决', '愿意电话咨询', '愿意成交'];

export async function extractCaseData(prompt: string, signal?: AbortSignal, maxOutputTokens = 300): Promise<CaseExtraction> {
  const raw = await generateRaw(prompt, 0.2, signal, maxOutputTokens);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI 返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as {
    data?: Partial<CaseData>;
    identified?: unknown;
    missing?: unknown;
    nextQuestions?: unknown;
    caseState?: unknown;
    decisionState?: unknown;
    consultationStage?: unknown;
    customerSummary?: unknown;
    suggestedReply?: unknown;
  };
  const data = { ...(parsed.data || {}) };
  if (data.contactStatus && !CONTACT_STATUSES.includes(data.contactStatus)) delete data.contactStatus;
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  const caseState = parseCaseStateProposal(parsed.caseState);
  const decisionState = parseDecisionStateProposal(parsed.decisionState);
  const consultationStage = parseConsultationStage(parsed.consultationStage);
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
