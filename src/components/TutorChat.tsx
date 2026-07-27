import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Check, ChevronLeft, ClipboardCheck, Compass, Loader2, MoreHorizontal, Pencil, Plus, RefreshCw, Send, Sparkles, Trash2, UserRound, X } from 'lucide-react';
import { AppContext } from '../state';
import { TutorChatMessage, TutorChatTask, TutorDecision, TutorTaskRecommendation } from '../types';
import { analyzeTutorChatProblems, analyzeTutorChatToday, generateTutorDailyReview, generateTutorReplySuggestion, resolveTutorDecision, summarizeTutorChatHistory } from '../tutor/tutorChatAnalysis';
import { hasActiveKey } from '../ai';
import { reevaluateTutorStrategy } from '../generate';
import CollapsibleCard from './common/CollapsibleCard';

export default function TutorChat({ ctx }: { ctx: AppContext }) {
  const { state, setTutorChat, setCustomerIntelligence, setTutorDecision, setTutorEventRecords, setTutorEventHistory } = ctx;
  const intelligence = state.customerIntelligence;
  const recentMemories = intelligence.memories.slice(-3).reverse();
  const latestDailyReview = state.tutorChat.dailyReviews[state.tutorChat.dailyReviews.length - 1];
  const latestChatSummary = state.tutorChat.chatSummaries[state.tutorChat.chatSummaries.length - 1];
  const unresolvedEvents = state.tutorEventRecords.filter((event) => event.status !== 'resolved');
  const recommendedEvent = state.tutorDecision
    ? unresolvedEvents.find((event) => event.id === state.tutorDecision?.linkedEventId)
    : undefined;
  const [side, setSide] = useState<'tutor' | 'client'>('client');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [showEventPicker, setShowEventPicker] = useState(false);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [taskType, setTaskType] = useState<TutorChatTask['type']>('today');
  const [taskGoal, setTaskGoal] = useState('');
  const [taskContent, setTaskContent] = useState('');
  const [taskView, setTaskView] = useState<TutorChatTask['type']>('today');
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [todayAnalysisLoading, setTodayAnalysisLoading] = useState(false);
  const [todayAnalysisError, setTodayAnalysisError] = useState('');
  const [dailyReviewLoading, setDailyReviewLoading] = useState(false);
  const [dailyReviewError, setDailyReviewError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const replyAbortRef = useRef<AbortController | null>(null);
  const todayAnalysisAbortRef = useRef<AbortController | null>(null);
  const dailyReviewAbortRef = useRef<AbortController | null>(null);
  const eventEvaluationRef = useRef<{ messageId: string; decision: TutorDecision | null } | null>(null);
  const selectedEvent = unresolvedEvents.find((event) => event.id === selectedEventId) || recommendedEvent || unresolvedEvents[0];
  const hasStrategy = state.currentTutorStrategy.version > 0 && state.currentTutorStrategy.lastGeneratedAt !== null;
  const aiAvailable = hasActiveKey();
  const decisionEvent = state.tutorDecision
    ? state.tutorEventRecords.find((event) => event.id === state.tutorDecision?.linkedEventId)
    : undefined;
  const sevenDayPlanText = state.tacticalPlan ? JSON.stringify(state.tacticalPlan.executionPlan) : '';
  const sevenDayItems = buildSevenDayItems(sevenDayPlanText, state.tutorChat.todayTasks, state.tutorChat.todayExecutionPlan.planDay);
  const intelligenceAvailable = Boolean(
    intelligence.profile.basicSituation
    || intelligence.profile.relationshipBackground
    || intelligence.currentState.emotion
    || intelligence.insights.coreProblem
    || intelligence.memories.length,
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [state.tutorChat.messages.length]);

  useEffect(() => () => {
    analysisAbortRef.current?.abort();
    replyAbortRef.current?.abort();
    todayAnalysisAbortRef.current?.abort();
    dailyReviewAbortRef.current?.abort();
  }, []);

  const upsertTutorEvent = useCallback((event: typeof state.tutorEventRecords[number]) => {
    setTutorEventRecords((records) => {
      const index = records.findIndex((item) => item.id === event.id);
      if (index < 0) return [...records, event];
      return records.map((item) => item.id === event.id ? event : item);
    });
  }, [setTutorEventRecords]);

  const runProblemAnalysis = useCallback(async () => {
    const message = [...state.tutorChat.messages].reverse().find((item) => item.side === 'client');
    if (!message) { setAnalysisError('请先添加客户消息。'); return; }
    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;
    setAnalysisLoading(true);
    setAnalysisError('');
    try {
      let analysisChat = state.tutorChat;
      try {
        const summary = await summarizeTutorChatHistory(state.tutorChat, controller.signal);
        if (summary) {
          analysisChat = { ...state.tutorChat, chatSummaries: [...state.tutorChat.chatSummaries, summary] };
          setTutorChat({ chatSummaries: analysisChat.chatSummaries, updatedAt: Date.now() });
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      let decision: TutorDecision | null = null;
      let eventRecord: (typeof state.tutorEventRecords)[number] | null = null;
      try {
        const outcome = await resolveTutorDecision({ ...state, tutorChat: analysisChat }, analysisChat, message, controller.signal);
        decision = outcome.decision;
        eventRecord = outcome.eventRecord;
        if (eventRecord) upsertTutorEvent(eventRecord);
        eventEvaluationRef.current = outcome.eventLevel < 3 || (eventRecord && decision)
          ? { messageId: message.id, decision }
          : null;
        setTutorDecision(decision);
      } catch {
        if (controller.signal.aborted) return;
        eventEvaluationRef.current = null;
        setTutorDecision(null);
      }
      const activeEvents = eventRecord
        ? state.tutorEventRecords.some((event) => event.id === eventRecord.id)
          ? state.tutorEventRecords.map((event) => event.id === eventRecord.id ? eventRecord : event)
          : [...state.tutorEventRecords, eventRecord]
        : state.tutorEventRecords;
      const result = await analyzeTutorChatProblems(analysisChat, intelligence, message, state.currentTutorStrategy, decision, activeEvents, state.tacticalPlan, controller.signal);
      if (controller.signal.aborted) return;
      setTutorChat({
        source: 'tutorAI',
        analysisResult: {
          problemJudgment: result.problemJudgment,
          emotionAssessment: result.emotionAssessment,
          riskAlert: result.riskAlert,
          suggestedDirection: result.suggestedDirection,
        },
        realtimeAnalysisUpdatedAt: Date.now(),
        updatedAt: Date.now(),
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setAnalysisError(error instanceof Error ? error.message : 'TutorChat AI 分析失败。');
    } finally {
      if (!controller.signal.aborted) setAnalysisLoading(false);
    }
  }, [ctx, intelligence, setTutorChat, setTutorDecision, state, state.currentTutorStrategy, state.tutorChat, upsertTutorEvent]);

  const send = useCallback(() => {
    const text = state.tutorChat.draft.trim();
    if (!text) return;
    const message: TutorChatMessage = { id: `tm_${Date.now()}`, side, text, sentAt: Date.now() };
    const nextChat = {
      ...state.tutorChat,
      draft: '',
      messages: [...state.tutorChat.messages, message],
      updatedAt: Date.now(),
    };
    const conversationExecutionState = side === 'client'
      ? { ...state.tutorChat.conversationExecutionState, executionStatus: 'customer_replied' as const }
      : {
          ...state.tutorChat.conversationExecutionState,
          lastSentReply: text,
          executionStatus: 'waiting_customer' as const,
        };
    setTutorChat({ draft: '', messages: nextChat.messages, conversationExecutionState, updatedAt: nextChat.updatedAt });
    if (side === 'client') {
      eventEvaluationRef.current = null;
      setTutorDecision(null);
    }
  }, [setTutorChat, setTutorDecision, side, state.tutorChat]);

  const runReplySuggestion = useCallback(async () => {
    const message = [...state.tutorChat.messages].reverse().find((item) => item.side === 'client');
    if (!message) { setReplyError('请先添加客户消息。'); return; }
    replyAbortRef.current?.abort();
    const controller = new AbortController();
    replyAbortRef.current = controller;
    setReplyLoading(true);
    setReplyError('');
    try {
      let analysisChat = state.tutorChat;
      try {
        const summary = await summarizeTutorChatHistory(state.tutorChat, controller.signal);
        if (summary) {
          analysisChat = { ...state.tutorChat, chatSummaries: [...state.tutorChat.chatSummaries, summary] };
          setTutorChat({ chatSummaries: analysisChat.chatSummaries, updatedAt: Date.now() });
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      let decision = eventEvaluationRef.current?.messageId === message.id
        ? eventEvaluationRef.current.decision
        : state.tutorDecision?.sourceMessageId === message.id ? state.tutorDecision : null;
      const alreadyEvaluated = eventEvaluationRef.current?.messageId === message.id
        || state.tutorDecision?.sourceMessageId === message.id;
      let eventRecord: (typeof state.tutorEventRecords)[number] | null = null;
      if (!alreadyEvaluated) {
        try {
          const outcome = await resolveTutorDecision({ ...state, tutorChat: analysisChat }, analysisChat, message, controller.signal);
          decision = outcome.decision;
          eventRecord = outcome.eventRecord;
          if (eventRecord) upsertTutorEvent(eventRecord);
          eventEvaluationRef.current = outcome.eventLevel < 3 || (eventRecord && decision)
            ? { messageId: message.id, decision }
            : null;
          setTutorDecision(decision);
        } catch {
          if (controller.signal.aborted) return;
          decision = null;
          eventEvaluationRef.current = null;
          setTutorDecision(null);
        }
      }
      const activeEvents = eventRecord
        ? state.tutorEventRecords.some((event) => event.id === eventRecord.id)
          ? state.tutorEventRecords.map((event) => event.id === eventRecord.id ? eventRecord : event)
          : [...state.tutorEventRecords, eventRecord]
        : state.tutorEventRecords;
      const result = await generateTutorReplySuggestion(analysisChat, intelligence, message, state.currentTutorStrategy, decision, activeEvents, state.tacticalPlan, controller.signal);
      if (controller.signal.aborted) return;
      const completedSteps = Array.from(new Set([
        ...state.tutorChat.conversationExecutionState.completedSteps,
        ...result.completedSteps,
      ]));
      setTutorChat({
        source: 'tutorAI',
        aiSuggestion: result.content,
        aiReplyPurpose: result.purpose,
        aiReplyCautions: result.cautions,
        aiStrategyAlignment: result.strategyAlignment,
        nextConversationGuide: result.nextConversationGuide,
        conversationExecutionState: {
          lastCustomerQuestion: message.text,
          lastSuggestedReply: result.content,
          lastSentReply: state.tutorChat.conversationExecutionState.lastSentReply,
          customerFeedback: message.text,
          replyPurpose: result.purpose,
          expectedCustomerReaction: result.expectedCustomerReaction,
          executionStatus: 'needs_adjustment',
          conversationGoal: result.conversationGoal,
          processingStage: result.continuityJudgment === 'goal_completed' ? '行动指导阶段' : state.tutorChat.conversationExecutionState.processingStage,
          completedSteps,
        },
        strategyReevaluationRequest: result.strategyReevaluationRequest,
        replySuggestionUpdatedAt: Date.now(),
        updatedAt: Date.now(),
      });
      if (result.strategyReevaluationRequest) {
        await reevaluateTutorStrategy(ctx, result.strategyReevaluationRequest, controller.signal);
      }
    } catch (error) {
      if (!controller.signal.aborted) setReplyError(error instanceof Error ? error.message : '回复建议生成失败。');
    } finally {
      if (!controller.signal.aborted) setReplyLoading(false);
    }
  }, [intelligence, setTutorChat, setTutorDecision, state, state.currentTutorStrategy, state.tutorChat, upsertTutorEvent]);

  const regenerateTutorDecision = useCallback(async () => {
    if (!selectedEvent) return;
    const sourceMessage = [...state.tutorChat.messages]
      .reverse()
      .find((message) => message.side === 'client' && message.text === selectedEvent.customerMessage)
      || [...state.tutorChat.messages].reverse().find((message) => message.side === 'client');
    if (!sourceMessage) {
      setDecisionError('找不到该事件对应的客户消息。');
      return;
    }
    setDecisionLoading(true);
    setDecisionError('');
    try {
      const outcome = await resolveTutorDecision(
        state,
        state.tutorChat,
        sourceMessage,
        undefined,
        selectedEvent.id,
      );
      if (outcome.eventRecord) upsertTutorEvent(outcome.eventRecord);
      if (outcome.decision) {
        setTutorDecision(outcome.decision);
        eventEvaluationRef.current = { messageId: sourceMessage.id, decision: outcome.decision };
      } else {
        eventEvaluationRef.current = null;
        setDecisionError('事件已保留为待处理，军师决策暂未生成，请稍后重试。');
      }
    } catch (error) {
      eventEvaluationRef.current = null;
      setDecisionError(error instanceof Error ? error.message : '军师决策生成失败。');
    } finally {
      setDecisionLoading(false);
    }
  }, [selectedEvent, setTutorDecision, state, upsertTutorEvent]);

  const deleteMessage = useCallback((messageId: string) => {
    setTutorChat((chat) => ({
      messages: chat.messages.filter((message) => message.id !== messageId),
      updatedAt: Date.now(),
    }));
    eventEvaluationRef.current = null;
    setTutorDecision(null);
    setActiveMessageId(null);
    if (editingMessageId === messageId) setEditingMessageId(null);
  }, [editingMessageId, setTutorChat, setTutorDecision]);

  const toggleMessageSide = useCallback((messageId: string) => {
    setTutorChat((chat) => ({
      messages: chat.messages.map((message) => message.id === messageId
        ? { ...message, side: message.side === 'tutor' ? 'client' : 'tutor' }
        : message),
      updatedAt: Date.now(),
    }));
    eventEvaluationRef.current = null;
    setTutorDecision(null);
    setActiveMessageId(null);
  }, [setTutorChat, setTutorDecision]);

  const beginEditing = useCallback((messageId: string, text: string) => {
    setEditingMessageId(messageId);
    setEditDraft(text);
    setActiveMessageId(null);
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingMessageId(null);
    setEditDraft('');
  }, []);

  const saveEdit = useCallback(() => {
    const text = editDraft.trim();
    if (!editingMessageId || !text) return;
    setTutorChat((chat) => ({
      messages: chat.messages.map((message) => message.id === editingMessageId ? { ...message, text } : message),
      updatedAt: Date.now(),
    }));
    eventEvaluationRef.current = null;
    setTutorDecision(null);
    cancelEdit();
  }, [cancelEdit, editDraft, editingMessageId, setTutorChat, setTutorDecision]);

  const updateEventStatus = useCallback((eventId: string, status: 'pending' | 'processing') => {
    setTutorEventRecords((records) => records.map((event) => event.id === eventId
      ? { ...event, status, updatedAt: Date.now() }
      : event));
  }, [setTutorEventRecords]);

  const resolveTutorEvent = useCallback((eventId: string) => {
    const event = state.tutorEventRecords.find((item) => item.id === eventId);
    if (!event || event.status === 'resolved') return;
    const resolution = window.prompt('请输入该事件的解决结果：', event.resolution);
    if (resolution === null || !resolution.trim()) return;
    const now = Date.now();
    setTutorEventRecords((records) => records.map((item) => item.id === eventId
      ? { ...item, status: 'resolved', followUpRequired: false, resolution: resolution.trim(), updatedAt: now }
      : item));
    setTutorEventHistory((history) => history.some((item) => item.eventId === eventId)
      ? history
      : [...history, {
          id: `teh_${now}_${Math.random().toString(36).slice(2, 6)}`,
          eventId,
          eventTime: event.createdAt,
          eventType: event.eventType,
          title: event.title,
          tutorJudgment: event.tutorJudgment,
          executionResult: resolution.trim(),
          resolutionStatus: 'resolved',
          createdAt: now,
        }]);
    if (state.tutorDecision?.linkedEventId === eventId) {
      eventEvaluationRef.current = null;
      setTutorDecision(null);
    }
  }, [setTutorDecision, setTutorEventHistory, setTutorEventRecords, state.tutorDecision, state.tutorEventRecords]);

  const addTask = useCallback(() => {
    const content = taskContent.trim();
    if (!content) return;
    const timestamp = Date.now();
    setTutorChat((chat) => ({
      todayTasks: [...chat.todayTasks, {
        id: `tt_${timestamp}`,
        type: taskType,
        goal: taskGoal.trim(),
        content,
        status: 'pending',
        customerFeedback: '',
        mentorNote: '',
        incompleteReason: '',
        createdAt: timestamp,
        updatedAt: timestamp,
        completedAt: null,
        source: 'manual',
      }],
      updatedAt: timestamp,
    }));
    setTaskGoal('');
    setTaskContent('');
    setTaskView(taskType);
  }, [setTutorChat, taskContent, taskGoal, taskType]);

  const updateTask = useCallback((taskId: string, patch: Partial<TutorChatTask>) => {
    const timestamp = Date.now();
    setTutorChat((chat) => ({
      todayTasks: chat.todayTasks.map((task) => task.id === taskId
        ? { ...task, ...patch, updatedAt: timestamp }
        : task),
      updatedAt: timestamp,
    }));
  }, [setTutorChat]);

  const applyTaskRecommendation = useCallback(() => {
    const recommendation = state.tutorChat.taskRecommendation;
    const timestamp = Date.now();
    if (recommendation.action === 'add') {
      if (!recommendation.recommendedContent.trim()) return;
      const linkedEventId = state.tutorDecision?.linkedEventId;
      setTutorChat((chat) => ({
        todayTasks: [...chat.todayTasks, {
          id: `tt_ai_${timestamp}`,
          type: 'today',
          goal: recommendation.recommendedGoal,
          content: recommendation.recommendedContent,
          status: 'pending',
          customerFeedback: '',
          mentorNote: `AI任务建议（优先级：${priorityLabel(recommendation.priority)}）：${recommendation.reason}`,
          incompleteReason: '',
          createdAt: timestamp,
          updatedAt: timestamp,
          completedAt: null,
          source: linkedEventId ? 'event_adjustment' : undefined,
          linkedEventId,
        }],
        taskRecommendation: emptyTaskRecommendation(),
        updatedAt: timestamp,
      }));
      setTaskView('today');
      return;
    }

    const target = state.tutorChat.todayTasks.find((task) => task.id === recommendation.targetTaskId);
    if (!target) return;
    if (recommendation.action === 'modify') {
      updateTask(target.id, {
        goal: recommendation.recommendedGoal || target.goal,
        content: recommendation.recommendedContent || target.content,
        mentorNote: [target.mentorNote, `AI调整建议：${recommendation.reason}`].filter(Boolean).join('\n'),
      });
      setTutorChat({ taskRecommendation: emptyTaskRecommendation(), updatedAt: timestamp });
    } else if (recommendation.action === 'pause') {
      updateTask(target.id, {
        status: 'incomplete',
        incompleteReason: `暂停：${recommendation.reason || '导师确认暂停当前任务'}`,
        completedAt: null,
      });
      setTutorChat({ taskRecommendation: emptyTaskRecommendation(), updatedAt: timestamp });
    }
  }, [setTutorChat, state.tutorChat.taskRecommendation, state.tutorChat.todayTasks, state.tutorDecision, updateTask]);

  const ignoreTaskRecommendation = useCallback(() => {
    setTutorChat({ taskRecommendation: emptyTaskRecommendation(), updatedAt: Date.now() });
  }, [setTutorChat]);

  const visibleTasks = state.tutorChat.todayTasks.filter((task) => task.type === taskView);

  const generateTodayAnalysis = useCallback(async () => {
    todayAnalysisAbortRef.current?.abort();
    const controller = new AbortController();
    todayAnalysisAbortRef.current = controller;
    setTodayAnalysisLoading(true);
    setTodayAnalysisError('');
    try {
      if (!sevenDayPlanText) {
        setTodayAnalysisError('尚未生成7天计划，无法建立今日执行方案。');
        return;
      }
      const result = await analyzeTutorChatToday(state.tutorChat, intelligence, state.currentTutorStrategy, sevenDayPlanText, state.tutorEventRecords, controller.signal);
      if (controller.signal.aborted) return;
      const timestamp = Date.now();
      setTutorChat((chat) => ({
        source: 'tutorAI',
        todayAnalysis: result.todayAnalysis,
        todayExecutionPlan: result.todayExecutionPlan,
        todayAnalysisUpdatedAt: timestamp,
        serviceStage: result.stateUpdate.serviceStage || chat.serviceStage,
        currentGoal: result.stateUpdate.currentGoal || chat.currentGoal,
        currentRisk: result.stateUpdate.currentRisk || result.todayAnalysis.riskAlert || chat.currentRisk,
        todayFocus: result.stateUpdate.todayFocus || result.todayAnalysis.todayFocus || chat.todayFocus,
        analysisResult: {
          problemJudgment: result.todayAnalysis.customerStatus || chat.analysisResult.problemJudgment,
          emotionAssessment: result.todayAnalysis.emotionAssessment || chat.analysisResult.emotionAssessment,
          riskAlert: result.todayAnalysis.riskAlert || chat.analysisResult.riskAlert,
          suggestedDirection: result.todayAnalysis.recommendedDirection || chat.analysisResult.suggestedDirection,
        },
        stageInsights: {
          ...chat.stageInsights,
          executionAbility: result.todayAnalysis.executionAssessment || chat.stageInsights.executionAbility,
        },
        updatedAt: timestamp,
      }));
    } catch (error) {
      if (controller.signal.aborted) return;
      setTodayAnalysisError(error instanceof Error ? error.message : '今日陪跑分析生成失败。');
    } finally {
      if (!controller.signal.aborted) setTodayAnalysisLoading(false);
    }
  }, [intelligence, setTutorChat, sevenDayPlanText, state.currentTutorStrategy, state.tutorChat, state.tutorEventRecords]);

  const generateDailyReview = useCallback(async () => {
    dailyReviewAbortRef.current?.abort();
    const controller = new AbortController();
    dailyReviewAbortRef.current = controller;
    setDailyReviewLoading(true);
    setDailyReviewError('');
    try {
      const result = await generateTutorDailyReview(state.tutorChat, intelligence, controller.signal);
      if (controller.signal.aborted) return;
      const timestamp = Date.now();
      const review = {
        id: `tdr_${timestamp}`,
        date: new Date(timestamp).toLocaleDateString('zh-CN'),
        source: 'tutorAI_daily_review' as const,
        createdAt: timestamp,
        ...result.dailyReview,
      };
      setTutorChat((chat) => ({ dailyReviews: [...chat.dailyReviews, review], updatedAt: timestamp }));
      setCustomerIntelligence((current) => {
        const memoryContent = [
          '【每日陪跑复盘】',
          `- 今日客户状态变化：${review.customerStatusChange || '暂无明确变化'}`,
          `- 情绪变化：${review.emotionChange || '暂无明确变化'}`,
          `- 执行变化：${review.executionChange || '暂无明确变化'}`,
          `- 新发现问题：${review.newProblem || '暂无'}`,
          `- 风险变化：${review.riskChange || '暂无明确变化'}`,
          `- 下一步方向：${review.tomorrowFocus || '暂无'}`,
          result.currentStateProposal.basis ? `- 长期变化依据：${result.currentStateProposal.basis}` : '',
        ].filter(Boolean).join('\n');
        const currentState = result.currentStateProposal.confirmedLongTermChange
          ? {
              ...(result.currentStateProposal.emotion ? { emotion: result.currentStateProposal.emotion } : {}),
              ...(result.currentStateProposal.currentRisk ? { currentRisk: result.currentStateProposal.currentRisk } : {}),
            }
          : {};
        return {
          currentState,
          memories: [...current.memories, { id: `memory_tutor_review_${timestamp}`, source: 'tutorAI_daily_review', timestamp, content: memoryContent }],
        };
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setDailyReviewError(error instanceof Error ? error.message : '每日陪跑复盘生成失败。');
    } finally {
      if (!controller.signal.aborted) setDailyReviewLoading(false);
    }
  }, [intelligence, setCustomerIntelligence, setTutorChat, state.tutorChat]);

  const openApiSettings = useCallback(() => {
    const button = document.querySelector<HTMLButtonElement>('[data-api-settings="true"]');
    if (!button) return;
    if (button.getAttribute('aria-expanded') !== 'true') button.click();
    button.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  return (
    <div className="glass-card h-full overflow-y-auto p-4 scrollbar-thin xl:overflow-hidden">
      <div className="grid items-start gap-5 xl:grid-cols-[332px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[332px] space-y-3 xl:mx-0">
          <div className="relative flex w-full aspect-[390/844] flex-col overflow-hidden rounded-[46px] border-[7px] border-slate-900 bg-[#f2f2f2] shadow-xl">
            <div className="relative flex h-8 shrink-0 items-center justify-between bg-[#ededed] px-5 pt-1 text-[10px] font-semibold text-slate-900">
              <span>9:41</span>
              <span className="absolute left-1/2 top-1.5 h-5 w-20 -translate-x-1/2 rounded-full bg-slate-900" aria-hidden="true" />
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="flex items-end gap-px"><i className="block h-1 w-0.5 bg-slate-900" /><i className="block h-1.5 w-0.5 bg-slate-900" /><i className="block h-2 w-0.5 bg-slate-900" /><i className="block h-2.5 w-0.5 bg-slate-900" /></span>
                <span className="h-2.5 w-3.5 rounded-[50%] border-t-2 border-slate-900" />
                <span className="relative h-2.5 w-5 rounded-[3px] border border-slate-900"><i className="absolute inset-0.5 bg-slate-900" /></span>
              </div>
            </div>
            <div className="relative flex h-11 shrink-0 items-center justify-center border-b border-slate-300 bg-[#ededed] px-4 text-sm font-semibold text-slate-900">
              <ChevronLeft size={20} className="absolute left-3" aria-hidden="true" />
              <span>导师陪跑</span>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pb-10">
              {!state.tutorChat.messages.length && <p className="pt-20 text-center text-xs font-medium text-slate-600">添加导师与客户的陪跑聊天</p>}
              {state.tutorChat.messages.map((message, index) => (
                <div key={message.id}>
                  {(index === 0 || message.sentAt - state.tutorChat.messages[index - 1].sentAt > 300000) && (
                    <p className="mb-2 text-center text-[9px] font-medium text-slate-600">{new Date(message.sentAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</p>
                  )}
                  <div className={`group flex items-start gap-1 ${message.side === 'tutor' ? 'flex-row-reverse' : ''}`}>
                    {editingMessageId === message.id ? (
                      <div className={`max-w-[78%] rounded-lg border p-2 shadow-sm ${message.side === 'tutor' ? 'border-[#75d850] bg-[#95ec69]' : 'border-slate-200 bg-white'}`}>
                        <textarea value={editDraft} onChange={(event) => setEditDraft(event.target.value)} rows={2} autoFocus className="w-full resize-none rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-950 focus:outline-none focus:border-emerald-600" />
                        <div className="mt-1 flex justify-end gap-1"><button type="button" onClick={cancelEdit} className="rounded p-1 text-slate-600 hover:bg-slate-100"><X size={13} /></button><button type="button" onClick={saveEdit} disabled={!editDraft.trim()} className="rounded bg-[#07c160] p-1 text-slate-950 disabled:bg-slate-200"><Check size={13} /></button></div>
                      </div>
                    ) : (
                      <div className={`max-w-[78%] rounded-lg border px-3 py-2 text-xs font-medium leading-relaxed text-slate-950 shadow-sm ${message.side === 'tutor' ? 'border-[#75d850] bg-[#95ec69]' : 'border-slate-200 bg-white'}`}>{message.text}</div>
                    )}
                    {editingMessageId !== message.id && (
                      <div className="relative shrink-0">
                        <button type="button" aria-label="消息操作" title="消息操作" onClick={() => setActiveMessageId((current) => current === message.id ? null : message.id)} className="rounded-full p-1 text-slate-600 opacity-80 hover:bg-white md:opacity-40 md:group-hover:opacity-100"><MoreHorizontal size={14} /></button>
                        {activeMessageId === message.id && <div className={`absolute top-7 z-20 flex min-w-max gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg ${message.side === 'tutor' ? 'right-0' : 'left-0'}`}><button type="button" aria-label="编辑消息" title="编辑消息" onClick={() => beginEditing(message.id, message.text)} className="flex items-center gap-1 rounded px-2 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"><Pencil size={13} />编辑</button><button type="button" aria-label="切换消息身份" title="切换为另一方" onClick={() => toggleMessageSide(message.id)} className="flex items-center gap-1 rounded px-2 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"><RefreshCw size={13} />换方</button><button type="button" aria-label="删除消息" title="删除消息" onClick={() => deleteMessage(message.id)} className="flex items-center gap-1 rounded px-2 py-1.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"><Trash2 size={13} />删除</button></div>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} aria-hidden="true" />
            </div>
            <div className="flex shrink-0 gap-2 border-t border-slate-300 bg-[#f7f7f7] p-2 pb-5">
              <input value={state.tutorChat.draft} onChange={(event) => setTutorChat({ draft: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') send(); }} className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-950 placeholder:text-slate-500 focus:outline-none focus:border-emerald-600" placeholder="输入陪跑聊天内容" />
              <button type="button" onClick={send} disabled={!state.tutorChat.draft.trim()} className="rounded-md bg-[#07c160] px-2.5 text-slate-950 hover:bg-[#06ad56] disabled:bg-slate-200 disabled:text-slate-500"><Send size={14} /></button>
            </div>
          </div>
          <div className="flex justify-center"><div className="flex overflow-hidden rounded-md border border-slate-300 bg-white text-[10px] shadow-sm"><button type="button" onClick={() => setSide('client')} className={`px-4 py-1.5 font-semibold ${side === 'client' ? 'bg-orange-100 text-orange-900' : 'text-slate-700 hover:bg-slate-100'}`}>客户</button><button type="button" onClick={() => setSide('tutor')} className={`px-4 py-1.5 font-semibold ${side === 'tutor' ? 'bg-orange-100 text-orange-900' : 'text-slate-700 hover:bg-slate-100'}`}>导师</button></div></div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col gap-3 xl:h-[718px] xl:overflow-y-auto xl:pr-1 scrollbar-thin">
          <section className="order-1 glass-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title"><UserRound size={15} className="text-accent-600" />第一层 · 客户当前战况</h3>
              <button type="button" onClick={() => aiAvailable ? void generateTodayAnalysis() : openApiSettings()} disabled={todayAnalysisLoading || (aiAvailable && !sevenDayPlanText)} className="btn-gold text-xs disabled:opacity-60">
                {todayAnalysisLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {todayAnalysisLoading ? '方案生成中…' : !aiAvailable ? 'AI未配置 · 去设置' : sevenDayPlanText ? '生成今日陪跑执行方案' : '暂无七天计划'}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-500">
              <span>更新时间：{state.tutorChat.todayAnalysisUpdatedAt ? new Date(state.tutorChat.todayAnalysisUpdatedAt).toLocaleString('zh-CN') : '尚未生成'}</span>
              {todayAnalysisError && <span className="text-red-600">{todayAnalysisError}</span>}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryItem label="阶段" value={state.tutorChat.serviceStage} />
              <SummaryItem label="战略" value={hasStrategy ? state.currentTutorStrategy.coreStrategy : ''} />
              <SummaryItem label="风险" value={state.tutorChat.currentRisk || intelligence.currentState.currentRisk} warning />
              <SummaryItem label="今日重点" value={state.tutorChat.todayExecutionPlan.todayGoal || state.tutorChat.todayFocus} />
            </div>
            {state.tutorChat.todayExecutionPlan.todayGoal ? (
              <CollapsibleCard
                title={`今日陪跑执行方案${state.tutorChat.todayExecutionPlan.planDay ? ` · ${state.tutorChat.todayExecutionPlan.planDay}` : ''} · ${state.tutorChat.todayExecutionPlan.todayGoal}`}
                className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"
                titleClassName="text-sm font-semibold text-emerald-800"
                contentClassName="pt-3"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <RecommendationRow label="今日战略" value={state.tutorChat.todayExecutionPlan.todayStrategy} />
                  <RecommendationRow label="必要条件" value={state.tutorChat.todayExecutionPlan.requiredConditions.join('\n')} />
                  <RecommendationRow label="聊天执行步骤" value={state.tutorChat.todayExecutionPlan.executionSteps.map((step, index) => `${index + 1}. ${step}`).join('\n')} />
                  <RecommendationRow label="今日聊天主线" value={state.tutorChat.todayExecutionPlan.conversationDirection} />
                  <RecommendationRow label="今日禁止行为" value={state.tutorChat.todayExecutionPlan.forbiddenActions.join('\n')} />
                  <RecommendationRow label="预期结果" value={state.tutorChat.todayExecutionPlan.expectedOutcome} />
                </div>
              </CollapsibleCard>
            ) : <EmptyState text={sevenDayPlanText ? '尚未生成今日陪跑执行方案。' : '暂无七天计划，当前没有今日执行方案。'} />}
            <details className="mt-3 rounded-lg border border-ink-700 bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-ink-500">展开客户战况详情与手动调整</summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="rounded-lg border border-ink-700 bg-white p-3 text-[11px] font-semibold text-ink-500">当前服务阶段
                <select value={state.tutorChat.serviceStage} onChange={(event) => setTutorChat({ serviceStage: event.target.value as typeof state.tutorChat.serviceStage, updatedAt: Date.now() })} className="premium-input mt-1 text-sm">
                  <option value="">请选择</option><option value="稳定期">稳定期</option><option value="重建期">重建期</option><option value="重新连接期">重新连接期</option>
                </select>
              </label>
              <label className="rounded-lg border border-ink-700 bg-white p-3 text-[11px] font-semibold text-ink-500">当前目标
                <input value={state.tutorChat.currentGoal} onChange={(event) => setTutorChat({ currentGoal: event.target.value, updatedAt: Date.now() })} className="premium-input mt-1 text-sm" placeholder="填写本阶段目标" />
              </label>
              <label className="rounded-lg border border-ink-700 bg-white p-3 text-[11px] font-semibold text-ink-500">当前风险
                <input value={state.tutorChat.currentRisk} onChange={(event) => setTutorChat({ currentRisk: event.target.value, updatedAt: Date.now() })} className="premium-input mt-1 text-sm" placeholder={intelligence.currentState.currentRisk || '填写当前风险'} />
              </label>
              <label className="rounded-lg border border-ink-700 bg-white p-3 text-[11px] font-semibold text-ink-500">今日重点
                <input value={state.tutorChat.todayFocus} onChange={(event) => setTutorChat({ todayFocus: event.target.value, updatedAt: Date.now() })} className="premium-input mt-1 text-sm" placeholder="填写今日陪跑重点" />
              </label>
              </div>
            </details>
            <div className="mt-3">
              <p className="text-[11px] font-semibold text-ink-500">当前未解决事件摘要</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {unresolvedEvents.length === 0 && <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">暂无突发事件</span>}
                {unresolvedEvents.map((event) => {
                  const priority = eventPriorityLabel(event.id, state.tutorDecision);
                  return <button key={event.id} type="button" onClick={() => setSelectedEventId(event.id)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${priority === '高' ? 'border-red-200 bg-red-50 text-red-700' : 'border-orange-200 bg-orange-50 text-orange-700'}`}><span className="mr-1">{priority === '高' ? '🔴' : '🟡'}</span>{event.title || event.eventType} · {eventStatusLabel(event.status)}</button>;
                })}
              </div>
            </div>
          </section>

          <section className="order-2 glass-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title"><Compass size={15} className="text-blue-600" />第二 · 当前战略</h3>
              <StatusBadge tone="blue" label={!hasStrategy ? '暂无' : state.currentTutorStrategy.strategyStatus === 'expired' ? '过期' : '执行中'} />
            </div>
            {!hasStrategy ? <EmptyState text="暂无战略。请先在第三阶段生成导师战术方案。" /> : (
              <CollapsibleCard
                title={`${state.currentTutorStrategy.currentStage || '未标注阶段'} · ${state.currentTutorStrategy.coreStrategy || '未填写核心策略'}`}
                className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3"
                titleClassName="text-sm font-semibold text-blue-800"
                contentClassName="pt-3"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <RecommendationRow label="核心目标" value={state.currentTutorStrategy.currentGoal} />
                  <RecommendationRow label="核心策略" value={state.currentTutorStrategy.coreStrategy} />
                  <RecommendationRow label="禁止行为" value={state.currentTutorStrategy.forbiddenBehaviors.join('\n')} />
                  <RecommendationRow label="沟通原则" value={state.currentTutorStrategy.communicationPrinciples.join('\n')} />
                </div>
                <p className="mt-2 text-[11px] text-ink-500">战略版本 v{state.currentTutorStrategy.version} · 生成时间 {formatTime(state.currentTutorStrategy.lastGeneratedAt)}</p>
              </CollapsibleCard>
            )}
          </section>

          <section className="order-3 glass-card p-4">
            <h3 className="section-title"><AlertTriangle size={15} className="text-orange-600" />第三 · 关键事件中心</h3>
            {recommendedEvent && (
              <CollapsibleCard
                title="AI推荐优先处理"
                className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3"
                titleClassName="text-[11px] font-bold text-orange-700"
                contentClassName="pt-2"
              >
                <p className="mt-1 text-sm font-semibold text-ink-100">{recommendedEvent.title || recommendedEvent.eventType}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-300">原因：{state.tutorDecision?.linkedEventId === recommendedEvent.id ? state.tutorDecision.decisionReason || '当前军师决策正在处理该事件。' : '该事件尚未解决，需要持续跟进执行结果。'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setSelectedEventId(recommendedEvent.id); setShowEventPicker(false); }} className="btn-gold text-xs">采用AI推荐</button>
                  <button type="button" onClick={() => setShowEventPicker((value) => !value)} className="btn-ghost text-xs">选择其他事件</button>
                </div>
              </CollapsibleCard>
            )}
            <div className={`mt-3 grid gap-2 ${showEventPicker ? '' : 'sm:grid-cols-2'}`}>
              {unresolvedEvents.length === 0 && <p className="text-sm text-ink-400">暂无未解决战略事件。</p>}
              {unresolvedEvents.map((event) => {
                const priority = eventPriorityLabel(event.id, state.tutorDecision);
                const selected = selectedEvent?.id === event.id;
                return (
                  <button key={event.id} type="button" onClick={() => { setSelectedEventId(event.id); setShowEventPicker(false); }} className={`rounded-lg border p-3 text-left transition ${selected ? 'border-orange-400 bg-orange-50 shadow-sm' : 'border-ink-700 bg-white hover:border-orange-200'}`}>
                    <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-ink-100">{priority === '高' ? '🔴' : priority === '中' ? '🟡' : '🟠'} {event.title || event.eventType}</span><span className="text-[10px] font-bold text-orange-700">{priority}优先级</span></div>
                    <p className="mt-1 text-xs text-ink-500">状态：{eventStatusLabel(event.status)}</p>
                  </button>
                );
              })}
            </div>
            {selectedEvent && (
              <CollapsibleCard
                title={`事件详情 · ${selectedEvent.title || selectedEvent.eventType}`}
                className="mt-3 rounded-xl border border-orange-200 bg-white p-4"
                titleClassName="text-sm font-bold text-ink-100"
                contentClassName="pt-3"
                headerActions={<select value={selectedEvent.status} onChange={(change) => updateEventStatus(selectedEvent.id, change.target.value as 'pending' | 'processing')} className="rounded-md border border-orange-200 bg-white px-2 py-1 text-xs text-ink-100"><option value="pending">待处理</option><option value="processing">处理中</option></select>}
              >
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <RecommendationRow label="触发消息" value={selectedEvent.customerMessage} />
                  <RecommendationRow label="发生时间" value={new Date(selectedEvent.createdAt).toLocaleString('zh-CN')} />
                  <RecommendationRow label="军师判断" value={selectedEvent.tutorJudgment} />
                  <RecommendationRow label="解决目标" value={selectedEvent.resolutionGoal} />
                </div>
                <div className="mt-2 rounded-lg border border-orange-100 bg-orange-50 p-3"><p className="text-[11px] font-semibold text-orange-700">军师方案</p><ol className="mt-2 space-y-1 text-sm leading-relaxed text-ink-100">{selectedEvent.executionPlan.length ? selectedEvent.executionPlan.map((step, index) => <li key={`${selectedEvent.id}_${index}`}>{index + 1}. {step}</li>) : <li>等待军师补充执行方案</li>}</ol></div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <RecommendationRow label="关联任务" value={state.tutorChat.todayTasks.filter((task) => task.linkedEventId === selectedEvent.id).map((task) => task.content).join('\n')} />
                  <RecommendationRow label="最新反馈" value={state.tutorChat.todayTasks.filter((task) => task.linkedEventId === selectedEvent.id).map((task) => task.customerFeedback).filter(Boolean).slice(-1)[0] || ''} />
                  <RecommendationRow label="关联回复" value={state.tutorDecision?.linkedEventId === selectedEvent.id ? state.tutorChat.aiSuggestion : ''} />
                  <RecommendationRow label="关联复盘" value={latestDailyReview ? [latestDailyReview.newProblem, latestDailyReview.riskChange].filter(Boolean).join('\n') : ''} />
                </div>
                <p className="mt-2 text-sm text-ink-300"><span className="font-semibold">执行记录：</span>{selectedEvent.resolution || '尚未填写最终执行结果'}</p>
                {state.tutorDecision?.linkedEventId === selectedEvent.id && state.tutorDecision.closureSuggested && <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-700">AI建议关闭：{state.tutorDecision.closureReason || '已达到当前解决条件，请导师确认。'}</p>}
                <div className="mt-3 flex justify-end"><button type="button" onClick={() => resolveTutorEvent(selectedEvent.id)} className="btn-ghost text-xs"><Check size={13} />标记已解决</button></div>
              </CollapsibleCard>
            )}
            <details className="mt-3 rounded-lg border border-ink-700 bg-white p-3">
              <summary className="cursor-pointer text-xs font-semibold text-ink-500">历史关键事件（{state.tutorEventHistory.length}）</summary>
              <div className="mt-3 space-y-2">
                {state.tutorEventHistory.length === 0 && <p className="text-sm text-ink-400">暂无已解决事件。</p>}
                {state.tutorEventHistory.slice().reverse().map((event) => (
                  <div key={event.id} className="border-l-2 border-emerald-300 pl-2">
                    <p className="text-xs font-semibold text-ink-100">{event.title || event.eventType} · 已解决</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-300">军师判断：{event.tutorJudgment || '暂无记录'}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-300">执行结果：{event.executionResult}</p>
                    <p className="mt-1 text-[10px] text-ink-500">{new Date(event.createdAt).toLocaleString('zh-CN')}</p>
                  </div>
                ))}
              </div>
            </details>
          </section>

          <section className="order-5 glass-card p-4">
            <CollapsibleCard
              title={<span className="section-title">客户消息分析</span>}
              contentClassName="pt-3"
              headerActions={<button type="button" onClick={() => aiAvailable ? void runProblemAnalysis() : openApiSettings()} disabled={analysisLoading} className="btn-gold text-xs disabled:opacity-60">{analysisLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}{analysisLoading ? '解析中…' : aiAvailable ? '解析客户问题' : 'AI未配置 · 去设置'}</button>}
            >
            <div className="grid gap-2 sm:grid-cols-2">
              <AnalysisItem label="客户当前问题分析" value={state.tutorChat.analysisResult.problemJudgment || intelligence.insights.coreProblem} />
              <AnalysisItem label="情绪状态判断" value={state.tutorChat.analysisResult.emotionAssessment || intelligence.currentState.emotion} />
              <AnalysisItem label="风险提醒" value={state.tutorChat.analysisResult.riskAlert || state.tutorChat.currentRisk || intelligence.currentState.currentRisk} warning />
              <AnalysisItem label="下一步陪跑方向" value={state.tutorChat.analysisResult.suggestedDirection} />
              <AnalysisItem label="执行情况判断" value={state.tutorChat.todayAnalysis.executionAssessment || state.tutorChat.stageInsights.executionAbility} />
              <AnalysisItem label="今日重点" value={state.tutorChat.todayAnalysis.todayFocus || state.tutorChat.todayFocus} />
            </div>
            {analysisError ? <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{analysisError}</p> : <p className="mt-3 text-[11px] text-ink-500">人工解析 · 更新时间：{state.tutorChat.realtimeAnalysisUpdatedAt ? new Date(state.tutorChat.realtimeAnalysisUpdatedAt).toLocaleString('zh-CN') : '尚未解析'}</p>}
            </CollapsibleCard>
          </section>

          <section className="order-4 glass-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title"><Compass size={15} className="text-gold-600" />第四 · 军师决策</h3>
              <button type="button" onClick={() => aiAvailable ? void regenerateTutorDecision() : openApiSettings()} disabled={decisionLoading || !selectedEvent} className="btn-ghost text-xs disabled:opacity-50">{decisionLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}{decisionLoading ? '生成中…' : aiAvailable ? '重新生成军师决策' : 'AI未配置 · 去设置'}</button>
            </div>
            <CollapsibleCard
              title={state.tutorDecision ? '当前生效决策' : '暂无即时军师决策'}
              className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
              titleClassName="text-xs font-bold text-amber-800"
              contentClassName="pt-3"
              headerActions={state.tutorDecision ? <span className="rounded-full bg-amber-600 px-2 py-1 text-[10px] font-bold text-white">{state.tutorDecision.eventImpact === 'high' ? '高' : state.tutorDecision.eventImpact === 'medium' ? '中' : '低'}影响</span> : undefined}
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <RecommendationRow label="触发事件" value={state.tutorDecision ? `${decisionEvent?.title || state.tutorDecision.eventType}（${state.tutorDecision.linkedEventId}）` : ''} />
                <RecommendationRow label="军师判断" value={state.tutorDecision?.currentJudgment || ''} />
                <RecommendationRow label="决策原因" value={state.tutorDecision?.decisionReason || ''} />
                <RecommendationRow label="执行方案" value={state.tutorDecision?.executionPlan.map((item, index) => `${index + 1}. ${item}`).join('\n') || ''} />
                <RecommendationRow label="执行方向" value={state.tutorDecision?.replyDirection || ''} />
                <RecommendationRow label="禁止动作" value={state.tutorDecision?.forbiddenActions.join('\n') || ''} />
              </div>
              <div className="mt-3 rounded-lg border border-amber-100 bg-white p-3">
                <p className="text-[11px] font-bold text-amber-700">决策依据</p>
                <div className="mt-2 grid gap-1 text-xs text-ink-300 sm:grid-cols-2"><EvidenceItem available={intelligenceAvailable} label="客户认知库" /><EvidenceItem available={state.tutorChat.messages.length > 0} label="最近聊天记录" /><EvidenceItem available={state.tutorEventHistory.length > 0} label="历史关键事件" /><EvidenceItem available={hasStrategy} label="当前战略" /></div>
                <p className="mt-2 text-xs leading-relaxed text-ink-300">来源：{state.tutorDecision ? `${state.tutorDecision.source} · ${formatTime(state.tutorDecision.createdAt)}` : '暂无决策来源'}</p>
              </div>
            </CollapsibleCard>
            {decisionError && <p className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{decisionError}</p>}
            <CollapsibleCard
              title={<span className="section-title"><Sparkles size={15} className="text-blue-600" />第五 · 聊天AI执行</span>}
              defaultCollapsed={false}
              className="mt-4"
              contentClassName="pt-3"
              headerActions={<button type="button" onClick={() => aiAvailable ? void runReplySuggestion() : openApiSettings()} disabled={replyLoading} className="btn-gold text-xs disabled:opacity-60">{replyLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}{replyLoading ? '生成中…' : aiAvailable ? '生成回复建议' : 'AI未配置 · 去设置'}</button>}
            >
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="text-[11px] font-bold text-blue-700">执行来源</p>
              <p className="mt-1 text-sm text-ink-100"><span className="font-semibold">战略ID：</span>{hasStrategy ? `v${state.currentTutorStrategy.version}` : '无'}</p>
              <p className="mt-1 text-sm text-ink-100"><span className="font-semibold">事件ID：</span>{state.tutorDecision?.linkedEventId || '无'}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-100"><span className="font-semibold">生成时间：</span>{formatTime(state.tutorChat.replySuggestionUpdatedAt)}</p>
            </div>
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[11px] font-bold text-emerald-700">当前聊天主线</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <RecommendationRow label="今日目标" value={state.tutorChat.todayExecutionPlan.todayGoal} />
                <RecommendationRow label="执行步骤（按顺序）" value={state.tutorChat.todayExecutionPlan.executionSteps.map((step, index) => `${index + 1}. ${step}`).join('\n')} />
                <RecommendationRow label="下一步方向" value={state.tutorChat.analysisResult.suggestedDirection || state.tutorChat.todayExecutionPlan.conversationDirection} />
              </div>
            </div>
            {replyError && <p className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{replyError}</p>}
            <RecommendationRow label="推荐回复内容" value={state.tutorChat.aiSuggestion} />
            <div className="mt-2"><RecommendationRow label="回复目的" value={state.tutorChat.aiReplyPurpose} /></div>
            <div className="mt-2"><RecommendationRow label="注意事项" value={state.tutorChat.aiReplyCautions} /></div>
            <div className="mt-2"><RecommendationRow label="战略一致性" value={state.tutorChat.aiStrategyAlignment} /></div>
            <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50 p-3">
              <p className="text-[11px] font-bold text-violet-700">主动聊天方向</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <RecommendationRow label="建议方向" value={state.tutorChat.nextConversationGuide.direction || state.tutorChat.todayExecutionPlan.conversationDirection} />
                <RecommendationRow label="聊天目的" value={state.tutorChat.nextConversationGuide.purpose} />
                <RecommendationRow label="预期效果" value={state.tutorChat.nextConversationGuide.expectedEffect || state.tutorChat.todayExecutionPlan.expectedOutcome} />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-ink-500">更新时间：{state.tutorChat.replySuggestionUpdatedAt ? new Date(state.tutorChat.replySuggestionUpdatedAt).toLocaleString('zh-CN') : '尚未生成'}</p>
            </CollapsibleCard>
          </section>

          <section className="order-6 glass-card p-4">
            <h3 className="section-title"><ClipboardCheck size={15} className="text-emerald-600" />第六 · 任务中心</h3>
            <CollapsibleCard
              title="突发情况处理方案"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3"
              titleClassName="text-[11px] font-bold text-red-700"
              contentClassName="pt-2"
            >
              <p className="text-sm text-ink-100"><span className="font-semibold">当前突发：</span>{state.tutorDecision?.eventDescription || '暂无突发事件'}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-100"><span className="font-semibold">军师建议：</span>{state.tutorDecision?.resolutionPlan.steps.join('；') || '暂无突发事件任务。'}</p>
              <p className="mt-1 text-xs font-semibold text-red-700">执行状态：{state.tutorDecision ? eventStatusLabel(decisionEvent?.status || 'pending') : '暂无'}</p>
            </CollapsibleCard>
            <CollapsibleCard
              title="手把手带练 · 定制化7天破冰破局排期"
              className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"
              titleClassName="text-[11px] font-bold text-emerald-700"
              contentClassName="pt-3"
            >
              {!sevenDayPlanText ? <p className="mt-3 text-sm text-ink-400">尚未生成7天计划。</p> : <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {sevenDayItems.map((item) => (
                  <div key={item.day} className={`rounded-lg border p-3 ${item.status === 'completed' ? 'border-emerald-200 bg-white' : item.status === 'current' ? 'border-blue-300 bg-blue-50 shadow-sm' : 'border-ink-700 bg-white'}`}>
                    <div className="flex items-center justify-between"><p className="text-sm font-bold text-ink-100">Day {item.day}</p><span className={`text-xs font-semibold ${item.status === 'completed' ? 'text-emerald-700' : item.status === 'current' ? 'text-blue-700' : 'text-ink-400'}`}>{item.status === 'completed' ? '✓ 已完成' : item.status === 'current' ? '🔵 当前执行' : '未开始'}</span></div>
                    {item.content && <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-300">{item.content}</p>}
                  </div>
                ))}
              </div>}
            </CollapsibleCard>
            <CollapsibleCard
              title="AI任务调整建议"
              className="mt-4"
              titleClassName="text-sm font-bold text-ink-100"
              contentClassName="pt-3"
            >
            {state.tutorChat.taskRecommendation.action === 'none' ? (
              <p className="text-sm text-ink-400">暂无需要调整的任务。</p>
            ) : (
              <div className="space-y-2">
                <RecommendationRow label="当前任务问题" value={state.tutorChat.taskRecommendation.currentTaskProblem} />
                <RecommendationRow label="推荐调整" value={actionLabel(state.tutorChat.taskRecommendation.action)} />
                <RecommendationRow label="调整原因" value={state.tutorChat.taskRecommendation.reason} />
                <RecommendationRow label="推荐任务目标" value={state.tutorChat.taskRecommendation.recommendedGoal} />
                <RecommendationRow label="推荐任务内容" value={state.tutorChat.taskRecommendation.recommendedContent} />
                <RecommendationRow label="优先级" value={priorityLabel(state.tutorChat.taskRecommendation.priority)} />
                {(state.tutorChat.taskRecommendation.action === 'modify' || state.tutorChat.taskRecommendation.action === 'pause') && (
                  <RecommendationRow label="目标任务" value={state.tutorChat.todayTasks.find((task) => task.id === state.tutorChat.taskRecommendation.targetTaskId)?.content || '未找到有效目标任务，无法应用'} />
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={applyTaskRecommendation} disabled={(state.tutorChat.taskRecommendation.action === 'add' && !state.tutorChat.taskRecommendation.recommendedContent.trim()) || ((state.tutorChat.taskRecommendation.action === 'modify' || state.tutorChat.taskRecommendation.action === 'pause') && !state.tutorChat.todayTasks.some((task) => task.id === state.tutorChat.taskRecommendation.targetTaskId))} className="btn-gold text-xs disabled:opacity-50">
                    {state.tutorChat.taskRecommendation.action === 'add' ? '确认新增任务' : state.tutorChat.taskRecommendation.action === 'modify' ? '确认修改任务' : '确认暂停任务'}
                  </button>
                  <button type="button" onClick={ignoreTaskRecommendation} className="btn-ghost text-xs">忽略建议</button>
                </div>
              </div>
            )}
            </CollapsibleCard>
            <CollapsibleCard
              title="下一步陪跑方向"
              className="mt-3 border-t border-ink-700 pt-3"
              titleClassName="text-[11px] font-semibold text-ink-500"
              contentClassName="pt-2"
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-300">{state.tutorChat.analysisResult.suggestedDirection || '暂无下一步陪跑方向。'}</p>
            </CollapsibleCard>
          </section>

          <section className="order-6 glass-card p-4">
            <h3 className="section-title"><ClipboardCheck size={15} className="text-emerald-600" />每日任务与执行反馈</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr]">
              <select value={taskType} onChange={(event) => setTaskType(event.target.value as TutorChatTask['type'])} className="premium-input text-sm"><option value="today">今日任务</option><option value="stage">阶段任务</option><option value="history">历史任务</option></select>
              <input value={taskGoal} onChange={(event) => setTaskGoal(event.target.value)} className="premium-input text-sm" placeholder="任务目标" />
            </div>
            <div className="mt-2 flex gap-2">
              <input value={taskContent} onChange={(event) => setTaskContent(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addTask(); }} className="premium-input text-sm" placeholder="任务内容" />
              <button type="button" onClick={addTask} disabled={!taskContent.trim()} className="btn-gold shrink-0 text-xs disabled:opacity-50"><Plus size={14} />新增</button>
            </div>
            <div className="mt-3 flex gap-2">
              {(['today', 'stage', 'history'] as const).map((type) => <button key={type} type="button" onClick={() => setTaskView(type)} className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${taskView === type ? 'border-accent-400 bg-accent-50 text-accent-700' : 'border-ink-700 bg-white text-ink-500'}`}>{type === 'today' ? '今日任务' : type === 'stage' ? '阶段任务' : '历史任务'} ({state.tutorChat.todayTasks.filter((task) => task.type === type).length})</button>)}
            </div>
            <div className="mt-3 space-y-2">
              {visibleTasks.length === 0 && <p className="py-3 text-center text-sm text-ink-400">暂无此类任务</p>}
              {visibleTasks.map((task) => (
                <div key={task.id} className="rounded-lg border border-ink-700 bg-white p-3">
                  <div className="flex items-start justify-between gap-3"><div><p className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${task.source === 'event_adjustment' ? 'bg-orange-50 text-orange-700' : task.source === 'strategy_plan' ? 'bg-blue-50 text-blue-700' : task.source === 'manual' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>来源：{taskSourceLabel(task)}</p><p className="mt-2 text-xs font-semibold text-ink-500">任务目标：{task.goal || '未填写任务目标'}</p><p className="mt-1 text-sm font-medium text-ink-100">任务内容：{task.content}</p>{task.linkedEventId && <p className="mt-1 text-[10px] text-orange-700">关联事件：{task.linkedEventId}</p>}</div><select value={task.status} onChange={(event) => { const status = event.target.value as TutorChatTask['status']; updateTask(task.id, { status, completedAt: status === 'completed' ? Date.now() : null }); }} className="rounded-md border border-ink-700 bg-white px-2 py-1 text-xs text-ink-100"><option value="pending">待完成</option><option value="completed">已完成</option><option value="incomplete">未完成</option></select></div>
                  {task.status === 'incomplete' && <input value={task.incompleteReason} onChange={(event) => updateTask(task.id, { incompleteReason: event.target.value })} className="premium-input mt-2 text-xs" placeholder="未完成原因" />}
                  <textarea value={task.customerFeedback} onChange={(event) => updateTask(task.id, { customerFeedback: event.target.value })} rows={2} className="premium-input mt-2 resize-y text-xs" placeholder="完成反馈：记录客户执行情况和结果" />
                  <textarea value={task.mentorNote} onChange={(event) => updateTask(task.id, { mentorNote: event.target.value })} rows={2} className="premium-input mt-2 resize-y text-xs" placeholder="导师备注" />
                  <p className="mt-2 text-[10px] text-ink-500">更新时间：{task.updatedAt ? new Date(task.updatedAt).toLocaleString('zh-CN') : '暂无'}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="order-6 glass-card p-4">
            <h3 className="section-title">任务完成反馈</h3>
            <textarea value={state.tutorChat.taskFeedback} onChange={(event) => setTutorChat({ taskFeedback: event.target.value, updatedAt: Date.now() })} rows={3} className="premium-input mt-3 resize-y text-sm" placeholder="记录整体完成情况、客户变化和下一步调整..." />
          </section>

          <section className="order-7 glass-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title"><BookOpen size={15} className="text-violet-600" />第七 · 每日复盘</h3>
              <button type="button" onClick={() => aiAvailable ? void generateDailyReview() : openApiSettings()} disabled={dailyReviewLoading} className="btn-gold text-xs disabled:opacity-60">{dailyReviewLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}{dailyReviewLoading ? '复盘生成中…' : aiAvailable ? '生成今日陪跑复盘' : 'AI未配置 · 去设置'}</button>
            </div>
            {dailyReviewError && <p className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">{dailyReviewError}</p>}
            {latestDailyReview ? (
              <CollapsibleCard
                title="今日复盘"
                className="mt-3"
                titleClassName="text-sm font-bold text-ink-100"
                contentClassName="space-y-2 pt-3"
                headerActions={<p className="text-[11px] text-ink-500">{latestDailyReview.date} · {new Date(latestDailyReview.createdAt).toLocaleTimeString('zh-CN')}</p>}
              >
                <RecommendationRow label="客户变化" value={[latestDailyReview.customerStatusChange, latestDailyReview.emotionChange, latestDailyReview.customerProgress].filter(Boolean).join('\n')} />
                <RecommendationRow label="事件变化" value={[latestDailyReview.newProblem, latestDailyReview.riskChange].filter(Boolean).join('\n')} />
                <RecommendationRow label="任务完成" value={latestDailyReview.executionChange} />
                <RecommendationRow label="明日重点" value={latestDailyReview.tomorrowFocus} />
                <div className="flex flex-wrap gap-2 rounded-lg border border-violet-100 bg-violet-50 p-3 text-[11px] font-semibold text-violet-700"><span>当前战略：{hasStrategy ? `v${state.currentTutorStrategy.version}` : '无'}</span><span>· 当前未解决事件 {unresolvedEvents.length}</span><span>· 今日任务 {state.tutorChat.todayTasks.filter((task) => task.type === 'today').length}</span></div>
                {state.tutorChat.dailyReviews.length > 1 && (
                  <CollapsibleCard
                    title={`历史复盘（${state.tutorChat.dailyReviews.length - 1}）`}
                    className="rounded-lg border border-ink-700 bg-white p-3"
                    titleClassName="text-xs font-semibold text-ink-500"
                    contentClassName="mt-2 space-y-2"
                  >
                    {state.tutorChat.dailyReviews.slice(0, -1).reverse().map((review) => (
                      <div key={review.id} className="border-l-2 border-violet-300 pl-2">
                        <p className="text-[10px] text-ink-500">{review.date}</p>
                        <p className="text-xs text-ink-200">{review.customerProgress || review.customerStatusChange || '暂无内容'}</p>
                      </div>
                    ))}
                  </CollapsibleCard>
                )}
              </CollapsibleCard>
            ) : <p className="mt-3 text-sm text-ink-400">尚未生成每日复盘。</p>}
            <div className="mt-3 border-t border-ink-700 pt-3 text-xs text-ink-500">聊天摘要：{latestChatSummary ? `${latestChatSummary.period}（共 ${state.tutorChat.chatSummaries.length} 条摘要）` : '聊天超过摘要阈值后自动生成；原始记录不会删除'}</div>
          </section>

          <section className="order-8 glass-card p-4">
            <h3 className="section-title">第八 · 客户认知库参考</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-100">{intelligence.profile.basicSituation || '暂无基础情况'}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-200">{intelligence.profile.relationshipBackground || '暂无关系背景'}</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-300">心理需求：{intelligence.insights.psychologicalNeed || '暂无认知'}；行为模式：{intelligence.insights.behaviorPattern || '暂无认知'}</p>
            <div className="mt-3 space-y-2">
              {recentMemories.length === 0 && <p className="text-sm text-ink-400">暂无认知记录</p>}
              {recentMemories.map((memory) => <div key={memory.id} className="border-l-2 border-accent-300 pl-2"><p className="text-[10px] text-ink-500">{memory.source} · {new Date(memory.timestamp).toLocaleString('zh-CN')}</p><p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink-200">{memory.content}</p></div>)}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function AnalysisItem({ label, value, warning = false }: { label: string; value: string; warning?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${warning ? 'border-amber-200 bg-amber-50' : 'border-ink-700 bg-white'}`}>
      <p className={`flex items-center gap-1 text-[11px] font-semibold ${warning ? 'text-amber-700' : 'text-ink-500'}`}>
        {warning && <AlertTriangle size={12} />}{label}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-100">{value || '等待后续 tutorAI 分析'}</p>
    </div>
  );
}

function emptyTaskRecommendation(): TutorTaskRecommendation {
  return {
    action: 'none', needsNewTask: false, needsAdjustment: false,
    currentTaskProblem: '', reason: '', recommendedGoal: '', recommendedContent: '', priority: '', targetTaskId: '',
  };
}

function actionLabel(action: TutorTaskRecommendation['action']): string {
  if (action === 'add') return '推荐新增任务';
  if (action === 'modify') return '推荐修改当前任务';
  if (action === 'pause') return '推荐暂停当前任务';
  return '无需调整';
}

function priorityLabel(priority: TutorTaskRecommendation['priority']): string {
  if (priority === 'high') return '高';
  if (priority === 'medium') return '中';
  if (priority === 'low') return '低';
  return '未指定';
}

function RecommendationRow({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-ink-700 bg-white p-3"><p className="text-[11px] font-semibold text-ink-500">{label}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-100">{value || '暂无'}</p></div>;
}

function SummaryItem({ label, value, warning = false }: { label: string; value: string; warning?: boolean }) {
  return <div className={`rounded-lg border p-3 ${warning && value ? 'border-red-200 bg-red-50' : 'border-ink-700 bg-white'}`}><p className="text-[10px] font-semibold text-ink-500">{label}</p><p className={`mt-1 line-clamp-2 text-sm font-semibold ${warning && value ? 'text-red-700' : 'text-ink-100'}`}>{value || '暂无'}</p></div>;
}

function StatusBadge({ label, tone }: { label: string; tone: 'blue' | 'orange' | 'green' | 'red' | 'gray' }) {
  const tones = { blue: 'bg-blue-100 text-blue-700', orange: 'bg-orange-100 text-orange-700', green: 'bg-emerald-100 text-emerald-700', red: 'bg-red-100 text-red-700', gray: 'bg-slate-100 text-slate-600' };
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${tones[tone]}`}>{label}</span>;
}

function EvidenceItem({ available, label }: { available: boolean; label: string }) {
  return <span className={available ? 'text-emerald-700' : 'text-ink-400'}>{available ? '✔' : '—'} {label}{available ? '' : '（无数据）'}</span>;
}

function EmptyState({ text }: { text: string }) {
  return <p className="mt-3 rounded-lg border border-dashed border-ink-700 bg-white p-4 text-center text-sm text-ink-400">{text}</p>;
}

function formatTime(value: number | null | undefined): string {
  return value ? new Date(value).toLocaleString('zh-CN') : '尚未生成';
}

function eventPriorityLabel(eventId: string, decision: TutorDecision | null): '高' | '中' | '低' {
  if (decision?.linkedEventId !== eventId) return '中';
  return decision.eventImpact === 'high' ? '高' : decision.eventImpact === 'medium' ? '中' : '低';
}

function eventStatusLabel(status: string): string {
  if (status === 'processing') return '处理中';
  if (status === 'resolved') return '已解决';
  return '待处理';
}

function taskSourceLabel(task: TutorChatTask): string {
  if (task.source === 'event_adjustment') return '突发事件调整';
  if (task.source === 'strategy_plan') return '军师战略计划';
  if (task.source === 'manual') return '导师手动任务';
  return '来源未记录（旧任务）';
}

function buildSevenDayItems(plan: string, tasks: TutorChatTask[], activePlanDay: string): Array<{ day: number; content: string; status: 'completed' | 'current' | 'pending' }> {
  const normalized = plan.trim();
  if (!normalized) return [];
  const activeDayMatch = activePlanDay.match(/(?:Day\s*|第\s*)([1-7])/i);
  const activeDay = activeDayMatch ? Number(activeDayMatch[1]) : null;
  return Array.from({ length: 7 }, (_, index) => {
    const day = index + 1;
    const marker = new RegExp(`(?:Day\\s*${day}|第\\s*${day}\\s*天)`, 'i');
    const nextMarker = day < 7 ? new RegExp(`(?:Day\\s*${day + 1}|第\\s*${day + 1}\\s*天)`, 'i') : null;
    const start = normalized.search(marker);
    let content = '';
    if (start >= 0) {
      const tail = normalized.slice(start);
      const next = nextMarker ? tail.search(nextMarker) : -1;
      content = (next > 0 ? tail.slice(0, next) : tail).trim().slice(0, 260);
    }
    const dayTasks = tasks.filter((task) => task.source === 'strategy_plan' && task.planDay === day);
    const status = dayTasks.length > 0 && dayTasks.every((task) => task.status === 'completed')
      ? 'completed'
      : dayTasks.some((task) => task.status !== 'completed') || activeDay === day
        ? 'current'
        : 'pending';
    return { day, content, status };
  });
}
