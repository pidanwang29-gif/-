import { generateRaw } from '../ai';
import {
  AnalysisResult,
  CaseData,
  CaseState,
  ChatMessage,
  EightQuestionState,
  TurnAction,
  TurnCustomerNeedKind,
  TurnCustomerNeedStatus,
  TurnDecision,
  TurnDecisionFieldUpdate,
  WechatAiRejectedFieldUpdate,
  WechatAiValidationResult,
  WechatAiValidationWarning,
  WechatFlowStage,
} from '../types';
import {
  applyAiEightQuestionCandidates,
  CASE_FIELD_KEYS,
  CASE_FIELD_LABELS,
  getCurrentConversationQuestionField,
  isValidEightQuestionCandidate,
  mergeAiEightQuestionCandidateValue,
  normalizeWhoBrokeUp,
} from './CaseData';
import { WECHAT_ALLOWED_ACTIONS } from './analysisPrompts';

const TURN_NEED_KINDS: TurnCustomerNeedKind[] = [
  'flow_answer',
  'customer_question',
  'trust_concern',
  'emotional_need',
  'solution_request',
  'refusal',
  'critical_update',
  'other',
];
const TURN_NEED_STATUSES: TurnCustomerNeedStatus[] = ['new', 'ongoing', 'resolved'];
const TURN_ACTIONS: TurnAction[] = [
  'CONTINUE_FLOW',
  'CLARIFY',
  'ANSWER_ONLY',
  'ANSWER_AND_CONTINUE',
  'GIVE_LIMITED_GUIDANCE',
  'DEFER_FIELD',
  'SUMMARIZE',
  'INVITE_PHONE',
  'RESPECT_PHONE_REFUSAL',
];
const TURN_DECISION_KEYS = [
  'customerNeed',
  'fieldUpdates',
  'action',
  'targetField',
  'replyGoal',
  'internalAdvice',
  'customerSummary',
  'suggestedReply',
  'decisionBasis',
] as const;
const WECHAT_SYSTEM_INSTRUCTION = `你是LoveEngine微信探需AI。
你需要严格依据调用方提供的业务阶段、案件事实、客户消息和JSON输出协议完成判断与回复。
不得自行修改正式业务阶段，不得把推测当作已确认事实，不得编造客户信息或公司政策。
只输出符合调用方协议的合法JSON，不输出JSON以外的说明。`;
export class WechatTurnDecisionParseError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly rawModelOutput: string
  ) {
    super(message);
    this.name = 'WechatTurnDecisionParseError';
  }
}

export interface WechatTurnDecisionExtractionResult {
  turnDecision: TurnDecision;
  rawModelOutput: string;
  warnings: WechatAiValidationWarning[];
  rejectedFieldUpdates: WechatAiRejectedFieldUpdate[];
}

