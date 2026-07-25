import { CaseExtraction } from '../case/caseSync';
import {
  CaseData,
  CaseState,
  CustomerIntelligence,
  CustomerIntelligenceCurrentState,
  CustomerIntelligenceInsights,
  CustomerIntelligenceProfile,
} from '../types';
import { CustomerIntelligencePatch } from './CustomerIntelligence';

const CONTACT_LABELS: Record<CaseData['contactStatus'], string> = {
  normal: '微信联系正常',
  wechat_blocked: '微信被拉黑',
  wechat_deleted: '微信被删除',
  phone_blocked: '电话拒接或全网拉黑',
};

function joinFacts(items: Array<[string, string]>): string {
  return items
    .filter(([, value]) => value.trim().length > 0)
    .map(([label, value]) => `${label}：${value.trim()}`)
    .join('；');
}

function changedLines(
  current: CustomerIntelligence,
  profile: Partial<CustomerIntelligenceProfile>,
  currentState: Partial<CustomerIntelligenceCurrentState>,
  insights: Partial<CustomerIntelligenceInsights>
): string[] {
  const comparisons: Array<[string, string, string | undefined]> = [
    ['基础情况', current.profile.basicSituation, profile.basicSituation],
    ['关系背景', current.profile.relationshipBackground, profile.relationshipBackground],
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
  caseData: CaseData,
  caseState: CaseState,
  result: CaseExtraction
): CustomerIntelligencePatch {
  const timestamp = Date.now();
  const basicSituation = joinFacts([
    ['双方年龄', caseData.age],
    ['恋爱时间', caseData.duration],
    ['分手多久', caseData.breakupDays],
  ]);
  const relationshipBackground = joinFacts([
    ['分手原因', caseData.breakupReason],
    ['争吵原因', caseData.fightTrigger],
    ['分手提出方', caseData.whoBrokeUp],
    ['联系状态', CONTACT_LABELS[caseData.contactStatus]],
  ]);

  const profile: Partial<CustomerIntelligenceProfile> = {
    ...(basicSituation ? { basicSituation } : {}),
    ...(relationshipBackground ? { relationshipBackground } : {}),
  };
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
    ...(caseData.actions ? { behaviorPattern: caseData.actions } : {}),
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
  const changes = changedLines(current, profile, currentState, insights);
  const content = [
    '【本次最新认知】',
    ...(latestLines.length ? latestLines : ['- 本次未形成新的结构化认知']),
    '',
    '【相较上次变化】',
    ...(changes.length ? changes : ['- 本次核心认知无明显变化']),
  ].join('\n');

  return {
    profile,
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
