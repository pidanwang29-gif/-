import { generateRaw } from '../ai';
import { evaluateRules } from '../rules';
import { AppState, StrategyPhase, StrategyReevaluationRequest, TacticalPlan } from '../types';

export interface RelationshipAssessment {
  currentRelationshipStage: '冲突爆发期' | '冷静恢复期' | '低互动观察期' | '正常沟通期' | '主动回流期' | '复合验证期' | '关系修复期';
  relationshipWindow: string;
  contactStatus: string;
  initiativeSide: string;
  emotionalTemperature: string;
  opportunitySignals: string[];
  riskSignals: string[];
  uncertaintyFactors: string[];
  confidence: number;
  evidence: string[];
}

export interface StrategyOption {
  strategy: '严格断联' | '弱联系观察' | '正常承接' | '顺势推进' | '复合验证' | '见面推进';
  fit: string;
  risks: string[];
}

export interface StrategyDecision {
  strategyOptions: StrategyOption[];
  selectedStrategy: StrategyOption['strategy'];
  currentPhase: StrategyPhase;
  whySelected: string;
  whyNotOthers: string[];
  strategyRisks: string[];
  strategyConfidence: number;
  supportingEvidence: string[];
  contradictingEvidence: string[];
  uncertainFactors: string[];
  requiresReassessment: boolean;
  reassessmentReason: string;
}

export interface DynamicDayPlan {
  day: string;
  goal: string;
  allowedActions: string[];
  forbiddenActions: string[];
  nextStageTriggers: string[];
}

export interface DynamicSevenDayPlan {
  currentPhase: StrategyPhase;
  phaseWindow: string;
  phaseGoal: string;
  entryConditions: string[];
  exitConditions: string[];
  dayPlan: DynamicDayPlan[];
}

export interface StrategySelfCheck {
  passed: boolean;
  issues: string[];
  adjustments: string[];
}

export interface TutorDecisionPipelineResult {
  relationshipAssessment: RelationshipAssessment;
  strategyDecision: StrategyDecision;
  dynamicSevenDayPlan: DynamicSevenDayPlan;
  selfCheck: StrategySelfCheck;
  tacticalPlan: TacticalPlan;
}

function extractJson(raw: string, label: string): Record<string, unknown> {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error(`${label}返回格式无法识别`);
  const parsed = JSON.parse(match[0]) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(`${label}返回内容不是对象`);
  return parsed as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

function confidence(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(1, parsed));
}

const STRATEGY_PHASE_MAP: Record<StrategyOption['strategy'], StrategyPhase> = {
  严格断联: '断联降压阶段',
  弱联系观察: '弱联系观察阶段',
  正常承接: '正常承接阶段',
  顺势推进: '顺势推进阶段',
  复合验证: '复合验证阶段',
  见面推进: '见面推进阶段',
};

const ACTIVE_ADVANCE_TERMS = ['破冰', '主动联系', '主动发消息', '邀约', '主动见面', '见面推进', '复合推进', '试探复联', '联系前任'];

function containsActiveAdvance(value: string): boolean {
  return ACTIVE_ADVANCE_TERMS.some((term) => value.includes(term));
}

function buildFactsContext(state: AppState): string {
  const rules = evaluateRules(state);
  return `【最新事实优先级】
最新明确事实 > 最近客户/前任原话 > 客户认知中的近期记录 > 历史输入 > 旧AI假设。
必须区分事实、客户猜测、AI解释。最新事实与旧结论冲突时，进入重新评估，不得延续旧路线。

【CaseData】
${JSON.stringify(state.caseData)}
【微信原始输入】
${JSON.stringify(state.wechatInputs)}
【电话原始输入】
${JSON.stringify(state.phoneInputs)}
【第三阶段最新输入】
${JSON.stringify(state.tutorInputs)}
【CustomerIntelligence（只读）】
${JSON.stringify({ ...state.customerIntelligence, memories: state.customerIntelligence.memories.slice(-10) })}
【最近TutorChat（只读）】
${JSON.stringify(state.tutorChat.messages.slice(-50))}
【当前战略（旧结论，只能作为待验证假设）】
${JSON.stringify(state.currentTutorStrategy)}
【当前未解决事件（只读）】
${JSON.stringify(state.tutorEventRecords.filter((event) => event.status !== 'resolved'))}
【规则系统（风险参考；除司法、人身安全熔断外，不得单独决定策略）】
${JSON.stringify(rules)}`;
}

