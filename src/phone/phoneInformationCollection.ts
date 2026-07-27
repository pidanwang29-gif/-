import { generateRaw } from '../ai';
import {
  CASE_FIELD_KEYS,
  isValidEightQuestionCandidate,
  normalizeWhoBrokeUp,
} from '../case/CaseData';
import {
  CaseData,
  CaseFieldSources,
  CustomerIntelligence,
  PhoneInformationCollectionAnalysis,
  PhoneInformationCollectionFactUpdate,
  PhoneInputs,
} from '../types';

type RecordValue = Record<string, unknown>;

export interface PhoneInformationCollectionResult {
  analysis: PhoneInformationCollectionAnalysis;
  intelligencePatch: {
    currentState: {
      emotion?: string;
      trustLevel?: string;
      paymentIntent?: string;
      currentRisk?: string;
    };
    insights: {
      coreProblem?: string;
      relationshipConflict?: string;
      psychologicalNeed?: string;
      behaviorPattern?: string;
    };
  };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function object(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as RecordValue
    : {};
}

function extractJson(raw: string): RecordValue {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('电话信息采集AI未返回可解析的JSON。');
  const parsed = JSON.parse(match[0]) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('电话信息采集AI返回内容不是JSON对象。');
  }
  return parsed as RecordValue;
}

function parseFactUpdates(value: unknown): PhoneInformationCollectionFactUpdate[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const update = object(item);
    const field = text(update.field) as keyof CaseData;
    if (!CASE_FIELD_KEYS.includes(field)) return [];
    const value = text(update.value);
    const evidence = text(update.evidence);
    if (!value || !evidence) return [];
    const normalizedValue = field === 'whoBrokeUp'
      ? normalizeWhoBrokeUp(value) ?? value
      : value;
    return [{ field, value: normalizedValue, evidence }];
  });
}

function compact(value: string): string {
  return value.replace(/[\s，,、。.!！?？；;：:]/g, '').toLowerCase();
}

export function getVerifiedPhoneFactUpdates(
  updates: PhoneInformationCollectionFactUpdate[],
  phoneInputs: PhoneInputs,
  caseFieldSources: CaseFieldSources,
): Partial<CaseData> {
  const source = compact(Object.values(phoneInputs).join('\n'));
  const accepted: Partial<CaseData> = {};

  for (const update of updates) {
    if (caseFieldSources[update.field] !== 'empty') continue;
    const evidence = compact(update.evidence);
    if (!source || !evidence || (!source.includes(evidence) && !evidence.includes(source))) continue;
    if (!isValidEightQuestionCandidate(update.field, update.value)) continue;
    (accepted as Record<keyof CaseData, CaseData[keyof CaseData]>)[update.field] = update.value as CaseData[keyof CaseData];
  }

  return accepted;
}

