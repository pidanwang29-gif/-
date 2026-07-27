import { generateRaw } from '../ai';
import { AppState, CurrentTutorStrategy, CustomerIntelligence, StrategyReevaluationRequest, TacticalPlan, TutorChat, TutorChatAnalysisResult, TutorChatDailyReview, TutorChatMemorySummary, TutorChatMessage, TutorChatTask, TutorDecision, TutorEventRecord, TutorNextConversationGuide, TutorTaskRecommendation, TutorTodayAnalysis, TutorTodayExecutionPlan } from '../types';

export interface TutorChatAIResult extends TutorChatAnalysisResult {
  aiSuggestion: string;
  taskRecommendation: TutorTaskRecommendation;
}

export interface TutorTodayAnalysisResult {
  todayAnalysis: TutorTodayAnalysis;
  todayExecutionPlan: TutorTodayExecutionPlan;
  stateUpdate: {
    serviceStage: TutorChat['serviceStage'];
    currentGoal: string;
    currentRisk: string;
    todayFocus: string;
  };
}

export interface TutorDailyReviewResult {
  dailyReview: Omit<TutorChatDailyReview, 'id' | 'date' | 'source' | 'createdAt'>;
  currentStateProposal: { confirmedLongTermChange: boolean; emotion: string; currentRisk: string; basis: string };
}

export interface TutorReplySuggestionResult {
  content: string;
  purpose: string;
  cautions: string;
  strategyAlignment: string;
  nextConversationGuide: TutorNextConversationGuide;
  expectedCustomerReaction: string;
  conversationGoal: string;
  completedSteps: string[];
  continuityJudgment: 'new_issue' | 'continuation' | 'goal_completed' | 'new_fact';
  strategyReevaluationRequest: StrategyReevaluationRequest | null;
}

interface ReplyTransitionDecision {
  previousPurposeCompleted: boolean;
  hasNewInformation: boolean;
  processingStage: '情绪承接阶段' | '信息收集阶段' | '事实验证阶段' | '行动指导阶段' | '关系推进阶段';
  relationToPrevious: 'new_issue' | 'continuation' | 'goal_completed' | 'new_fact';
  decisionReason: string;
  nextReplyGoal: string;
  prohibitedRepetition: string[];
  strategyReevaluationRequired: boolean;
  newFacts: string[];
  strategyConflicts: string[];
  riskChanges: string[];
  reevaluationReason: string;
}
export interface TutorDecisionOutcome {
  decision: TutorDecision | null;
  eventRecord: TutorEventRecord | null;
  eventLevel: 1 | 2 | 3;
}

const RECENT_MESSAGE_COUNT = 50;
const MEMORY_COUNT = 3;
const FIELD_LIMIT = 1200;

function clip(value: string, limit = FIELD_LIMIT): string {
  const text = value.trim();
  return text.length <= limit ? text : `${text.slice(0, limit)}…`;
}

function formatMessage(message: TutorChatMessage): string {
  return `[${new Date(message.sentAt).toLocaleString('zh-CN')}] ${message.side === 'client' ? '客户' : '导师'}：${clip(message.text, 1000)}`;
}

function buildSummaryContext(summaries: TutorChatMemorySummary[]): string {
  const selected = summaries.slice(-5);
  return selected.length
    ? selected.map((summary) => `- ${summary.period}：关键事件=${clip(summary.keyEvents, 500)}；情绪=${clip(summary.customerEmotion, 300)}；问题=${clip(summary.mainProblems, 400)}；已执行=${clip(summary.executedActions, 300)}；待解决=${clip(summary.unresolvedProblems, 400)}；风险=${clip(summary.importantRisks, 300)}`).join('\n')
    : '暂无历史摘要';
}

function buildHistoryContext(messages: TutorChatMessage[], excludeLatest = true, summaries: TutorChatMemorySummary[] = []): string {
  const protectedMessages = excludeLatest ? messages.slice(0, -1) : messages;
  const recent = protectedMessages.slice(-RECENT_MESSAGE_COUNT);
  return [
    '【最近50条完整对话（优先）】',
    recent.length ? recent.map(formatMessage).join('\n') : '暂无',
    '【历史聊天摘要（辅助）】',
    buildSummaryContext(summaries),
  ].join('\n');
}