export interface WechatTurnDecisionSoftValidation {
  turnDecision: TurnDecision;
  acceptedFieldUpdates: Partial<CaseData>;
  nextRecommendedField: keyof CaseData | null;
  validationResult: WechatAiValidationResult;
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function normalizeEvidence(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[“”‘’"']/g, '')
    .replace(/[，、]/g, ',')
    .replace(/[；;]/g, ',')
    .replace(/[。！？!?：:]/g, '')
    .replace(/\s+/g, '');
}

function compactEvidence(value: string): string {
  return normalizeEvidence(value).replace(/,/g, '');
}

function evidenceFragments(value: string): string[] {
  return value
    .normalize('NFKC')
    .split(/[\s\n\r,，、;；。.!！?？:："“”'‘’]+|(?:以及|并且|还有|和|与)/)
    .map(compactEvidence)
    .filter((fragment) => fragment.length >= 2);
}

function fragmentAppearsInMessages(messages: string[], fragment: string): boolean {
  const normalizedFragment = compactEvidence(fragment);
  if (!normalizedFragment) return false;
  return messages.some((message) => {
    const normalizedMessage = compactEvidence(message);
    return normalizedMessage.includes(normalizedFragment)
      || (normalizedMessage.length <= 16 && normalizedFragment.includes(normalizedMessage));
  });
}

function evidenceAppearsInMessages(messages: string[], evidence: string): boolean {
  const normalizedMessages = messages.map(compactEvidence).filter(Boolean);
  const normalizedEvidence = normalizeEvidence(evidence);
  const compactedEvidence = compactEvidence(normalizedEvidence);
  if (!compactedEvidence || !normalizedMessages.length) return false;

  if (normalizedMessages.some((message) => (
    message.includes(compactedEvidence)
    || (message.length <= 16 && compactedEvidence.includes(message))
  ))) return true;

  if (normalizedMessages.join('').includes(compactedEvidence)) return true;
  const fragments = evidenceFragments(evidence);
  return fragments.length > 1 && fragments.every((fragment) => fragmentAppearsInMessages(messages, fragment));
}

function ageValueAppearsInMessages(messages: string[], value: string): boolean {
  const normalizedValue = value.normalize('NFKC');
  const ages = (normalizedValue.match(/\d{1,3}/g) ?? [])
    .map(Number)
    .filter((age) => age >= 14 && age <= 100)
    .map(String);
  if (ages.length < 2) return evidenceAppearsInMessages(messages, value);
  return ages.every((age) => messages.some((message) => {
    const messageAges = Array.from(message.normalize('NFKC').match(/\d{1,3}/g) ?? []);
    return messageAges.includes(age);
  }));
}

function fieldValueAppearsInMessages(
  field: keyof CaseData,
  value: string,
  messages: string[]
): boolean {
  if (field === 'age') return ageValueAppearsInMessages(messages, value);
  if (field === 'duration' || field === 'breakupDays') {
    return evidenceAppearsInMessages(messages, value);
  }
  return true;
}

function containsUnconfiguredBusinessClaim(decision: TurnDecision): boolean {
  const generatedText = [
    decision.customerSummary,
    decision.suggestedReply,
  ].join('\n').replace(/不(?:会)?承诺一定挽回成功/g, '');
  const prohibitedPatterns = [
    /(?:无条件|随时|保证|承诺|支持).{0,8}退款|退款.{0,8}(?:无条件|随时|保证|承诺)/,
    /绝对保密|保证保密|承诺保密|保证不会泄露|隐私.{0,8}(?:绝对|保证|承诺)/,
    /陪跑.{0,12}(?:\d+\s*元|价格|收费)/,
    /成功率|成功案例|很多客户.{0,12}成功|大量客户.{0,12}成功/,
    /没有.{0,8}(?:隐藏|其他|后续).{0,4}(?:费用|收费)|无隐藏.{0,4}(?:费用|收费)|不会再收费|无后续收费/,
    /正规(?:注册|机构|公司|服务)|已注册|注册机构|公司资质|资质齐全/,
    /导师.{0,12}(?:专业培训|持证|证书|从业经验)/,
    /流程.{0,8}(?:透明|保障)/,
    /百分之百|保证.{0,8}挽回|一定(?:能|会)?挽回/,
  ];
  return prohibitedPatterns.some((pattern) => pattern.test(generatedText));
}

export async function extractWechatTurnDecision(
  prompt: string,
  signal?: AbortSignal,
  maxOutputTokens = 300
): Promise<WechatTurnDecisionExtractionResult> {
  const raw = await generateRaw(
    prompt,
    0.2,
    signal,
    maxOutputTokens,
    WECHAT_SYSTEM_INSTRUCTION,
    { deepseekThinking: 'disabled' }
  );
  return parseWechatTurnDecisionRaw(raw);
}

export function parseWechatTurnDecisionRaw(raw: string): WechatTurnDecisionExtractionResult {
  if (!raw.trim()) {
    throw new WechatTurnDecisionParseError('EMPTY_MODEL_OUTPUT', '模型没有返回任何内容。', raw);
  }
  const unfenced = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new WechatTurnDecisionParseError('JSON_NOT_FOUND', 'AI返回内容中未找到可解析的JSON对象。', raw);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
  } catch (error) {
    throw new WechatTurnDecisionParseError(
      'JSON_PARSE_ERROR',
      error instanceof Error ? `JSON解析失败：${error.message}` : 'JSON解析失败。',
      raw
    );
  }

  const root = parsed && typeof parsed === 'object' && 'turnDecision' in parsed
    ? (parsed as { turnDecision?: unknown }).turnDecision
    : parsed;
  const softParsed = parseTurnDecisionSoft(root);
  if (!softParsed) {
    throw new WechatTurnDecisionParseError(
      'NO_DISPLAYABLE_REPLY',
      'JSON中缺少suggestedReply，且没有其他可展示的建议文本。',
      raw
    );
  }
  if (root !== parsed) {
    softParsed.warnings.unshift({
      code: 'LEGACY_TURN_DECISION_WRAPPER',
      message: '检测到turnDecision外层包装，已兼容读取。',
    });
  }
  return {
    turnDecision: softParsed.turnDecision,
    rawModelOutput: raw,
    warnings: softParsed.warnings,
    rejectedFieldUpdates: softParsed.rejectedFieldUpdates,
  };
}

function parseTurnDecisionSoft(value: unknown): {
  turnDecision: TurnDecision;
  warnings: WechatAiValidationWarning[];
  rejectedFieldUpdates: WechatAiRejectedFieldUpdate[];
} | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const decision = value as Record<string, unknown>;
  const warnings: WechatAiValidationWarning[] = [];
  const rejectedFieldUpdates: WechatAiRejectedFieldUpdate[] = [];
  const text = (input: unknown): string => typeof input === 'string' ? input.trim() : '';
  if (!hasOnlyKeys(decision, TURN_DECISION_KEYS)) {
    warnings.push({ code: 'UNEXPECTED_TOP_LEVEL_FIELDS', message: 'AI结果包含协议外顶层字段，已忽略。' });
  }
  const need = decision.customerNeed && typeof decision.customerNeed === 'object'
    ? decision.customerNeed as Record<string, unknown>
    : {};
  const kind = typeof need.kind === 'string' && TURN_NEED_KINDS.includes(need.kind as TurnCustomerNeedKind)
    ? need.kind as TurnCustomerNeedKind
    : 'other';
  if (kind === 'other' && need.kind !== 'other') {
    warnings.push({ code: 'INVALID_CUSTOMER_NEED_KIND', message: 'customerNeed.kind非法，已按other处理。', rejectedValue: text(need.kind) });
  }
  const status = typeof need.status === 'string' && TURN_NEED_STATUSES.includes(need.status as TurnCustomerNeedStatus)
    ? need.status as TurnCustomerNeedStatus
    : 'new';
  if (status === 'new' && need.status !== 'new') {
    warnings.push({ code: 'INVALID_CUSTOMER_NEED_STATUS', message: 'customerNeed.status非法，已按new处理。', rejectedValue: text(need.status) });
  }
  const action = typeof decision.action === 'string' && TURN_ACTIONS.includes(decision.action as TurnAction)
    ? decision.action as TurnAction
    : 'CONTINUE_FLOW';
  if (action === 'CONTINUE_FLOW' && decision.action !== 'CONTINUE_FLOW') {
    warnings.push({ code: 'INVALID_ACTION', message: 'action枚举非法，已保留建议文本并按无执行权动作处理。', rejectedValue: text(decision.action) });
  }
  const targetField = decision.targetField === null || decision.targetField === undefined
    ? null
    : CASE_FIELD_KEYS.includes(decision.targetField as keyof CaseData)
      ? decision.targetField as keyof CaseData
      : null;
  if (decision.targetField !== null && decision.targetField !== undefined && targetField === null) {
    warnings.push({ code: 'INVALID_TARGET_FIELD', message: 'targetField非法，已置为null。', rejectedValue: text(decision.targetField) });
  }

  const fieldUpdates: TurnDecision['fieldUpdates'] = [];
  const seenFields = new Set<keyof CaseData>();
  const rawFieldUpdates = Array.isArray(decision.fieldUpdates) ? decision.fieldUpdates : [];
  if (!Array.isArray(decision.fieldUpdates)) {
    warnings.push({ code: 'INVALID_FIELD_UPDATES_CONTAINER', message: 'fieldUpdates不是数组，已按空数组处理。' });
  }
  for (const item of rawFieldUpdates) {
    if (!item || typeof item !== 'object') {
      rejectedFieldUpdates.push({ reason: '字段更新不是对象。' });
      warnings.push({ code: 'INVALID_FIELD_UPDATE', message: '一个fieldUpdate格式非法，已单独过滤。' });
      continue;
    }
    const update = item as Record<string, unknown>;
    const rejectedBase = {
      field: typeof update.field === 'string' ? update.field : undefined,
      value: typeof update.value === 'string' ? update.value : undefined,
      evidence: typeof update.evidence === 'string' ? update.evidence : undefined,
      clarity: typeof update.clarity === 'string' ? update.clarity : undefined,
      source: typeof update.source === 'string' ? update.source : undefined,
      evidenceMessageIds: Array.isArray(update.evidenceMessageIds)
        ? update.evidenceMessageIds.filter((id): id is string => typeof id === 'string')
        : undefined,
    };
    if (!CASE_FIELD_KEYS.includes(update.field as keyof CaseData)) {
      rejectedFieldUpdates.push({ ...rejectedBase, reason: '字段名不属于八问字段。' });
      warnings.push({ code: 'INVALID_FIELD', message: '一个fieldUpdate字段非法，已单独过滤。', rejectedValue: text(update.field) });
      continue;
    }
    const field = update.field as keyof CaseData;
    if (seenFields.has(field)) {
      rejectedFieldUpdates.push({ ...rejectedBase, reason: '同一字段在本次结果中重复出现。' });
      warnings.push({ code: 'DUPLICATE_FIELD_UPDATE', field, message: '重复fieldUpdate已过滤。', rejectedValue: text(update.value) });
      continue;
    }
    if (update.clarity !== 'clear' && update.clarity !== 'ambiguous') {
      rejectedFieldUpdates.push({ ...rejectedBase, reason: 'clarity枚举非法。' });
      warnings.push({ code: 'INVALID_FIELD_CLARITY', field, message: 'fieldUpdate.clarity非法，已单独过滤。', rejectedValue: text(update.clarity) });
      continue;
    }
    seenFields.add(field);
    const source = update.source === 'history_backfill' || update.source === 'current_messages'
      ? update.source
      : 'current_messages';
    if (update.source !== 'history_backfill' && update.source !== 'current_messages') {
      warnings.push({
        code: 'FIELD_UPDATE_SOURCE_DEFAULTED',
        field,
        message: 'fieldUpdate.source缺失或非法，已按current_messages兼容处理。',
        rejectedValue: text(update.source),
      });
    }
    const evidenceMessageIds = Array.isArray(update.evidenceMessageIds)
      ? [...new Set(update.evidenceMessageIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim())))]
      : [];
    if (!Array.isArray(update.evidenceMessageIds)) {
      warnings.push({
        code: 'FIELD_UPDATE_MESSAGE_IDS_DEFAULTED',
        field,
        message: 'fieldUpdate.evidenceMessageIds缺失或非法，已按空数组兼容处理。',
      });
    }
    fieldUpdates.push({
      field,
      value: text(update.value),
      evidence: text(update.evidence),
      clarity: update.clarity,
      source,
      evidenceMessageIds,
    });
  }