function parseDecision(parsed: Record<string, unknown>): StrategyDecision {
  const allowed: StrategyOption['strategy'][] = ['严格断联', '弱联系观察', '正常承接', '顺势推进', '复合验证', '见面推进'];
  const options = Array.isArray(parsed.strategyOptions) ? parsed.strategyOptions : [];
  const strategyOptions = options.flatMap((value): StrategyOption[] => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    const item = value as Record<string, unknown>;
    const strategy = text(item.strategy) as StrategyOption['strategy'];
    return allowed.includes(strategy) ? [{ strategy, fit: text(item.fit), risks: strings(item.risks) }] : [];
  });
  const selected = text(parsed.selectedStrategy) as StrategyOption['strategy'];
  return {
    strategyOptions,
    selectedStrategy: allowed.includes(selected) ? selected : '弱联系观察',
    currentPhase: STRATEGY_PHASE_MAP[allowed.includes(selected) ? selected : '弱联系观察'],
    whySelected: text(parsed.whySelected),
    whyNotOthers: strings(parsed.whyNotOthers),
    strategyRisks: strings(parsed.strategyRisks),
    strategyConfidence: confidence(parsed.strategyConfidence),
    supportingEvidence: strings(parsed.supportingEvidence),
    contradictingEvidence: strings(parsed.contradictingEvidence),
    uncertainFactors: strings(parsed.uncertainFactors),
    requiresReassessment: parsed.requiresReassessment === true,
    reassessmentReason: text(parsed.reassessmentReason),
  };
}

function parsePlan(parsed: Record<string, unknown>, currentPhase: StrategyPhase): DynamicSevenDayPlan {
  const values = Array.isArray(parsed.dayPlan) ? parsed.dayPlan : [];
  return {
    currentPhase,
    phaseWindow: text(parsed.phaseWindow),
    phaseGoal: text(parsed.phaseGoal),
    entryConditions: strings(parsed.entryConditions),
    exitConditions: strings(parsed.exitConditions),
    dayPlan: values.flatMap((value): DynamicDayPlan[] => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
      const item = value as Record<string, unknown>;
      return [{
        day: text(item.day),
        goal: text(item.goal),
        allowedActions: strings(item.allowedActions),
        forbiddenActions: strings(item.forbiddenActions),
        nextStageTriggers: strings(item.nextStageTriggers),
      }];
    }),
  };
}

function enforcePlanConsistency(decision: StrategyDecision, plan: DynamicSevenDayPlan): DynamicSevenDayPlan {
  const currentPhase = STRATEGY_PHASE_MAP[decision.selectedStrategy];
  if (decision.selectedStrategy !== '严格断联') return { ...plan, currentPhase };
  return {
    ...plan,
    currentPhase,
    phaseWindow: plan.phaseWindow || '断联降压条件窗口',
    phaseGoal: containsActiveAdvance(plan.phaseGoal) ? '降低关系压力，稳定客户状态并观察客观变化' : plan.phaseGoal,
    dayPlan: plan.dayPlan.map((day) => ({
      ...day,
      goal: containsActiveAdvance(day.goal) ? '维持断联降压，稳定情绪与生活节奏' : day.goal,
      allowedActions: day.allowedActions.filter((action) => !containsActiveAdvance(action)).concat(
        day.allowedActions.some((action) => !containsActiveAdvance(action)) ? [] : ['不主动联系前任，完成情绪稳定与生活恢复安排'],
      ),
      forbiddenActions: Array.from(new Set([...day.forbiddenActions, '主动联系前任', '以破冰、邀约或复合为目的推进关系'])),
      nextStageTriggers: day.nextStageTriggers.filter((trigger) => !containsActiveAdvance(trigger)).concat(
        '前任主动联系或关系状态出现重大变化时，暂停当前计划并重新评估',
      ),
    })),
  };
}

