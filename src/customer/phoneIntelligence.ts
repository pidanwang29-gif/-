import {
  CaseData,
  CustomerIntelligence,
  CustomerIntelligenceCurrentState,
  CustomerIntelligenceInsights,
  CustomerIntelligenceProfile,
  PhoneInputs,
  PhoneOutputs,
} from '../types';
import { CustomerIntelligencePatch } from './CustomerIntelligence';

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
    ['关系背景', current.profile.relationshipBackground, profile.relationshipBackground],
    ['当前情绪', current.currentState.emotion, currentState.emotion],
    ['咨询阶段', current.currentState.consultationStage, currentState.consultationStage],
    ['信任程度', current.currentState.trustLevel, currentState.trustLevel],
    ['付费意向', current.currentState.paymentIntent, currentState.paymentIntent],
    ['当前风险', current.currentState.currentRisk, currentState.currentRisk],
    ['核心问题', current.insights.coreProblem, insights.coreProblem],
    ['关系矛盾', current.insights.relationshipConflict, insights.relationshipConflict],
    ['行为模式', current.insights.behaviorPattern, insights.behaviorPattern],
  ];

  return comparisons.flatMap(([label, previous, next]) => {
    if (!next || next === previous) return [];
    return [`- ${label}：${previous || '暂无判断'} → ${next}`];
  });
}

function inferCurrentStateFromExplicitDetails(details: string): Partial<CustomerIntelligenceCurrentState> {
  const value = details.trim();
  if (!value) return {};

  const state: Partial<CustomerIntelligenceCurrentState> = {};
  if (/(崩溃|哭泣|哭了|焦虑|恐慌|害怕)/.test(value)) state.emotion = '电话中明确表现出强烈焦虑或脆弱情绪';
  else if (/(平静|冷静|情绪稳定)/.test(value)) state.emotion = '电话中情绪相对稳定';

  if (/(认可老师|认可导师|相信老师|相信导师|信任老师|信任导师)/.test(value)) {
    state.trustLevel = '已明确表达对导师的认可或信任';
  } else if (/(不信任老师|不信任导师|质疑老师|质疑导师)/.test(value)) {
    state.trustLevel = '对导师仍存在明确质疑';
  }

  if (/(愿意付费|准备付款|已经付款|决定报名|愿意签约|准备签约)/.test(value)) {
    state.paymentIntent = '已明确表达较强付费意向';
    state.consultationStage = '引导付费电话咨询期';
  } else if (/(价格高|费用高|没钱|暂不付费|不愿付费|考虑费用)/.test(value)) {
    state.paymentIntent = '存在明确费用顾虑或付费阻碍';
  }

  if (/(强烈抗拒|明确拒绝|情绪失控|再次纠缠|再次拉黑)/.test(value)) {
    state.currentRisk = '电话新增信息显示存在明确沟通或推进风险';
  }

  return state;
}

function outputMemory(outputs: PhoneOutputs): string[] {
  const items: Array<[string, string]> = [
    ['深度诊断', outputs.deepDiagnosis],
    ['60分钟通话流程', outputs.salesRhythm],
    ['异议处理A', outputs.objectionA],
    ['异议处理B', outputs.objectionB],
    ['异议处理C', outputs.objectionC],
    ['异议处理D', outputs.objectionD],
    ['异议处理E', outputs.objectionE],
  ];

  return items
    .filter(([, value]) => value.trim().length > 0)
    .map(([label, value]) => `【${label}】\n${value.trim()}`);
}

export function buildPhoneIntelligencePatch(
  current: CustomerIntelligence,
  caseData: CaseData,
  phoneInputs: PhoneInputs,
  outputs: PhoneOutputs
): CustomerIntelligencePatch {
  const timestamp = Date.now();

  // Only explicit case/phone facts update the durable customer model. Generated
  // sales strategy and suggested wording remain in memory and never become facts.
  const relationshipFacts = joinFacts([
    ['分手原因', caseData.breakupReason],
    ['争吵原因', caseData.fightTrigger],
    ['相处模式', phoneInputs.interactionMode],
    ['关键矛盾', phoneInputs.coreConflict],
    ['前任性格', phoneInputs.exPersonality],
    ['现实关系', phoneInputs.interestTies],
    ['电话新增事实', phoneInputs.liveDetails],
  ]);

  const profile: Partial<CustomerIntelligenceProfile> = relationshipFacts
    ? { relationshipBackground: relationshipFacts }
    : {};
  const currentState = inferCurrentStateFromExplicitDetails(phoneInputs.liveDetails);
  const insights: Partial<CustomerIntelligenceInsights> = {
    ...(phoneInputs.coreConflict.trim()
      ? { coreProblem: phoneInputs.coreConflict.trim(), relationshipConflict: phoneInputs.coreConflict.trim() }
      : {}),
    ...(phoneInputs.interactionMode.trim() ? { behaviorPattern: phoneInputs.interactionMode.trim() } : {}),
  };

  const changes = changedLines(current, profile, currentState, insights);
  const explicitFacts = joinFacts([
    ['相处模式', phoneInputs.interactionMode],
    ['关键矛盾', phoneInputs.coreConflict],
    ['前任性格', phoneInputs.exPersonality],
    ['现实关系', phoneInputs.interestTies],
    ['电话新增事实', phoneInputs.liveDetails],
  ]);
  const generatedMaterial = outputMemory(outputs);
  const content = [
    '【本次电话最新认知】',
    explicitFacts ? `- 明确客户信息：${explicitFacts}` : '- 本次未录入新的明确客户事实',
    phoneInputs.coreConflict.trim()
      ? `- 新发现问题：${phoneInputs.coreConflict.trim()}\n- 判断依据：电话端“关键矛盾”输入`
      : '- 新发现问题：暂无可独立确认的新事实',
    Object.keys(currentState).length > 0
      ? `- 客户状态更新依据：电话端“通话突发细节”中的明确表述`
      : '- 客户状态更新：未发现足够明确的状态证据，保留原判断',
    '',
    '【相比之前变化】',
    ...(changes.length ? changes : ['- 客户事实与核心认知无明确变化']),
    '',
    '【电话AI生成内容（仅供策略参考，不作为客户事实）】',
    ...(generatedMaterial.length ? generatedMaterial : ['暂无']),
  ].join('\n');

  return {
    profile,
    currentState,
    insights,
    memories: [
      ...current.memories,
      {
        id: `memory_phone_${timestamp}_${Math.random().toString(36).slice(2, 7)}`,
        source: 'phoneAI',
        timestamp,
        content,
      },
    ],
    sourceRecords: [
      ...current.sourceRecords.filter((record) => record.sourceModule !== 'phoneAI'),
      { sourceModule: 'phoneAI', updatedAt: timestamp },
    ],
  };
}