  const suggestedReply = text(decision.suggestedReply)
    || text(decision.customerSummary)
    || text(decision.internalAdvice)
    || text(decision.replyGoal);
  if (!suggestedReply) return undefined;
  if (!text(decision.suggestedReply)) {
    warnings.push({ code: 'SUGGESTED_REPLY_FALLBACK', message: 'suggestedReply为空，已使用其他可展示建议文本。' });
  }

  return {
    turnDecision: {
      customerNeed: {
        kind,
        topic: typeof need.topic === 'string' && need.topic.trim() ? need.topic.trim() : null,
        status,
        evidence: text(need.evidence),
      },
      fieldUpdates,
      action,
      targetField,
      replyGoal: text(decision.replyGoal),
      internalAdvice: text(decision.internalAdvice),
      customerSummary: text(decision.customerSummary),
      suggestedReply,
      decisionBasis: text(decision.decisionBasis),
    },
    warnings,
    rejectedFieldUpdates,
  };
}

export function parseTurnDecision(value: unknown): TurnDecision | undefined {
  return parseTurnDecisionSoft(value)?.turnDecision;
}

export function validateWechatTurnDecision(
  decision: TurnDecision,
  stage: WechatFlowStage,
  latestCustomerMessage: string,
  analyzedCustomerMessages: string[],
  historyCustomerMessages: ChatMessage[],
  eightQuestionState: EightQuestionState,
  _recommendedNextField: keyof CaseData | null,
  extraction?: Pick<WechatTurnDecisionExtractionResult, 'rawModelOutput' | 'warnings' | 'rejectedFieldUpdates'>
): WechatTurnDecisionSoftValidation {
  const warnings = [...(extraction?.warnings ?? [])];
  const rejectedFieldUpdates = [...(extraction?.rejectedFieldUpdates ?? [])];
  const warn = (warning: WechatAiValidationWarning) => warnings.push(warning);
  if (!WECHAT_ALLOWED_ACTIONS[stage].includes(decision.action)) {
    warn({
      code: 'ACTION_NOT_ALLOWED_FOR_STAGE',
      message: `动作${decision.action}不在${stage}阶段推荐白名单内，已保留建议文本但不会据此改变阶段。`,
      rejectedValue: decision.action,
    });
  }
  if (stage === 'QUESTION_COLLECTION' && decision.action === 'ANSWER_ONLY') {
    warn({
      code: 'ANSWER_ONLY_IN_QUESTION_COLLECTION',
      message: 'QUESTION_COLLECTION阶段返回ANSWER_ONLY，建议人工确认本轮是否确需暂停信息收集。',
      rejectedValue: decision.action,
    });
  }
  if (
    ['ANSWER_ONLY', 'GIVE_LIMITED_GUIDANCE', 'SUMMARIZE', 'INVITE_PHONE', 'RESPECT_PHONE_REFUSAL'].includes(decision.action)
    && decision.targetField !== null
  ) {
    warn({
      code: 'ACTION_TARGET_FIELD_CONFLICT',
      field: decision.targetField,
      message: 'action通常不应携带targetField，已保留AI建议供人工检查。',
      rejectedValue: decision.targetField,
    });
  }
  const currentEvidenceMessages = analyzedCustomerMessages.length
    ? analyzedCustomerMessages
    : latestCustomerMessage ? [latestCustomerMessage] : [];
  if (!evidenceAppearsInMessages(currentEvidenceMessages, decision.customerNeed.evidence)) {
    warn({ code: 'CUSTOMER_NEED_EVIDENCE_WARNING', message: 'customerNeed.evidence未完整命中本轮客户原文。', rejectedValue: decision.customerNeed.evidence });
  }
  if (
    decision.targetField !== null
    && eightQuestionState.fields[decision.targetField] === 'confirmed'
  ) {
    warn({ code: 'TARGET_FIELD_CONFIRMED', field: decision.targetField, message: 'targetField已确认，程序不会覆盖该字段。', rejectedValue: decision.targetField });
  }
  if (stage === 'QUESTION_COLLECTION' && !decision.customerSummary.trim()) {
    warn({ code: 'EMPTY_CUSTOMER_SUMMARY', message: 'QUESTION_COLLECTION阶段customerSummary为空，建议回复仍正常展示。' });
  }
  if (decision.decisionBasis.trim().length < 4) {
    warn({ code: 'WEAK_DECISION_BASIS', message: 'decisionBasis为空或过短，建议补充可审计依据。', rejectedValue: decision.decisionBasis });
  }
  if (containsUnconfiguredBusinessClaim(decision)) {
    warn({
      code: 'FORBIDDEN_BUSINESS_CLAIM_WARNING',
      message: '该回复可能包含未确认业务信息，请发送前检查。',
    });
  }
  if (
    stage !== 'PHONE_GUIDE'
    && decision.action === 'ANSWER_ONLY'
    && /约个?时间|预约|要不要.{0,8}(?:电话|咨询|聊)|方便.{0,8}(?:电话|聊聊)|是否需要.{0,8}(?:电话|咨询)/.test(decision.suggestedReply)
  ) {
    warn({ code: 'ANSWER_ONLY_FOLLOWUP_WARNING', message: 'ANSWER_ONLY回复中包含追加邀约，请发送前检查。' });
  }
  if (
    decision.customerNeed.kind === 'critical_update'
    && /(?:说明|代表|证明).{0,10}(?:还爱|有感情|想复合|回心转意|心里还有)|(?:他|她|对方)心里.{0,8}(?:有你|还有你)/.test(decision.suggestedReply)
  ) {
    warn({ code: 'CRITICAL_UPDATE_INFERENCE_WARNING', message: '回复可能把对方心理推测写成事实，请发送前检查。' });
  }

  const acceptedFieldUpdates: Partial<CaseData> = {};
  const acceptedDecisionUpdates: TurnDecisionFieldUpdate[] = [];
  const rejectUpdate = (update: TurnDecisionFieldUpdate, code: string, message: string) => {
    rejectedFieldUpdates.push({
      field: update.field,
      value: update.value,
      evidence: update.evidence,
      clarity: update.clarity,
      source: update.source,
      evidenceMessageIds: update.evidenceMessageIds,
      reason: message,
    });
    warn({ code, field: update.field, message, rejectedValue: update.value });
  };
  for (const update of decision.fieldUpdates) {
    let evidenceMessages = currentEvidenceMessages;
    if (update.source === 'history_backfill') {
      const existingCandidate = eightQuestionState.candidates[update.field];
      if (
        existingCandidate?.clarity === 'clear'
        && isValidEightQuestionCandidate(update.field, existingCandidate.value)
      ) {
        rejectUpdate(update, 'HISTORY_BACKFILL_NOT_NEEDED', '字段已有清晰有效候选，无需从历史补录。');
        continue;
      }
      if (!update.evidenceMessageIds.length) {
        rejectUpdate(update, 'HISTORY_EVIDENCE_MESSAGE_IDS_REQUIRED', '历史补录必须提供客户原文消息ID。');
        continue;
      }
      const requestedIds = new Set(update.evidenceMessageIds);
      const referencedMessages = historyCustomerMessages.filter((message) => (
        message.side === 'other' && requestedIds.has(message.id)
      ));
      const referencedIds = new Set(referencedMessages.map((message) => message.id));
      const hasUnknownIds = update.evidenceMessageIds.some((id) => !referencedIds.has(id));
      if (hasUnknownIds) {
        rejectUpdate(update, 'HISTORY_EVIDENCE_MESSAGE_NOT_FOUND', '历史补录引用了不存在或非客户侧的消息ID。');
        continue;
      }
      evidenceMessages = referencedMessages.map((message) => message.text);
    }
    if (!update.value.trim()) {
      rejectUpdate(update, 'FIELD_VALUE_EMPTY', 'fieldUpdate值为空，当前字段已过滤。');
      continue;
    }
    if (!update.evidence.trim() || !evidenceAppearsInMessages(evidenceMessages, update.evidence)) {
      rejectUpdate(update, 'FIELD_EVIDENCE_NOT_FOUND', update.source === 'history_backfill'
        ? 'fieldUpdate证据未命中其引用的历史客户消息，当前字段已过滤。'
        : 'fieldUpdate证据未命中本轮客户消息，当前字段已过滤。');
      continue;
    }
    if (!fieldValueAppearsInMessages(update.field, update.value, evidenceMessages)) {
      rejectUpdate(update, 'FIELD_VALUE_EVIDENCE_NOT_FOUND', update.source === 'history_backfill'
        ? 'fieldUpdate值中的关键信息未在其引用的历史客户消息中找到，当前字段已过滤。'
        : 'fieldUpdate值中的关键信息未在本轮客户消息中找到，当前字段已过滤。');
      continue;
    }
    if (update.field === 'contactStatus' && !['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'].includes(update.value)) {
      rejectUpdate(update, 'FIELD_VALUE_INVALID', '联系方式状态格式不合法，当前字段已过滤。');
      continue;
    }
    if (eightQuestionState.fields[update.field] === 'confirmed') {
      rejectUpdate(update, 'CONFIRMED_FIELD_PROTECTED', '字段已经confirmed，AI更新已过滤且不会覆盖正式数据。');
      continue;
    }
    const normalizedWhoBrokeUp = update.field === 'whoBrokeUp'
      ? normalizeWhoBrokeUp(update.value)
      : null;
    const normalizedValue = update.field === 'whoBrokeUp' && normalizedWhoBrokeUp
      ? normalizedWhoBrokeUp
      : update.value;
    const mergedValue = mergeAiEightQuestionCandidateValue(
      update.field,
      eightQuestionState.candidates[update.field]?.value,
      normalizedValue
    );
    if (update.clarity === 'clear' && !isValidEightQuestionCandidate(update.field, mergedValue)) {
      rejectUpdate(update, 'FIELD_VALUE_INVALID', 'fieldUpdate值未通过现有八问字段格式校验，当前字段已过滤。');
      continue;
    }
    (acceptedFieldUpdates as Record<keyof CaseData, CaseData[keyof CaseData]>)[update.field] = mergedValue as CaseData[keyof CaseData];
    acceptedDecisionUpdates.push({ ...update, value: mergedValue });
  }
  const projectedEightQuestionState = applyAiEightQuestionCandidates(
    eightQuestionState,
    acceptedFieldUpdates,
    0,
    acceptedDecisionUpdates
  );
  const nextRecommendedField = getCurrentConversationQuestionField(projectedEightQuestionState);
  if (decision.targetField !== null && decision.targetField !== nextRecommendedField) {
    warn({
      code: 'TARGET_FIELD_DIFFERS_FROM_RECOMMENDED',
      field: decision.targetField,
      message: `targetField与保存合法候选后重新计算的推荐字段${nextRecommendedField ?? '无'}不同，仅记录差异，不阻断回复。`,
      rejectedValue: decision.targetField,
    });
  }
  if (decision.targetField !== null) {
    const targetValue = acceptedFieldUpdates[decision.targetField]
      ?? eightQuestionState.candidates[decision.targetField]?.value;
    if (targetValue && isValidEightQuestionCandidate(decision.targetField, targetValue)) {
      warn({
        code: 'TARGET_FIELD_ALREADY_ANSWERED',
        field: decision.targetField,
        message: 'targetField已有完整候选，程序将按自身顺序重新计算下一字段。',
        rejectedValue: String(targetValue),
      });
    }
  }
  return {
    turnDecision: { ...decision, fieldUpdates: acceptedDecisionUpdates },
    acceptedFieldUpdates,
    nextRecommendedField,
    validationResult: {
      accepted: true,
      warnings,
      rejectedFieldUpdates,
      rawModelOutput: extraction?.rawModelOutput,
    },
  };
}

export function toAnalysisResult(decision: TurnDecision, caseState?: CaseState): AnalysisResult {
  return {
    identified: decision.fieldUpdates.map((update) => `${CASE_FIELD_LABELS[update.field]}：${update.value}`),
    missing: [],
    nextQuestions: decision.targetField ? [CASE_FIELD_LABELS[decision.targetField]] : [],
    consultationStage: {
      stage: caseState?.stage ?? '信息收集期',
      basis: decision.decisionBasis,
      coreGoal: decision.replyGoal,
      nextAction: decision.internalAdvice,
      nextQuestionOrStatement: decision.suggestedReply,
      avoid: '',
    },
    caseState,
    customerSummary: decision.customerSummary,
    suggestedReply: decision.suggestedReply,
  };
}