export async function generateTutorDecisionPipeline(state: AppState, signal?: AbortSignal, reevaluation?: StrategyReevaluationRequest): Promise<TutorDecisionPipelineResult> {
  const facts = buildFactsContext(state);
  const raw = await generateRaw(`你是第三阶段唯一战术决策AI。你必须在一次请求中完成关系评估、战略选择、七天执行窗口和沟通边界。之后所有展示模块都只能读取你的结果，不能再次制定战略。

决策铁律：
1. 最新明确事实优先于历史假设；区分事实、解释和猜测。
2. 断联只是候选策略之一，信息不足不得用降温填补；前任主动联系、见面或复合时优先评估承接、验证和推进窗口。
3. currentPhase必须与selectedStrategy一致：严格断联=断联降压阶段，弱联系观察=弱联系观察阶段，正常承接=正常承接阶段，顺势推进=顺势推进阶段，复合验证=复合验证阶段，见面推进=见面推进阶段。
4. 严格断联时Day1-Day7只能包含降压、情绪稳定、风险观察和状态恢复，禁止破冰、主动联系、见面或复合推进。
5. Day只用于执行展示，阶段转换由entryConditions和exitConditions决定。
6. communicationGuide只能执行已选战略，不得另行判断联系权限。

只输出一个合法TacticalPlan JSON：
{"strategyReport":{"relationshipAssessment":"","currentSituation":"","currentPhase":"断联降压阶段|弱联系观察阶段|正常承接阶段|顺势推进阶段|复合验证阶段|见面推进阶段","coreProblem":"","selectedStrategy":"严格断联|弱联系观察|正常承接|顺势推进|复合验证|见面推进","strategyReason":"","supportingEvidence":[""],"contradictingEvidence":[""],"uncertainFactors":[""],"risks":[""],"forbiddenActions":[""],"allowedActions":[""]},"executionPlan":{"phaseWindow":"","strategicGoal":"","dayPlan":[{"day":"Day 1","objective":"","action":"","restrictions":[""],"expectedOutcome":""}],"entryConditions":[""],"exitConditions":[""]},"communicationGuide":{"communicationPrinciples":[""],"replyDirection":[""],"emotionalBoundary":[""],"prohibitedReplies":[""],"scenarioHandling":[{"scenario":"","guidance":""}]},"changeReason":"","newEvidence":[""],"strategyVersion":${(state.tacticalPlan?.strategyVersion ?? 0) + 1},"updatedAt":${Date.now()}}
必须包含完整Day1-Day7。输出还必须包含 currentSituation、changeReason、newEvidence；沟通字段使用 replyDirection、emotionalBoundary、prohibitedReplies、scenarioHandling。\n\n${facts}\n\n【战略重新评估请求】\n${reevaluation ? JSON.stringify(reevaluation) : '无，首次生成'}\n\n【当前旧TacticalPlan】\n${reevaluation ? JSON.stringify(state.tacticalPlan) : '无'}\n重新评估时必须以最新事实优先，并生成新版本；聊天AI无权自行改变战略。`, 0.12, signal, 4200);
  const parsed = extractJson(raw, 'TacticalPlan');
  const report = parsed.strategyReport && typeof parsed.strategyReport === 'object' ? parsed.strategyReport as Record<string, unknown> : {};
  const execution = parsed.executionPlan && typeof parsed.executionPlan === 'object' ? parsed.executionPlan as Record<string, unknown> : {};
  const communication = parsed.communicationGuide && typeof parsed.communicationGuide === 'object' ? parsed.communicationGuide as Record<string, unknown> : {};
  const strategyDecision = parseDecision({
    selectedStrategy: report.selectedStrategy,
    whySelected: report.strategyReason,
    strategyRisks: report.risks,
    supportingEvidence: report.supportingEvidence,
    contradictingEvidence: report.contradictingEvidence,
    uncertainFactors: report.uncertainFactors,
  });
  const rawDays = Array.isArray(execution.dayPlan) ? execution.dayPlan : [];
  let dynamicSevenDayPlan = parsePlan({
    currentPhase: strategyDecision.currentPhase,
    phaseWindow: execution.phaseWindow,
    phaseGoal: execution.strategicGoal,
    entryConditions: execution.entryConditions,
    exitConditions: execution.exitConditions,
    dayPlan: rawDays.map((value) => {
      const day = value && typeof value === 'object' ? value as Record<string, unknown> : {};
      return {
        day: day.day,
        goal: day.objective,
        allowedActions: text(day.action) ? [text(day.action)] : [],
        forbiddenActions: day.restrictions,
        nextStageTriggers: execution.exitConditions,
      };
    }),
  }, strategyDecision.currentPhase);
  dynamicSevenDayPlan = enforcePlanConsistency(strategyDecision, dynamicSevenDayPlan);
  const allowedActions = Array.from(new Set(dynamicSevenDayPlan.dayPlan.flatMap((day) => day.allowedActions).filter(Boolean)));
  const forbiddenActions = Array.from(new Set(dynamicSevenDayPlan.dayPlan.flatMap((day) => day.forbiddenActions).filter(Boolean)));
  const updatedAt = Date.now();
  const tacticalPlan: TacticalPlan = {
    strategyReport: {
      relationshipAssessment: text(report.relationshipAssessment),
      currentSituation: text(report.currentSituation),
      currentPhase: strategyDecision.currentPhase,
      coreProblem: text(report.coreProblem),
      selectedStrategy: strategyDecision.selectedStrategy,
      strategyReason: strategyDecision.whySelected,
      supportingEvidence: strategyDecision.supportingEvidence,
      contradictingEvidence: strategyDecision.contradictingEvidence,
      uncertainFactors: strategyDecision.uncertainFactors,
      risks: strategyDecision.strategyRisks,
      forbiddenActions,
      allowedActions,
    },
    executionPlan: {
      phaseWindow: dynamicSevenDayPlan.phaseWindow,
      strategicGoal: dynamicSevenDayPlan.phaseGoal || strategyDecision.whySelected,
      dayPlan: dynamicSevenDayPlan.dayPlan.map((day, index) => {
        const original = rawDays[index] && typeof rawDays[index] === 'object' ? rawDays[index] as Record<string, unknown> : {};
        return { day: day.day, objective: day.goal, action: day.allowedActions.join('；'), restrictions: day.forbiddenActions, expectedOutcome: text(original.expectedOutcome) };
      }),
      entryConditions: dynamicSevenDayPlan.entryConditions,
      exitConditions: dynamicSevenDayPlan.exitConditions,
    },
    communicationGuide: {
      communicationPrinciples: strings(communication.communicationPrinciples),
      replyDirection: strings(communication.replyDirection ?? communication.replyRules),
      emotionalBoundary: strings(communication.emotionalBoundary ?? communication.allowedExpressions),
      prohibitedReplies: strings(communication.prohibitedReplies ?? communication.forbiddenExpressions),
      scenarioHandling: (Array.isArray(communication.scenarioHandling ?? communication.scenarioGuidance)
        ? (communication.scenarioHandling ?? communication.scenarioGuidance) as unknown[]
        : []).flatMap((value: unknown) => {
        if (!value || typeof value !== 'object') return [];
        const item = value as Record<string, unknown>;
        return [{ scenario: text(item.scenario), guidance: text(item.guidance) }];
      }),
    },
    strategyVersion: (state.tacticalPlan?.strategyVersion ?? 0) + 1,
    previousStrategy: state.tacticalPlan ? {
      strategyVersion: state.tacticalPlan.strategyVersion,
      currentPhase: state.tacticalPlan.strategyReport.currentPhase,
      selectedStrategy: state.tacticalPlan.strategyReport.selectedStrategy,
      strategicGoal: state.tacticalPlan.executionPlan.strategicGoal,
      updatedAt: state.tacticalPlan.updatedAt,
    } : null,
    changeReason: text(parsed.changeReason) || reevaluation?.reason || '首次生成战术方案',
    newEvidence: strings(parsed.newEvidence).length ? strings(parsed.newEvidence) : (reevaluation?.newFacts ?? []),
    updatedAt,
  };
  return {
    relationshipAssessment: {
      currentRelationshipStage: '低互动观察期', relationshipWindow: tacticalPlan.executionPlan.phaseWindow, contactStatus: '', initiativeSide: '', emotionalTemperature: '',
      opportunitySignals: tacticalPlan.strategyReport.supportingEvidence, riskSignals: tacticalPlan.strategyReport.risks,
      uncertaintyFactors: tacticalPlan.strategyReport.uncertainFactors, confidence: 0, evidence: tacticalPlan.strategyReport.supportingEvidence,
    },
    strategyDecision,
    dynamicSevenDayPlan,
    selfCheck: { passed: true, issues: [], adjustments: [] },
    tacticalPlan,
  };
}