function buildTodayPrompt(chat: TutorChat, intelligence: CustomerIntelligence, strategy: CurrentTutorStrategy, sevenDayPlan: string, events: TutorEventRecord[]): string {
  return `你正在为情感咨询导师生成“今日陪跑执行方案”。这不是被动回答客户问题，而是把长期军师战略和七天计划转成导师今天可以执行的聊天路线。不得修改长期战略，不得自动修改任务，不把建议虚构成客户事实。

只输出以下 JSON，不要输出 Markdown 或额外文字：
{"todayExecutionPlan":{"planDay":"","todayGoal":"","todayStrategy":"","requiredConditions":[""],"executionSteps":[""],"conversationDirection":"","forbiddenActions":[""],"expectedOutcome":""},"todayAnalysis":{"customerStatus":"","emotionAssessment":"","executionAssessment":"","riskAlert":"","todayFocus":"","recommendedDirection":""},"stateUpdate":{"serviceStage":"稳定期|重建期|重新连接期","currentGoal":"","currentRisk":"","todayFocus":""}}

执行优先级：
1. 七天战略计划是今日目标的第一依据。必须从计划真实内容中定位今日目标，不得按聊天数量或任务数量推算 Day。
2. CurrentTutorStrategy 决定整体方向，客户单条消息不得改变长期战略。
3. 当前阶段目标用于确认今天的推进边界。
4. 未解决关键事件优先于普通聊天；存在事件时只调整今日执行重点，不永久改写战略。
5. CustomerIntelligence 用于理解客户状态。
6. 聊天记录只用于调整执行方式、节奏和措辞。

字段要求：
- todayGoal：今天执行七天计划中的真实目标。
- planDay：仅当七天计划、当前阶段或真实任务中明确存在 Day 1～Day 7 时填写对应 Day；无法确认时返回空字符串，禁止推算。
- todayStrategy：今天采用的战略及其与长期战略的关系。
- requiredConditions：执行前需要满足的客户条件。
- executionSteps：导师今天依次执行的聊天步骤。
- conversationDirection：今天聊天围绕的唯一主线。
- forbiddenActions：今天不能做的行为。
- expectedOutcome：今天结束时希望客户达到的可观察状态。
- customerStatus、emotionAssessment、executionAssessment 只总结真实信息。
- riskAlert 无明显风险时写“暂无明显新增风险”，不得夸大。
- serviceStage 只能是稳定期、重建期、重新连接期，无法判断时返回空字符串。
- stateUpdate 仅给出有依据的更新；每个文字字段不超过 200 字。

【七天战略计划（最高优先级）】
${clip(sevenDayPlan, 6000) || '暂无七天计划；todayExecutionPlan 所有字段必须返回空值，不得自行创造执行方案。'}

【CurrentTutorStrategy】
${buildTutorStrategyContext(strategy)}

【当前未解决关键事件】
${buildUnresolvedEventsContext(events)}

${buildHistoryContext(chat.messages, false, chat.chatSummaries)}

【当前服务状态】
服务阶段：${chat.serviceStage || '未设置'}
当前目标：${clip(chat.currentGoal) || '未设置'}
当前风险：${clip(chat.currentRisk) || '未设置'}
今日重点：${clip(chat.todayFocus) || '未设置'}

【当前任务状态】
${buildTaskContext(chat.todayTasks)}

【CustomerIntelligence 摘要】
${buildIntelligenceContext(intelligence)}`;
}

function buildTodayExecutionContext(plan: TutorTodayExecutionPlan): string {
  const hasPlan = Boolean(plan.todayGoal || plan.todayStrategy || plan.executionSteps.length || plan.conversationDirection);
  if (!hasPlan) return '暂无今日陪跑执行方案。不得自行假设今日目标。';
  return [
    `今日目标：${clip(plan.todayGoal)}`,
    `计划位置：${clip(plan.planDay) || '未明确'}`,
    `今日战略：${clip(plan.todayStrategy)}`,
    `执行条件：${plan.requiredConditions.map((item) => clip(item, 300)).join('；') || '暂无'}`,
    `执行步骤：${plan.executionSteps.map((item, index) => `${index + 1}. ${clip(item, 400)}`).join('；') || '暂无'}`,
    `聊天主线：${clip(plan.conversationDirection)}`,
    `今日禁止：${plan.forbiddenActions.map((item) => clip(item, 300)).join('；') || '暂无'}`,
    `预期结果：${clip(plan.expectedOutcome)}`,
  ].join('\n');
}

function formatTask(task: TutorChatTask): string {
  const type = task.type === 'today' ? '今日' : task.type === 'stage' ? '阶段' : '历史';
  const status = task.status === 'completed' ? '已完成' : task.status === 'incomplete' ? '未完成' : '待完成';
  return `- [${type}/${status}] 目标：${clip(task.goal, 300) || '未填写'}；内容：${clip(task.content, 500)}；客户反馈：${clip(task.customerFeedback, 300) || '暂无'}；未完成原因：${clip(task.incompleteReason, 300) || '无'}`;
}

function buildTaskContext(tasks: TutorChatTask[]): string {
  const active = tasks.filter((task) => task.status !== 'completed');
  const recentCompleted = tasks
    .filter((task) => task.status === 'completed')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 5);
  const selected = [...active, ...recentCompleted];
  return selected.length ? selected.map(formatTask).join('\n') : '暂无任务';
}

function buildIntelligenceContext(intelligence: CustomerIntelligence): string {
  const memories = intelligence.memories.slice(-MEMORY_COUNT);
  return [
    `基础情况：${clip(intelligence.profile.basicSituation) || '暂无'}`,
    `关系背景：${clip(intelligence.profile.relationshipBackground) || '暂无'}`,
    `当前情绪：${clip(intelligence.currentState.emotion) || '暂无'}`,
    `咨询阶段：${intelligence.currentState.consultationStage || '暂无'}`,
    `信任程度：${clip(intelligence.currentState.trustLevel) || '暂无'}`,
    `付费意向：${clip(intelligence.currentState.paymentIntent) || '暂无'}`,
    `当前风险：${clip(intelligence.currentState.currentRisk) || '暂无'}`,
    `核心问题：${clip(intelligence.insights.coreProblem) || '暂无'}`,
    `关系矛盾：${clip(intelligence.insights.relationshipConflict) || '暂无'}`,
    `心理需求：${clip(intelligence.insights.psychologicalNeed) || '暂无'}`,
    `行为模式：${clip(intelligence.insights.behaviorPattern) || '暂无'}`,
    '最近认知记录：',
    memories.length
      ? memories.map((memory) => `- [${memory.source}] ${clip(memory.content, 800)}`).join('\n')
      : '暂无',
  ].join('\n');
}