function buildPrompt(
  caseData: CaseData,
  intelligence: CustomerIntelligence,
  phoneInputs: PhoneInputs,
): string {
  return `你是一名专业情感挽回导师。客户已经完成电话咨询。你的任务不是分析客户资料或给导师写建议，而是根据客户当前的关系情况，生成电话沟通中可以直接对客户使用的专业表达。

你的输出会被导师直接参考并转述给客户。所有内容必须像一名专业情感导师正在与客户电话沟通：使用“你”“你们”“对方”等面向客户的表达。禁止输出给导师看的建议、销售技巧、操作步骤、AI分析说明、内部判断、销售策略或成交方法。不要再次引导客户购买电话咨询。

【已确认CaseData】
${JSON.stringify(caseData)}

【CustomerIntelligence】
${JSON.stringify(intelligence)}

【本次电话深度线索，可为空】
${JSON.stringify(phoneInputs)}

诊断标准：
1. 电话深度线索为空时，仍基于CaseData和CustomerIntelligence完成诊断，不得要求补填。
2. 不按事实清单复述客户描述。每个模块都要帮助客户理解双方长期互动模式、分手真正原因、客户当前行为可能带来的影响、对方产生距离的原因和当前挽回阻碍。不得只停留在“沟通不好”“性格不合”“缺少信任”等表面标签。
3. 所有判断必须以已给事实为依据，并使用“从目前情况看”“更可能”“这可能说明”等限定表达不确定性。不得编造经历、第三者、成功率、绝对结论或未提供的动机。
4. 指出客户自身问题时要有批判性，但不能攻击、指责或贴标签。要帮助客户看到：过去看似在解决问题的行为，为什么可能反而让对方感到压力，并引导其理解改变方向。
5. 客户痛点突破点必须使用客户能理解的自然语言，帮助客户说出真正的无力感、困惑或害怕，例如不知道自己哪里做错、也不知道接下来怎么做。禁止使用内部专业术语、鸡汤、空泛建议或恐吓。
6. 完整关系问题诊断话术必须是可直接在电话中使用的连贯段落：先承接客户经历但不做简单安慰，再指出关系真实问题，解释过去行为为何没有效果，最后说明正确的调整方向并建立专业信任。不要把写作说明或策略提示混入话术。
7. 陪跑价值沟通话术必须直接面向客户：说明一次电话咨询可以帮助看清问题，但长期形成的相处模式需要持续分析，并根据对方反馈不断调整沟通、行为和节奏，避免再次错误操作，逐步恢复关系。禁止出现“买套餐”“购买服务”“付款”或强推表达。
8. 客户接受陪跑的价值切入话术，必须直接解释长期帮助的价值，帮助客户理解为什么只靠一次尝试往往难以稳定改变关系；不得写销售策略、成交步骤、报价建议、逼单方法或内部分析。
9. 客户疑虑回应话术必须直接回应客户可能提出的“价格贵”“怕没效果”“想自己试试”“不相信服务”等疑虑。语气专业、坦诚、不承诺结果、不施压；不得写成导师使用说明。
10. factUpdates只能提取本次电话深度线索中明确出现、可映射到八问字段的新事实。每项必须包含字段、值和原文evidence；不得猜测，不得覆盖已确认事实。
11. customerIntelligence只写分析性认知：痛点、行为模式、心理需求、关系冲突、情绪、信任、付费意向和风险。不得把年龄、时长、分手时间、提出方、联系状态等客观事实写入认知字段。
12. 不承诺挽回结果，不编造退款、成功率、服务价格或隐私政策。输出严格合法JSON，不要markdown、标题或解释。

JSON格式：
{
  "newInformationSummary":"仅总结本次电话线索中新增的明确内容；无新增则为空",
  "coreProblem":"导师直接向客户解释关系核心问题：从表面现象深入到互动模式和问题根源",
  "relationshipAnalysis":"导师直接向客户指出其自身问题：不攻击，解释具体行为为何可能让对方有压力，并给出认知改变方向",
  "psychologicalState":"导师直接向客户解释对方目前可能的心理状态：必须保留不确定性，不作绝对判断",
  "userPainPoints":"导师直接向客户指出其真正痛点：让客户感到被理解，并理解旧方法为何无效",
  "exRelationshipRisk":"导师直接向客户补充当前关系防御、行为风险或关键不确定性",
  "nextStageDirection":"关系问题诊断话术：一段完整、可直接电话使用的话，包含承接经历、指出问题、解释旧方法无效和正确方向",
  "followUpStrategy":"陪跑价值沟通话术：可直接对客户说，说明持续分析、根据反馈调整和避免再次错误操作的价值，不强推",
  "conversionAdvice":"客户接受陪跑的价值切入话术：可直接对客户说，帮助其理解长期帮助的价值，不含销售策略、成交或报价",
  "pricingDirection":"",
  "objectionHandlingDirection":"客户疑虑回应话术：直接回应价格、效果、自行尝试和信任顾虑，不施压、不承诺结果",
  "factUpdates":[{"field":"actions","value":"","evidence":""}],
  "intelligence":{
    "coreProblem":"",
    "relationshipConflict":"",
    "psychologicalNeed":"",
    "behaviorPattern":"",
    "emotion":"",
    "trustLevel":"",
    "paymentIntent":"",
    "currentRisk":""
  }
}`;
}

