import {
  CaseState,
  CustomerIntelligence,
  CustomerIntelligenceCurrentState,
  CustomerIntelligenceInsights,
  TurnDecision,
} from '../types';
import { CustomerIntelligencePatch } from './CustomerIntelligence';

function changedLines(
  current: CustomerIntelligence,
  currentState: Partial<CustomerIntelligenceCurrentState>,
  insights: Partial<CustomerIntelligenceInsights>
): string[] {
  const comparisons: Array<[string, string, string | undefined]> = [
    ['当前情绪', current.currentState.emotion, currentState.emotion],
    ['当前咨询阶段', current.currentState.consultationStage, currentState.consultationStage],
    ['信任程度', current.currentState.trustLevel, currentState.trustLevel],
    ['当前风险', current.currentState.currentRisk, currentState.currentRisk],
    ['核心问题', current.insights.coreProblem, insights.coreProblem],
    ['关系矛盾', current.insights.relationshipConflict, insights.relationshipConflict],
    ['心理需求', current.insights.psychologicalNeed, insights.psychologicalNeed],
    ['行为模式', current.insights.behaviorPattern, insights.behaviorPattern],
  ];

  return comparisons.flatMap(([label, previous, next]) => {
    if (!next || next === previous) return [];
    return [`- ${label}：${previous || '暂无判断'} → ${next}`];
  });
}

export function buildWeChatIntelligencePatch(
  current: CustomerIntelligence,
  caseState: CaseState,
  result: TurnDecision
): CustomerIntelligencePatch {
  const timestamp = Date.now();
  const currentState: Partial<CustomerIntelligenceCurrentState> = {
    ...(caseState.customerEmotion ? { emotion: caseState.customerEmotion } : {}),
    consultationStage: caseState.stage,
    ...(caseState.mentorTrust ? { trustLevel: caseState.mentorTrust } : {}),
    ...(caseState.primaryRisk ? { currentRisk: caseState.primaryRisk } : {}),
  };
  const insights: Partial<CustomerIntelligenceInsights> = {
    ...(caseState.coreProblem ? { coreProblem: caseState.coreProblem } : {}),
    ...(caseState.primaryConflict ? { relationshipConflict: caseState.primaryConflict } : {}),
    ...(caseState.customerNeed ? { psychologicalNeed: caseState.customerNeed } : {}),
  };

  const latestLines = [
    result.customerSummary ? `- 客户总结：${result.customerSummary}` : '',
    insights.coreProblem ? `- 核心问题：${insights.coreProblem}` : '',
    insights.relationshipConflict ? `- 关系矛盾：${insights.relationshipConflict}` : '',
    insights.psychologicalNeed ? `- 心理需求：${insights.psychologicalNeed}` : '',
    insights.behaviorPattern ? `- 行为模式：${insights.behaviorPattern}` : '',
    currentState.emotion ? `- 当前情绪：${currentState.emotion}` : '',
    currentState.currentRisk ? `- 当前风险：${currentState.currentRisk}` : '',
  ].filter(Boolean);
  const changes = changedLines(current, currentState, insights);
  const content = [
    '【本次最新认知】',
    ...(latestLines.length ? latestLines : ['- 本次未形成新的结构化认知']),
    '',
    '【相较上次变化】',
    ...(changes.length ? changes : ['- 本次核心认知无明显变化']),
  ].join('\n');

  return {
    currentState,
    insights,
    memories: [
      ...current.memories,
      {
        id: `memory_wechat_${timestamp}_${Math.random().toString(36).slice(2, 7)}`,
        source: 'wechatAI',
        timestamp,
        content,
      },
    ],
    sourceRecords: [
      ...current.sourceRecords.filter((record) => record.sourceModule !== 'wechatAI'),
      { sourceModule: 'wechatAI', updatedAt: timestamp },
    ],
  };
}