function buildTutorStrategyContext(strategy?: CurrentTutorStrategy): string {
  try {
    if (!strategy || strategy.version <= 0) return '暂无 CurrentTutorStrategy，沿用原有 TutorChat 分析逻辑。';
    const actionPlan = strategy.currentActionPlan
      .slice(0, 10)
      .map((item) => `- 目标=${clip(item.objective, 300)}；行动=${clip(item.action, 500)}；时机=${clip(item.timing, 200)}；状态=${clip(item.status, 100)}`)
      .join('\n');
    return [
      `战略状态：${strategy.strategyStatus}；版本：${strategy.version}`,
      `当前阶段：${clip(strategy.currentStage) || '暂未判断'}`,
      `当前目标：${clip(strategy.currentGoal) || '暂未设置'}`,
      `核心策略：${clip(strategy.coreStrategy, 1800) || '暂未设置'}`,
      `当前允许行为：${strategy.allowedBehaviors.map((item) => clip(item, 400)).join('；') || '暂无'}`,
      `阶段推进条件：${strategy.stageAdvanceConditions.map((item) => clip(item, 400)).join('；') || '暂无'}`,
      `当前风险：${strategy.currentRisks.map((item) => clip(item, 400)).join('；') || '暂无'}`,
      `禁止行为：${strategy.forbiddenBehaviors.map((item) => clip(item, 400)).join('；') || '暂无'}`,
      `沟通原则：${strategy.communicationPrinciples.map((item) => clip(item, 400)).join('；') || '暂无'}`,
      `当前行动计划：\n${actionPlan || '暂无'}`,
      `代聊决策规则：${JSON.stringify(strategy.proxyDecisionRules)}`,
      `应急规则：${strategy.emergencyRules.map((item) => clip(item, 500)).join('；') || '暂无'}`,
      `最新战略调整原因：${clip(strategy.latestAdjustmentReason) || '暂无'}`,
      strategy.strategyStatus === 'expired' ? '注意：当前战略已过有效期，需要提示导师重新评估，不能自动刷新战略。' : '',
    ].filter(Boolean).join('\n');
  } catch {
    return 'CurrentTutorStrategy 读取失败，沿用原有 TutorChat 分析逻辑。';
  }
}

function buildTutorDecisionContext(decision?: TutorDecision | null): string {
  if (!decision) return '当前消息没有三级战略决策，按 CurrentTutorStrategy 执行。';
  return [
    `事件类型：${clip(decision.eventType)}`,
    `事件描述：${clip(decision.eventDescription)}`,
    `战略影响：${clip(decision.strategyImpact)}`,
    `当前判断：${clip(decision.currentJudgment)}`,
    `决策依据：${clip(decision.decisionReason)}`,
    `情绪控制：${clip(decision.customerEmotionControl)}`,
    `执行方案：${decision.executionPlan.map((item) => clip(item, 500)).join('；')}`,
    `回复方向：${clip(decision.replyDirection)}`,
    `禁止行为：${decision.forbiddenActions.map((item) => clip(item, 500)).join('；')}`,
  ].join('\n');
}

function buildUnresolvedEventsContext(events: TutorEventRecord[]): string {
  const unresolved = events.filter((event) => event.status !== 'resolved').slice(-10);
  if (!unresolved.length) return '暂无未解决战略事件。';
  return unresolved.map((event) => [
    `事件ID=${event.id}；名称=${event.title || event.eventType}；状态=${event.status}`,
    `军师判断=${clip(event.tutorJudgment, 500)}`,
    `解决目标=${clip(event.resolutionGoal, 500)}`,
    `下一步=${event.executionPlan.map((item) => clip(item, 300)).join('；')}`,
  ].join('\n')).join('\n---\n');
}

function parseJson(raw: string, errorMessage: string): Record<string, unknown> {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error(errorMessage);
  const parsed = JSON.parse(match[0]) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(errorMessage);
  return parsed as Record<string, unknown>;
}