export async function collectPhoneInformation(
  caseData: CaseData,
  intelligence: CustomerIntelligence,
  phoneInputs: PhoneInputs,
  signal?: AbortSignal,
): Promise<PhoneInformationCollectionResult> {
  const raw = await generateRaw(
    buildPrompt(caseData, intelligence, phoneInputs),
    0.2,
    signal,
    1800,
    '你是一名专业情感挽回导师。只输出合法JSON。所有分析字段都必须是导师可直接对客户说的电话沟通内容，不得出现建议导师、内部判断、销售策略、成交方法、操作步骤或AI说明；不得编造事实、承诺结果、强推、报价或再次销售电话咨询，也不得把客观事实写入客户认知。',
    { deepseekThinking: 'disabled' },
  );
  const parsed = extractJson(raw);
  const intelligenceResult = object(parsed.intelligence);

  const analysis: PhoneInformationCollectionAnalysis = {
    newInformationSummary: text(parsed.newInformationSummary),
    userPainPoints: text(parsed.userPainPoints),
    coreProblem: text(parsed.coreProblem),
    relationshipAnalysis: text(parsed.relationshipAnalysis),
    psychologicalState: text(parsed.psychologicalState),
    exRelationshipRisk: text(parsed.exRelationshipRisk),
    nextStageDirection: text(parsed.nextStageDirection),
    followUpStrategy: text(parsed.followUpStrategy),
    conversionAdvice: text(parsed.conversionAdvice),
    pricingDirection: text(parsed.pricingDirection),
    objectionHandlingDirection: text(parsed.objectionHandlingDirection),
    factUpdates: parseFactUpdates(parsed.factUpdates),
    generatedAt: Date.now(),
  };

  return {
    analysis,
    intelligencePatch: {
      currentState: {
        ...(text(intelligenceResult.emotion) ? { emotion: text(intelligenceResult.emotion) } : {}),
        ...(text(intelligenceResult.trustLevel) ? { trustLevel: text(intelligenceResult.trustLevel) } : {}),
        ...(text(intelligenceResult.paymentIntent) ? { paymentIntent: text(intelligenceResult.paymentIntent) } : {}),
        ...(text(intelligenceResult.currentRisk) ? { currentRisk: text(intelligenceResult.currentRisk) } : {}),
      },
      insights: {
        ...(text(intelligenceResult.coreProblem) ? { coreProblem: text(intelligenceResult.coreProblem) } : {}),
        ...(text(intelligenceResult.relationshipConflict) ? { relationshipConflict: text(intelligenceResult.relationshipConflict) } : {}),
        ...(text(intelligenceResult.psychologicalNeed) ? { psychologicalNeed: text(intelligenceResult.psychologicalNeed) } : {}),
        ...(text(intelligenceResult.behaviorPattern) ? { behaviorPattern: text(intelligenceResult.behaviorPattern) } : {}),
      },
    },
  };
}

export function formatPhoneInformationCollectionAnalysis(analysis: PhoneInformationCollectionAnalysis): string {
  return [
    `【关系核心问题】\n${analysis.coreProblem || '暂无明确判断。'}`,
    `【客户自身问题】\n${analysis.relationshipAnalysis || '暂无明确判断。'}`,
    `【前任心理判断】\n${analysis.psychologicalState || '暂无明确判断。'}`,
    `【客户痛点突破点】\n${analysis.userPainPoints || '暂无明确判断。'}${analysis.exRelationshipRisk ? `\n${analysis.exRelationshipRisk}` : ''}`,
    `【导师诊断沟通话术】\n${analysis.nextStageDirection || '暂无明确话术。'}`,
    `【陪跑价值沟通话术】\n${analysis.followUpStrategy || '暂无明确话术。'}`,
    `【客户接受长期帮助的心理依据】\n${analysis.conversionAdvice || '暂无明确判断。'}${analysis.objectionHandlingDirection ? `\n${analysis.objectionHandlingDirection}` : ''}`,
  ].join('\n\n');
}