export async function resolveTutorDecision(
  state: AppState,
  chat: TutorChat,
  latest: TutorChatMessage,
  signal?: AbortSignal,
  targetEventId?: string,
): Promise<TutorDecisionOutcome> {
  const unresolvedEvents = state.tutorEventRecords.filter((event) => event.status !== 'resolved');
  const targetEvent = targetEventId
    ? unresolvedEvents.find((event) => event.id === targetEventId)
    : undefined;
  const classificationPrompt = `你是导师陪跑系统的战略事件分级器。请根据消息语义、上下文和当前长期战略判断事件等级，禁止使用简单关键词匹配。
只输出 JSON：{"eventType":"","eventLevel":1,"eventDescription":"","strategyImpact":"","classificationReason":"","relatedEventId":""}。

分级标准：
1级：普通生活、工作压力、一般情绪或不影响当前挽回方案的沟通，直接沿用战略。
2级：需要关注但暂不改变战略，例如回复变冷、执行困难、焦虑增加、想调整计划。
3级：可能改变、暂停或破坏当前挽回战略，必须进行临时军师决策。包括但不限于第三者风险、前任突然联系、明确拒绝、准备主动联系或摊牌逼问、想放弃服务、严重失控、报复或极端倾向、关系重大变化、现方案明显失效。

不能仅因消息出现“联系”“新欢”等词就判为三级，必须结合客户真实意图、证据程度、行动紧迫性和对战略的实际影响进行语义判断。
如果消息属于已有未解决事件的继续发展，把对应 ID 写入 relatedEventId；确实是新问题时留空。

【最新客户消息】
${formatMessage(latest)}
【最近对话】
${chat.messages.slice(-20).map(formatMessage).join('\n') || '暂无'}
【CurrentTutorStrategy】
${buildTutorStrategyContext(state.currentTutorStrategy)}
【CustomerIntelligence】
${buildIntelligenceContext(state.customerIntelligence)}
【当前未解决战略事件】
${buildUnresolvedEventsContext(unresolvedEvents)}`;
  const classification = targetEvent
    ? {
        eventType: targetEvent.eventType,
        eventLevel: 3,
        eventDescription: targetEvent.eventDescription,
        strategyImpact: '',
        classificationReason: targetEvent.tutorJudgment,
        relatedEventId: targetEvent.id,
      }
    : parseJson(
        await generateRaw(classificationPrompt, 0.1, signal, 500),
        '战略事件分级返回格式无法识别',
      );
  const rawEventLevel = classification.eventLevel;
  const normalizedEventLevel = typeof rawEventLevel === 'string'
    ? rawEventLevel.replace(/[^123]/g, '')
    : rawEventLevel;
  const parsedEventLevel = Number(normalizedEventLevel);
  const eventLevel: 1 | 2 | 3 = parsedEventLevel === 2 ? 2 : parsedEventLevel === 3 ? 3 : 1;
  if (eventLevel !== 3) return { decision: null, eventRecord: null, eventLevel };

  const relatedEventId = text(classification, 'relatedEventId');
  const existingEvent = unresolvedEvents.find((event) => event.id === relatedEventId);
  const eventId = existingEvent?.id || `te_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const decisionPrompt = `你是第三阶段军师决策AI。当前消息已被语义判断为三级战略事件。请生成只针对本次突发事件的临时 TutorDecision，不得修改或重写 CurrentTutorStrategy，不得把猜测写成事实。
只输出 JSON：{"eventType":"","eventTitle":"","eventDescription":"","strategyImpact":"","eventImpact":"low|medium|high","currentJudgment":"","decision":"","decisionReason":"","customerEmotionControl":"","executionPlan":[""],"replyDirection":"","forbiddenActions":[""],"resolutionPlan":{"goal":"","steps":[""],"verification":"","completionCriteria":""},"closureSuggested":false,"closureReason":""}。

决策要求：
1. 先区分客观事实、客户猜测和情绪反应。
2. 没有证据时不得确认第三者、复合意愿或其他关系事实。
3. 优先控制冲动、极端、安全和关系恶化风险。
4. executionPlan 必须是本次事件的短期可执行步骤，不永久改变长期战略。
5. replyDirection 是导师回复客户的方向，不是客户发给前任的话术。
6. 必须说明问题产生原因、解决目标、验证方式和完成标准。
7. AI只能建议关闭事件，closureSuggested 不能直接改变事件状态。

【事件分级】
${JSON.stringify(classification)}
【CurrentTutorStrategy】
${buildTutorStrategyContext(state.currentTutorStrategy)}
【CustomerIntelligence】
${buildIntelligenceContext(state.customerIntelligence)}
【CaseData】
${JSON.stringify(state.caseData)}
【最近50条TutorChat】
${chat.messages.slice(-RECENT_MESSAGE_COUNT).map(formatMessage).join('\n') || '暂无'}
【历史聊天摘要】
${buildSummaryContext(chat.chatSummaries)}
【当前任务】
${buildTaskContext(chat.todayTasks)}
【最近每日复盘】
${JSON.stringify(chat.dailyReviews.slice(-5))}
【当前未解决战略事件】
${buildUnresolvedEventsContext(unresolvedEvents)}`;
  let parsed: Record<string, unknown>;
  try {
    const decisionRaw = await generateRaw(decisionPrompt, 0.15, signal, 1000);
    parsed = parseJson(decisionRaw, '军师决策返回格式无法识别');
  } catch (error) {
    if (signal?.aborted) throw error;
    const now = Date.now();
    return {
      decision: null,
      eventRecord: {
        id: eventId,
        eventType: text(classification, 'eventType'),
        eventLevel: 3,
        title: existingEvent?.title || text(classification, 'eventType') || '待处理战略事件',
        customerMessage: latest.text,
        eventDescription: text(classification, 'eventDescription'),
        tutorJudgment: existingEvent?.tutorJudgment || '已识别为三级战略事件，军师决策暂未生成，需要导师重新分析。',
        decision: existingEvent?.decision || '',
        executionPlan: existingEvent?.executionPlan || [],
        replyDirection: existingEvent?.replyDirection || '',
        forbiddenActions: existingEvent?.forbiddenActions || [],
        resolutionGoal: existingEvent?.resolutionGoal || '',
        status: existingEvent?.status || 'pending',
        followUpRequired: true,
        resolution: existingEvent?.resolution || '',
        createdAt: existingEvent?.createdAt || now,
        updatedAt: now,
        source: 'tutorAI_event',
      },
      eventLevel: 3,
    };
  }
  const list = (value: unknown) => Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : [];
  const resolution = parsed.resolutionPlan && typeof parsed.resolutionPlan === 'object'
    ? parsed.resolutionPlan as Record<string, unknown>
    : {};
  const impact = text(parsed, 'eventImpact');
  const now = Date.now();
  const decision: TutorDecision = {
    eventType: text(parsed, 'eventType') || text(classification, 'eventType'),
    eventLevel: 3,
    eventDescription: text(parsed, 'eventDescription') || text(classification, 'eventDescription'),
    strategyImpact: text(parsed, 'strategyImpact') || text(classification, 'strategyImpact'),
    currentJudgment: text(parsed, 'currentJudgment'),
    decisionReason: text(parsed, 'decisionReason'),
    customerEmotionControl: text(parsed, 'customerEmotionControl'),
    executionPlan: list(parsed.executionPlan),
    replyDirection: text(parsed, 'replyDirection'),
    forbiddenActions: list(parsed.forbiddenActions),
    linkedEventId: eventId,
    eventImpact: impact === 'low' || impact === 'medium' || impact === 'high' ? impact : 'high',
    resolutionPlan: {
      goal: text(resolution, 'goal'),
      steps: list(resolution.steps),
      verification: text(resolution, 'verification'),
      completionCriteria: text(resolution, 'completionCriteria'),
    },
    closureSuggested: parsed.closureSuggested === true,
    closureReason: text(parsed, 'closureReason'),
    createdAt: now,
    source: 'tutorAI_decision',
    sourceMessageId: latest.id,
  };
  const eventRecord: TutorEventRecord = {
    id: eventId,
    eventType: decision.eventType,
    eventLevel: 3,
    title: text(parsed, 'eventTitle') || existingEvent?.title || decision.eventType,
    customerMessage: latest.text,
    eventDescription: decision.eventDescription,
    tutorJudgment: decision.currentJudgment,
    decision: text(parsed, 'decision') || decision.replyDirection,
    executionPlan: decision.resolutionPlan.steps.length ? decision.resolutionPlan.steps : decision.executionPlan,
    replyDirection: decision.replyDirection,
    forbiddenActions: decision.forbiddenActions,
    resolutionGoal: decision.resolutionPlan.goal,
    status: 'processing',
    followUpRequired: true,
    resolution: existingEvent?.resolution || '',
    createdAt: existingEvent?.createdAt || now,
    updatedAt: now,
    source: 'tutorAI_event',
  };
  return { decision, eventRecord, eventLevel: 3 };
}

function buildPrompt(
  chat: TutorChat,
  intelligence: CustomerIntelligence,
  latestCustomerMessage: TutorChatMessage
): string {
  return `你正在辅助情感咨询导师进行服务阶段陪跑。请围绕客户成长、任务执行、情绪稳定和问题解决进行判断，不进行成交前探需，也不要把建议当成客户事实。

只输出以下 JSON，不要输出 Markdown 或额外文字：
{"problemJudgment":"","emotionAssessment":"","riskAlert":"","aiSuggestion":"","suggestedDirection":"","taskRecommendation":{"action":"none|add|modify|pause","needsNewTask":false,"needsAdjustment":false,"currentTaskProblem":"","reason":"","recommendedGoal":"","recommendedContent":"","priority":"high|medium|low","targetTaskId":""}}

要求：
1. 必须优先依据本次客户消息、最近对话、当前任务和客户认知。
2. 问题判断要具体，区分事实、客户表达和专业判断。
3. 风险提醒没有明显风险时写“暂无明显新增风险”，不得夸大。
4. aiSuggestion 是导师直接回复客户的一条自然微信，专业、有共情、可执行。
5. suggestedDirection 说明下一步陪跑方向，不重复回复话术。
6. 每个字段控制在 200 字以内。
7. taskRecommendation.action 只能是 none、add、modify、pause。modify/pause 必须从任务上下文选择真实 targetTaskId；不能确定目标时返回 none。
8. 不得建议删除已有任务。priority 只能是 high、medium、low；没有建议时可为空字符串。

【本次客户消息（最高优先级）】
${formatMessage(latestCustomerMessage)}

${buildHistoryContext(chat.messages, true, chat.chatSummaries)}

【当前服务状态】
服务阶段：${chat.serviceStage || '未设置'}
当前目标：${clip(chat.currentGoal) || '未设置'}
当前风险：${clip(chat.currentRisk) || '未设置'}
今日重点：${clip(chat.todayFocus) || '未设置'}

【当前任务状态】
${buildTaskContext(chat.todayTasks)}

【CustomerIntelligence 摘要】
${buildIntelligenceContext(intelligence)}`;
}

function text(record: Record<string, unknown>, key: string): string {
  return typeof record[key] === 'string' ? (record[key] as string).trim() : '';
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : [];
}

function parseTaskRecommendation(value: unknown): TutorTaskRecommendation {
  if (!value || typeof value !== 'object') {
    return {
      action: 'none', needsNewTask: false, needsAdjustment: false,
      currentTaskProblem: '', reason: '', recommendedGoal: '', recommendedContent: '', priority: '', targetTaskId: '',
    };
  }
  const task = value as Record<string, unknown>;
  const rawAction = text(task, 'action');
  const action = rawAction === 'add' || rawAction === 'modify' || rawAction === 'pause' ? rawAction : 'none';
  const rawPriority = text(task, 'priority');
  const priority = rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low' ? rawPriority : '';
  return {
    action,
    needsNewTask: task.needsNewTask === true,
    needsAdjustment: task.needsAdjustment === true,
    currentTaskProblem: text(task, 'currentTaskProblem'),
    reason: text(task, 'reason'),
    recommendedGoal: text(task, 'recommendedGoal'),
    recommendedContent: text(task, 'recommendedContent'),
    priority,
    targetTaskId: text(task, 'targetTaskId'),
  };
}

export async function analyzeTutorChatMessage(
  chat: TutorChat,
  intelligence: CustomerIntelligence,
  latestCustomerMessage: TutorChatMessage,
  signal?: AbortSignal
): Promise<TutorChatAIResult> {
  const raw = await generateRaw(buildPrompt(chat, intelligence, latestCustomerMessage), 0.25, signal, 1000);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('TutorChat AI 返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  return {
    problemJudgment: text(parsed, 'problemJudgment'),
    emotionAssessment: text(parsed, 'emotionAssessment'),
    riskAlert: text(parsed, 'riskAlert'),
    aiSuggestion: text(parsed, 'aiSuggestion'),
    suggestedDirection: text(parsed, 'suggestedDirection'),
    taskRecommendation: parseTaskRecommendation(parsed.taskRecommendation),
  };
}

function buildManualContext(chat: TutorChat, intelligence: CustomerIntelligence, latest: TutorChatMessage, strategy?: CurrentTutorStrategy, decision?: TutorDecision | null, events: TutorEventRecord[] = [], tacticalPlan?: TacticalPlan | null): string {
  return `【AI执行优先级】
1. 先检查当前未解决战略事件是否与最新消息相关；相关事件和 TutorDecision 是当前最高即时指令。
2. 没有相关战略事件时，优先执行今日陪跑执行方案；客户单条消息不能改变今日及长期战略方向。
3. 今日方案不得违背 CurrentTutorStrategy；TutorDecision 只调整当前事件的执行重点，不能永久改写长期战略。
4. CustomerIntelligence 用于理解客户，聊天记录用于调整表达方式和节奏。
5. 普通生活问题按真实语境回应：先处理现实问题和情绪，但仍保持今日战略方向，不机械套用挽回话术。

【当前未解决战略事件】
${buildUnresolvedEventsContext(events)}

【TutorDecision】
${buildTutorDecisionContext(decision)}

【CurrentTutorStrategy】
${buildTutorStrategyContext(strategy)}

【TacticalPlan执行依据｜只读，不得重新制定战略】
${tacticalPlan ? JSON.stringify(tacticalPlan) : '暂无TacticalPlan；只能进行信息收集与风险稳定，不得自行制定战略。'}

【今日陪跑执行方案】
${buildTodayExecutionContext(chat.todayExecutionPlan)}

【上一轮聊天执行状态】
${JSON.stringify(chat.conversationExecutionState)}

【最新客户消息】
${formatMessage(latest)}
${buildHistoryContext(chat.messages, false, chat.chatSummaries)}
【当前任务】
${buildTaskContext(chat.todayTasks)}
【服务状态】
阶段=${chat.serviceStage || '未设置'}；目标=${clip(chat.currentGoal)}；风险=${clip(chat.currentRisk)}；今日重点=${clip(chat.todayFocus)}
【CustomerIntelligence】
${buildIntelligenceContext(intelligence)}`;
}

async function decideReplyTransition(
  chat: TutorChat,
  intelligence: CustomerIntelligence,
  latest: TutorChatMessage,
  strategy?: CurrentTutorStrategy,
  decision?: TutorDecision | null,
  events: TutorEventRecord[] = [],
  tacticalPlan?: TacticalPlan | null,
  signal?: AbortSignal,
): Promise<ReplyTransitionDecision> {
  const prompt = `你是TutorChat回复阶段转换判断器。你只判断本轮应该进入哪个处理阶段，不生成回复话术。
只输出JSON：{"previousPurposeCompleted":false,"hasNewInformation":false,"processingStage":"情绪承接阶段|信息收集阶段|事实验证阶段|行动指导阶段|关系推进阶段","relationToPrevious":"new_issue|continuation|goal_completed|new_fact","decisionReason":"","nextReplyGoal":"","prohibitedRepetition":[""],"strategyReevaluationRequired":false,"newFacts":[""],"strategyConflicts":[""],"riskChanges":[""],"reevaluationReason":""}。

判断规则：
1. 必须读取ConversationExecutionState中的lastSuggestedReply、lastSentReply、replyPurpose、expectedCustomerReaction、conversationGoal和completedSteps。
2. 同一事件继续追问且没有新信息时，不得再次使用上一轮相同的情绪安抚目的或近似话术。
3. 上一轮情绪承接目标已完成时，本轮必须优先进入信息收集阶段或事实验证阶段。
4. 客户提供新的可核对事实时，hasNewInformation=true、relationToPrevious=new_fact，并重新判断阶段，禁止沿用旧模板。
5. 只有情绪仍明显失控且尚未被承接时才继续情绪承接；信息足够后才进入行动指导；具备真实互动窗口后才进入关系推进。
6. CurrentTutorStrategy决定方向，TutorDecision处理即时冲突，但二者不能覆盖客户最新反馈所要求的执行步骤转换。
7. 若出现前任主动联系/见面/复合、态度重大变化、第三者或关系新事实、与当前战略冲突的新证据、阶段条件满足或失效、当前战略无法处理的新问题，strategyReevaluationRequired=true。此时聊天AI只能做临时稳定与事实收集，不能自行改变TacticalPlan。

${buildManualContext(chat, intelligence, latest, strategy, decision, events, tacticalPlan)}`;
  try {
    const parsed = parseJson(await generateRaw(prompt, 0.1, signal, 700), '回复阶段转换返回格式无法识别');
    const rawStage = text(parsed, 'processingStage');
    const stages: ReplyTransitionDecision['processingStage'][] = ['情绪承接阶段', '信息收集阶段', '事实验证阶段', '行动指导阶段', '关系推进阶段'];
    const rawRelation = text(parsed, 'relationToPrevious');
    const relations: ReplyTransitionDecision['relationToPrevious'][] = ['new_issue', 'continuation', 'goal_completed', 'new_fact'];
    return {
      previousPurposeCompleted: parsed.previousPurposeCompleted === true,
      hasNewInformation: parsed.hasNewInformation === true,
      processingStage: stages.includes(rawStage as ReplyTransitionDecision['processingStage'])
        ? rawStage as ReplyTransitionDecision['processingStage']
        : '信息收集阶段',
      relationToPrevious: relations.includes(rawRelation as ReplyTransitionDecision['relationToPrevious'])
        ? rawRelation as ReplyTransitionDecision['relationToPrevious']
        : 'continuation',
      decisionReason: text(parsed, 'decisionReason'),
      nextReplyGoal: text(parsed, 'nextReplyGoal'),
      prohibitedRepetition: stringList(parsed.prohibitedRepetition),
      strategyReevaluationRequired: parsed.strategyReevaluationRequired === true,
      newFacts: stringList(parsed.newFacts),
      strategyConflicts: stringList(parsed.strategyConflicts),
      riskChanges: stringList(parsed.riskChanges),
      reevaluationReason: text(parsed, 'reevaluationReason'),
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    const previousPurpose = chat.conversationExecutionState.replyPurpose;
    const emotionCompleted = chat.conversationExecutionState.completedSteps.some((step) => step.includes('情绪'))
      || previousPurpose.includes('情绪') || previousPurpose.includes('安抚');
    return {
      previousPurposeCompleted: emotionCompleted,
      hasNewInformation: false,
      processingStage: emotionCompleted ? '信息收集阶段' : '情绪承接阶段',
      relationToPrevious: 'continuation',
      decisionReason: '阶段判断暂不可用，依据上一轮执行状态采取保守推进。',
      nextReplyGoal: emotionCompleted ? '收集能够推进判断的新信息' : '先承接并稳定客户情绪',
      prohibitedRepetition: [chat.conversationExecutionState.lastSuggestedReply, chat.conversationExecutionState.lastSentReply].filter(Boolean),
      strategyReevaluationRequired: false,
      newFacts: [],
      strategyConflicts: [],
      riskChanges: [],
      reevaluationReason: '',
    };
  }
}

export async function analyzeTutorChatProblems(chat: TutorChat, intelligence: CustomerIntelligence, latest: TutorChatMessage, strategy?: CurrentTutorStrategy, decision?: TutorDecision | null, events: TutorEventRecord[] = [], tacticalPlan?: TacticalPlan | null, signal?: AbortSignal): Promise<TutorChatAnalysisResult> {
  const prompt = `请分析导师陪跑中的最新客户消息。只输出JSON：{"problemJudgment":"","emotionAssessment":"","riskAlert":"","suggestedDirection":""}。问题判断必须具体；无明显风险时写“暂无明显新增风险”；不得生成回复话术；存在 TutorDecision 时必须遵循其即时指令，不存在时不得违背 CurrentTutorStrategy；TacticalPlan只用于执行，禁止重新制定战略；未解决事件只有与当前消息相关时才主动结合；普通生活问题不得强行套用挽回策略；每字段不超过200字。\n\n${buildManualContext(chat, intelligence, latest, strategy, decision, events, tacticalPlan)}`;
  const raw = await generateRaw(prompt, 0.2, signal, 800);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('客户问题分析返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  return { problemJudgment: text(parsed, 'problemJudgment'), emotionAssessment: text(parsed, 'emotionAssessment'), riskAlert: text(parsed, 'riskAlert'), suggestedDirection: text(parsed, 'suggestedDirection') };
}

export async function generateTutorReplySuggestion(chat: TutorChat, intelligence: CustomerIntelligence, latest: TutorChatMessage, strategy?: CurrentTutorStrategy, decision?: TutorDecision | null, events: TutorEventRecord[] = [], tacticalPlan?: TacticalPlan | null, signal?: AbortSignal): Promise<TutorReplySuggestionResult> {
  const transition = await decideReplyTransition(chat, intelligence, latest, strategy, decision, events, tacticalPlan, signal);
  const prompt = `请为导师生成一条可直接回复客户的陪跑微信，并维护连续的聊天执行步骤。只输出JSON：{"content":"","purpose":"","cautions":"","strategyAlignment":"","expectedCustomerReaction":"","conversationGoal":"","completedSteps":[""],"continuityJudgment":"new_issue|continuation|goal_completed|new_fact","nextConversationGuide":{"direction":"","purpose":"","expectedEffect":""}}。
必须严格执行下面的ReplyTransitionDecision。processingStage决定本轮回复目的和推进动作，不得退回已完成阶段。战略层只决定方向，不能直接覆盖实时聊天判断。
【ReplyTransitionDecision】
${JSON.stringify(transition)}
连续性铁律：
1. 同一事件、同一回复目的且客户没有提供新信息时，禁止复述lastSuggestedReply或lastSentReply，必须换成澄清、等待或最小必要推进。
2. 上一轮已完成情绪安抚时，下一轮应进入信息收集、事实验证或下一步行动，不得再次重复安抚模板。
3. 客户提供新的关键事实时允许突破原回复方向，并结合TutorDecision重新判断。
4. transition.hasNewInformation=true时必须重新分析新事实，禁止复用旧回复模板；transition.previousPurposeCompleted=true时不得重复上一轮目的。
5. completedSteps保留已经完成的执行步骤；purpose必须对应transition.processingStage和nextReplyGoal；expectedCustomerReaction写期望客户下一步反馈。
6. content自然、专业、有共情；相关TutorDecision和未解决事件优先，但不得让长期战略机械覆盖当前反馈；不要代替客户向前任发消息。
7. cautions说明注意事项；strategyAlignment说明方向一致性；nextConversationGuide用于没有明显问题时的主动方向；每字段不超过200字。\n\n${buildManualContext(chat, intelligence, latest, strategy, decision, events, tacticalPlan)}`;
  const raw = await generateRaw(prompt, 0.3, signal, 700);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('导师回复建议返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  const guide = parsed.nextConversationGuide && typeof parsed.nextConversationGuide === 'object'
    ? parsed.nextConversationGuide as Record<string, unknown>
    : {};
  return {
    content: text(parsed, 'content'), purpose: text(parsed, 'purpose'), cautions: text(parsed, 'cautions'), strategyAlignment: text(parsed, 'strategyAlignment'),
    nextConversationGuide: { direction: text(guide, 'direction'), purpose: text(guide, 'purpose'), expectedEffect: text(guide, 'expectedEffect') },
    expectedCustomerReaction: text(parsed, 'expectedCustomerReaction'),
    conversationGoal: text(parsed, 'conversationGoal'),
    completedSteps: stringList(parsed.completedSteps),
    continuityJudgment: parsed.continuityJudgment === 'continuation'
      || parsed.continuityJudgment === 'goal_completed'
      || parsed.continuityJudgment === 'new_fact'
      ? parsed.continuityJudgment
      : 'new_issue',
    strategyReevaluationRequest: transition.strategyReevaluationRequired ? {
      required: true,
      newFacts: transition.newFacts,
      strategyConflicts: transition.strategyConflicts,
      riskChanges: transition.riskChanges,
      reason: transition.reevaluationReason || transition.decisionReason,
      sourceMessageId: latest.id,
      createdAt: Date.now(),
    } : null,
  };
}

export async function analyzeTutorChatToday(
  chat: TutorChat,
  intelligence: CustomerIntelligence,
  strategy: CurrentTutorStrategy,
  sevenDayPlan: string,
  events: TutorEventRecord[],
  signal?: AbortSignal
): Promise<TutorTodayAnalysisResult> {
  const raw = await generateRaw(buildTodayPrompt(chat, intelligence, strategy, sevenDayPlan, events), 0.2, signal, 1500);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('今日陪跑分析返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  const analysis = parsed.todayAnalysis && typeof parsed.todayAnalysis === 'object'
    ? parsed.todayAnalysis as Record<string, unknown>
    : {};
  const update = parsed.stateUpdate && typeof parsed.stateUpdate === 'object'
    ? parsed.stateUpdate as Record<string, unknown>
    : {};
  const execution = parsed.todayExecutionPlan && typeof parsed.todayExecutionPlan === 'object'
    ? parsed.todayExecutionPlan as Record<string, unknown>
    : {};
  const rawStage = text(update, 'serviceStage');
  const serviceStage = rawStage === '稳定期' || rawStage === '重建期' || rawStage === '重新连接期' ? rawStage : '';
  return {
    todayExecutionPlan: {
      planDay: text(execution, 'planDay'),
      todayGoal: text(execution, 'todayGoal'),
      todayStrategy: text(execution, 'todayStrategy'),
      requiredConditions: stringList(execution.requiredConditions),
      executionSteps: stringList(execution.executionSteps),
      conversationDirection: text(execution, 'conversationDirection'),
      forbiddenActions: stringList(execution.forbiddenActions),
      expectedOutcome: text(execution, 'expectedOutcome'),
    },
    todayAnalysis: {
      customerStatus: text(analysis, 'customerStatus'),
      emotionAssessment: text(analysis, 'emotionAssessment'),
      executionAssessment: text(analysis, 'executionAssessment'),
      riskAlert: text(analysis, 'riskAlert'),
      todayFocus: text(analysis, 'todayFocus'),
      recommendedDirection: text(analysis, 'recommendedDirection'),
    },
    stateUpdate: {
      serviceStage,
      currentGoal: text(update, 'currentGoal'),
      currentRisk: text(update, 'currentRisk'),
      todayFocus: text(update, 'todayFocus'),
    },
  };
}

export async function summarizeTutorChatHistory(chat: TutorChat, signal?: AbortSignal): Promise<TutorChatMemorySummary | null> {
  const olderBoundary = Math.max(0, chat.messages.length - RECENT_MESSAGE_COUNT);
  const lastSummary = chat.chatSummaries[chat.chatSummaries.length - 1];
  const lastIndex = lastSummary ? chat.messages.findIndex((message) => message.id === lastSummary.throughMessageId) : -1;
  const candidates = chat.messages.slice(lastIndex + 1, olderBoundary);
  if (candidates.length < 20) return null;
  const lastCandidate = candidates[candidates.length - 1];
  const period = `${new Date(candidates[0].sentAt).toLocaleDateString('zh-CN')} 至 ${new Date(lastCandidate.sentAt).toLocaleDateString('zh-CN')}`;
  const prompt = `请将以下导师陪跑历史聊天压缩为长期记忆摘要。只输出JSON：{"period":"","keyEvents":"","customerEmotion":"","mainProblems":"","executedActions":"","unresolvedProblems":"","importantRisks":""}。不得添加聊天中不存在的事实，每个字段不超过300字。\n\n${candidates.map(formatMessage).join('\n')}`;
  const raw = await generateRaw(prompt, 0.15, signal, 900);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('聊天摘要返回格式无法识别。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  return {
    id: `tcs_${Date.now()}`,
    source: 'tutorAI_chat_summary',
    createdAt: Date.now(),
    throughMessageId: lastCandidate.id,
    period: text(parsed, 'period') || period,
    keyEvents: text(parsed, 'keyEvents'),
    customerEmotion: text(parsed, 'customerEmotion'),
    mainProblems: text(parsed, 'mainProblems'),
    executedActions: text(parsed, 'executedActions'),
    unresolvedProblems: text(parsed, 'unresolvedProblems'),
    importantRisks: text(parsed, 'importantRisks'),
  };
}

export async function generateTutorDailyReview(
  chat: TutorChat,
  intelligence: CustomerIntelligence,
  signal?: AbortSignal
): Promise<TutorDailyReviewResult> {
  const today = new Date().toLocaleDateString('zh-CN');
  const todayMessages = chat.messages.filter((message) => new Date(message.sentAt).toLocaleDateString('zh-CN') === today);
  const prompt = `请生成今日导师陪跑复盘。只输出JSON：{"dailyReview":{"customerStatusChange":"","emotionChange":"","executionChange":"","newProblem":"","riskChange":"","customerProgress":"","tomorrowFocus":""},"currentStateProposal":{"confirmedLongTermChange":false,"emotion":"","currentRisk":"","basis":""}}。
要求：只根据明确事实总结；短期情绪不得标记为长期变化；没有长期变化时 confirmedLongTermChange=false；每字段不超过250字。

【今日聊天】\n${todayMessages.length ? todayMessages.map(formatMessage).join('\n') : '今日暂无聊天'}
【今日AI分析】\n${JSON.stringify(chat.todayAnalysis)}
【今日陪跑执行方案】\n${JSON.stringify(chat.todayExecutionPlan)}
【今日任务与反馈】\n${buildTaskContext(chat.todayTasks)}\n整体反馈：${clip(chat.taskFeedback)}
【当前陪跑状态】\n阶段=${chat.serviceStage || '未设置'}；目标=${clip(chat.currentGoal)}；风险=${clip(chat.currentRisk)}；重点=${clip(chat.todayFocus)}
【客户认知】\n${buildIntelligenceContext(intelligence)}
【历史聊天摘要】\n${buildSummaryContext(chat.chatSummaries)}`;
  const raw = await generateRaw(prompt, 0.2, signal, 1100);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('每日陪跑复盘返回格式无法识别。');
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  const review = parsed.dailyReview && typeof parsed.dailyReview === 'object' ? parsed.dailyReview as Record<string, unknown> : {};
  const proposal = parsed.currentStateProposal && typeof parsed.currentStateProposal === 'object' ? parsed.currentStateProposal as Record<string, unknown> : {};
  return {
    dailyReview: {
      customerStatusChange: text(review, 'customerStatusChange'), emotionChange: text(review, 'emotionChange'),
      executionChange: text(review, 'executionChange'), newProblem: text(review, 'newProblem'),
      riskChange: text(review, 'riskChange'), customerProgress: text(review, 'customerProgress'),
      tomorrowFocus: text(review, 'tomorrowFocus'),
    },
    currentStateProposal: {
      confirmedLongTermChange: proposal.confirmedLongTermChange === true,
      emotion: text(proposal, 'emotion'), currentRisk: text(proposal, 'currentRisk'), basis: text(proposal, 'basis'),
    },
  };
}
