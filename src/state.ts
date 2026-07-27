import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  DEFAULT_STATE,
  WeChatInputs,
  PhoneInputs,
  PhoneOutputs,
  PhoneInformationCollectionAnalysis,
  TutorInputs,
  TutorOutputs,
  TutorChat,
  UpgradeInputs,
  UpgradeOutputs,
  CaseData,
  CaseState,
  DecisionState,
  EightQuestionState,
  CaseWorkspace,
  CaseFieldSource,
  DEFAULT_CASE_WORKSPACE,
  DEFAULT_CASE_STATE,
  DEFAULT_DECISION_STATE,
  DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS,
  DEFAULT_EIGHT_QUESTION_STATE,
  DEFAULT_WECHAT_CONSULTATION_ENTRY_STATE,
  DEFAULT_WECHAT_FLOW_STAGE,
  DEFAULT_PHONE_INFORMATION_COLLECTION_ANALYSIS,
  CustomerIntelligence,
  CurrentTutorStrategy,
  TutorDecision,
  TutorEventHistory,
  TutorEventRecord,
  DEFAULT_TUTOR_CHAT,
  TacticalPlan,
} from './types';
import {
  alignEightQuestionConversationPosition,
  applyManualEightQuestionConfirmation,
  CASE_FIELD_KEYS,
  confirmEightQuestionCandidate,
  migrateCaseData,
  migrateEightQuestionConversationProgress,
  migrateEightQuestionState,
  migrateFieldSources,
  rejectAiEightQuestionCandidate,
  updateAiEightQuestionCandidate,
} from './case/CaseData';
import {
  advanceWechatFlowState,
  migrateWechatFormalSummaryState,
  migrateWechatConsultationEntryState,
  migrateWechatFlowStage,
} from './case/WechatFlow';
import {
  createCustomerIntelligence,
  CustomerIntelligencePatch,
  mergeCustomerIntelligence,
  migrateCustomerIntelligence,
} from './customer/CustomerIntelligence';
import { updateProfileState } from './profiles';
import {
  createCurrentTutorStrategy,
  migrateCurrentTutorStrategy,
  TUTOR_STRATEGY_VALIDITY_MS,
} from './tutor/CurrentTutorStrategy';
import { migrateTutorDecision, migrateTutorEventHistory, migrateTutorEventRecords } from './tutor/TutorDecision';
import {
  applyWechatTurnDecisionResult,
  WechatTurnDecisionResultInput,
} from './case/WechatTurnDecisionResult';

const STORAGE_KEY = 'loveengine_state_v1';

function migrateCaseState(value?: Partial<CaseState>): CaseState {
  const completion = Number(value?.stageCompletion);
  return {
    ...DEFAULT_CASE_STATE,
    ...value,
    stageCompletion: Number.isFinite(completion) ? Math.min(100, Math.max(0, Math.round(completion))) : 0,
    collectedInformation: {
      ...DEFAULT_CASE_STATE.collectedInformation,
      ...value?.collectedInformation,
    },
    updatedAt: typeof value?.updatedAt === 'number' ? value.updatedAt : null,
    lastAnalyzedMessageAt: typeof value?.lastAnalyzedMessageAt === 'number' ? value.lastAnalyzedMessageAt : null,
    lastAnalyzedTranscriptHash: typeof value?.lastAnalyzedTranscriptHash === 'string' ? value.lastAnalyzedTranscriptHash : '',
  };
}

function migratePhoneInformationCollectionAnalysis(value: unknown): PhoneInformationCollectionAnalysis {
  const fallback = DEFAULT_PHONE_INFORMATION_COLLECTION_ANALYSIS;
  if (!value || typeof value !== 'object') return { ...fallback, factUpdates: [] };
  const source = value as Partial<PhoneInformationCollectionAnalysis>;
  return {
    newInformationSummary: typeof source.newInformationSummary === 'string' ? source.newInformationSummary : '',
    userPainPoints: typeof source.userPainPoints === 'string' ? source.userPainPoints : '',
    coreProblem: typeof source.coreProblem === 'string' ? source.coreProblem : '',
    relationshipAnalysis: typeof source.relationshipAnalysis === 'string' ? source.relationshipAnalysis : '',
    psychologicalState: typeof source.psychologicalState === 'string' ? source.psychologicalState : '',
    exRelationshipRisk: typeof source.exRelationshipRisk === 'string' ? source.exRelationshipRisk : '',
    nextStageDirection: typeof source.nextStageDirection === 'string' ? source.nextStageDirection : '',
    followUpStrategy: typeof source.followUpStrategy === 'string' ? source.followUpStrategy : '',
    conversionAdvice: typeof source.conversionAdvice === 'string' ? source.conversionAdvice : '',
    pricingDirection: typeof source.pricingDirection === 'string' ? source.pricingDirection : '',
    objectionHandlingDirection: typeof source.objectionHandlingDirection === 'string' ? source.objectionHandlingDirection : '',
    factUpdates: Array.isArray(source.factUpdates)
      ? source.factUpdates.filter((update) => update && typeof update === 'object' && typeof update.field === 'string' && typeof update.value === 'string' && typeof update.evidence === 'string')
      : [],
    generatedAt: typeof source.generatedAt === 'number' ? source.generatedAt : null,
  };
}

function migrateDecisionState(value?: Partial<DecisionState>): DecisionState {
  return {
    ...DEFAULT_DECISION_STATE,
    ...value,
    updatedAt: typeof value?.updatedAt === 'number' ? value.updatedAt : null,
    lastAnalyzedMessageAt: typeof value?.lastAnalyzedMessageAt === 'number' ? value.lastAnalyzedMessageAt : null,
    lastAnalyzedTranscriptHash: typeof value?.lastAnalyzedTranscriptHash === 'string' ? value.lastAnalyzedTranscriptHash : '',
  };
}

function migrateCaseWorkspace(value?: Partial<CaseWorkspace>, storedStage?: unknown): CaseWorkspace {
  const execution = value?.conversationExecutionState;
  const legacyValue = value as (Partial<CaseWorkspace> & { turnDecisionShadowRecords?: unknown }) | undefined;
  const { turnDecisionShadowRecords: _ignoredShadowRecords, ...compatibleValue } = legacyValue ?? {};
  void _ignoredShadowRecords;
  return {
    ...DEFAULT_CASE_WORKSPACE,
    ...compatibleValue,
    chatMessages: Array.isArray(value?.chatMessages) ? value.chatMessages : [],
    lastTurnDecision: value?.lastTurnDecision && typeof value.lastTurnDecision === 'object'
      ? value.lastTurnDecision
      : null,
    formalSummaryState: migrateWechatFormalSummaryState(value?.formalSummaryState, storedStage),
    wechatAiValidationResult: value?.wechatAiValidationResult
      && typeof value.wechatAiValidationResult === 'object'
      && typeof value.wechatAiValidationResult.accepted === 'boolean'
      ? value.wechatAiValidationResult
      : null,
    conversationExecutionState: {
      ...DEFAULT_CASE_WORKSPACE.conversationExecutionState,
      ...execution,
      completedSteps: Array.isArray(execution?.completedSteps)
        ? execution.completedSteps.filter((item): item is string => typeof item === 'string')
        : [],
      updatedAt: typeof execution?.updatedAt === 'number' ? execution.updatedAt : null,
    },
  };
}

function migrateTutorChat(value: unknown): TutorChat {
  if (!value || typeof value !== 'object') {
    return {
      ...DEFAULT_TUTOR_CHAT,
      analysisResult: { ...DEFAULT_TUTOR_CHAT.analysisResult },
      stageInsights: { ...DEFAULT_TUTOR_CHAT.stageInsights },
      todayAnalysis: { ...DEFAULT_TUTOR_CHAT.todayAnalysis },
      todayExecutionPlan: { ...DEFAULT_TUTOR_CHAT.todayExecutionPlan },
      nextConversationGuide: { ...DEFAULT_TUTOR_CHAT.nextConversationGuide },
      conversationExecutionState: { ...DEFAULT_TUTOR_CHAT.conversationExecutionState, completedSteps: [] },
      messages: [],
      todayTasks: [],
    };
  }

  const source = value as Partial<TutorChat> & {
    analysisResult?: TutorChat['analysisResult'] | string;
    taskRecommendation?: TutorChat['taskRecommendation'] | string;
  };
  const legacyAnalysis = typeof source.analysisResult === 'string' ? source.analysisResult : '';
  const analysisResult = source.analysisResult && typeof source.analysisResult === 'object'
    ? source.analysisResult
    : { ...DEFAULT_TUTOR_CHAT.analysisResult, problemJudgment: legacyAnalysis };
  const tasks = Array.isArray(source.todayTasks) ? source.todayTasks : [];
  const legacyTaskRecommendation = typeof source.taskRecommendation === 'string' ? source.taskRecommendation : '';
  const taskRecommendation = source.taskRecommendation && typeof source.taskRecommendation === 'object'
    ? source.taskRecommendation
    : { ...DEFAULT_TUTOR_CHAT.taskRecommendation, reason: legacyTaskRecommendation };

  return {
    ...DEFAULT_TUTOR_CHAT,
    ...source,
    source: source.source === 'tutorAI' ? 'tutorAI' : null,
    analysisResult: { ...DEFAULT_TUTOR_CHAT.analysisResult, ...analysisResult },
    taskRecommendation: { ...DEFAULT_TUTOR_CHAT.taskRecommendation, ...taskRecommendation },
    stageInsights: { ...DEFAULT_TUTOR_CHAT.stageInsights, ...source.stageInsights },
    todayAnalysis: { ...DEFAULT_TUTOR_CHAT.todayAnalysis, ...source.todayAnalysis },
    todayExecutionPlan: {
      ...DEFAULT_TUTOR_CHAT.todayExecutionPlan,
      ...source.todayExecutionPlan,
      requiredConditions: Array.isArray(source.todayExecutionPlan?.requiredConditions) ? source.todayExecutionPlan.requiredConditions : [],
      executionSteps: Array.isArray(source.todayExecutionPlan?.executionSteps) ? source.todayExecutionPlan.executionSteps : [],
      forbiddenActions: Array.isArray(source.todayExecutionPlan?.forbiddenActions) ? source.todayExecutionPlan.forbiddenActions : [],
    },
    nextConversationGuide: { ...DEFAULT_TUTOR_CHAT.nextConversationGuide, ...source.nextConversationGuide },
    conversationExecutionState: {
      ...DEFAULT_TUTOR_CHAT.conversationExecutionState,
      ...source.conversationExecutionState,
      executionStatus: source.conversationExecutionState?.executionStatus === 'waiting_customer'
        || source.conversationExecutionState?.executionStatus === 'customer_replied'
        || source.conversationExecutionState?.executionStatus === 'needs_adjustment'
        ? source.conversationExecutionState.executionStatus
        : 'needs_adjustment',
      completedSteps: Array.isArray(source.conversationExecutionState?.completedSteps)
        ? source.conversationExecutionState.completedSteps.filter((item): item is string => typeof item === 'string')
        : [],
    },
    todayAnalysisUpdatedAt: typeof source.todayAnalysisUpdatedAt === 'number' ? source.todayAnalysisUpdatedAt : null,
    realtimeAnalysisUpdatedAt: typeof source.realtimeAnalysisUpdatedAt === 'number' ? source.realtimeAnalysisUpdatedAt : null,
    replySuggestionUpdatedAt: typeof source.replySuggestionUpdatedAt === 'number' ? source.replySuggestionUpdatedAt : null,
    dailyReviews: Array.isArray(source.dailyReviews) ? source.dailyReviews : [],
    chatSummaries: Array.isArray(source.chatSummaries) ? source.chatSummaries : [],
    messages: Array.isArray(source.messages) ? source.messages : [],
    todayTasks: tasks.map((task, index) => {
      const legacy = task as Partial<TutorChat['todayTasks'][number]> & { completed?: boolean; feedback?: string };
      return {
        id: typeof legacy.id === 'string' ? legacy.id : `legacy_task_${index}`,
        type: legacy.type === 'stage' || legacy.type === 'history' ? legacy.type : 'today',
        goal: typeof legacy.goal === 'string' ? legacy.goal : '',
        content: typeof legacy.content === 'string' ? legacy.content : '',
        status: legacy.status === 'completed' || legacy.completed
          ? 'completed'
          : legacy.status === 'incomplete' ? 'incomplete' : 'pending',
        customerFeedback: typeof legacy.customerFeedback === 'string'
          ? legacy.customerFeedback
          : typeof legacy.feedback === 'string' ? legacy.feedback : '',
        mentorNote: typeof legacy.mentorNote === 'string' ? legacy.mentorNote : '',
        incompleteReason: typeof legacy.incompleteReason === 'string' ? legacy.incompleteReason : '',
        createdAt: typeof legacy.createdAt === 'number' ? legacy.createdAt : 0,
        updatedAt: typeof legacy.updatedAt === 'number' ? legacy.updatedAt : 0,
        completedAt: typeof legacy.completedAt === 'number' ? legacy.completedAt : null,
      };
    }),
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const caseData = migrateCaseData(parsed.caseData, parsed.wechatInputs);
    const caseFieldSources = migrateFieldSources(parsed.caseFieldSources, caseData);
    const eightQuestionConversationProgress = migrateEightQuestionConversationProgress(parsed.eightQuestionConversationProgress);
    const eightQuestionState = alignEightQuestionConversationPosition(
      migrateEightQuestionState(parsed.eightQuestionState, caseData, caseFieldSources, parsed.caseFieldSources),
      eightQuestionConversationProgress
    );
    const caseWorkspace = migrateCaseWorkspace(parsed.caseWorkspace, parsed.wechatFlowStage);
    const wechatConsultationEntryState = migrateWechatConsultationEntryState(
      parsed.wechatConsultationEntryState,
      parsed.wechatFlowStage,
      caseWorkspace.chatAnalysis
    );
    return {
      version: 2,
      activeProfileId: typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId : null,
      caseData,
      caseState: migrateCaseState(parsed.caseState),
      decisionState: migrateDecisionState(parsed.decisionState),
      customerIntelligence: migrateCustomerIntelligence(parsed.customerIntelligence),
      caseFieldSources,
      eightQuestionState,
      eightQuestionConversationProgress,
      wechatConsultationEntryState,
      wechatFlowStage: migrateWechatFlowStage(
        parsed.wechatFlowStage,
        wechatConsultationEntryState,
        eightQuestionState,
        caseWorkspace.formalSummaryState
      ),
      caseWorkspace,
      wechatInputs: { ...DEFAULT_STATE.wechatInputs, ...parsed.wechatInputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs, ...parsed.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs, ...parsed.phoneOutputs },
      phoneInformationCollectionAnalysis: migratePhoneInformationCollectionAnalysis(parsed.phoneInformationCollectionAnalysis),
      tutorInputs: { ...DEFAULT_STATE.tutorInputs, ...parsed.tutorInputs },
      tutorOutputs: { emergencyScript: parsed.tutorOutputs?.emergencyScript ?? '' },
      tacticalPlan: parsed.tacticalPlan && typeof parsed.tacticalPlan === 'object' ? parsed.tacticalPlan : null,
      currentTutorStrategy: migrateCurrentTutorStrategy(parsed.currentTutorStrategy),
      tutorDecision: migrateTutorDecision(parsed.tutorDecision),
      tutorEventRecords: migrateTutorEventRecords(parsed.tutorEventRecords),
      tutorEventHistory: migrateTutorEventHistory(parsed.tutorEventHistory),
      tutorChat: migrateTutorChat(parsed.tutorChat),
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs, ...parsed.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs, ...parsed.upgradeOutputs },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

type Patch<T> = Partial<T> | ((prev: T) => Partial<T>);

function applyPatch<T>(prev: T, patch: Patch<T>): T {
  const p = typeof patch === 'function' ? patch(prev) : patch;
  return { ...prev, ...p };
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (state.activeProfileId) updateProfileState(state.activeProfileId, state);
    } catch {
      // storage full or unavailable — ignore silently
    }
  }, [state]);

  useEffect(() => {
    const strategy = state.currentTutorStrategy;
    if (strategy.strategyStatus !== 'active' || strategy.lastGeneratedAt === null) return;
    const remaining = strategy.lastGeneratedAt + TUTOR_STRATEGY_VALIDITY_MS - Date.now();
    if (remaining <= 0) {
      setState((current) => ({
        ...current,
        currentTutorStrategy: { ...current.currentTutorStrategy, strategyStatus: 'expired' },
      }));
      return;
    }
    const timer = window.setTimeout(() => {
      setState((current) => ({
        ...current,
        currentTutorStrategy: { ...current.currentTutorStrategy, strategyStatus: 'expired' },
      }));
    }, Math.min(remaining, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [state.currentTutorStrategy.lastGeneratedAt, state.currentTutorStrategy.strategyStatus]);

  const setWeChatInputs = useCallback((patch: Patch<WeChatInputs>) => {
    setState((s) => ({ ...s, wechatInputs: applyPatch(s.wechatInputs, patch) }));
  }, []);

  const setCaseData = useCallback((patch: Partial<CaseData>, source: CaseFieldSource = 'manual') => {
    setState((s) => {
      const caseData = { ...s.caseData, ...patch };
      const caseFieldSources = { ...s.caseFieldSources };
      for (const key of CASE_FIELD_KEYS) {
        if (key in patch) caseFieldSources[key] = source;
      }
      const eightQuestionState = source === 'manual'
        ? alignEightQuestionConversationPosition(
            applyManualEightQuestionConfirmation(s.eightQuestionState, patch),
            s.eightQuestionConversationProgress
          )
        : s.eightQuestionState;
      const flow = advanceWechatFlowState(
        s.wechatFlowStage,
        s.wechatConsultationEntryState,
        eightQuestionState,
        s.caseWorkspace.formalSummaryState
      );
      return {
        ...s,
        caseData,
        caseFieldSources,
        eightQuestionState,
        wechatFlowStage: flow.wechatFlowStage,
        caseWorkspace: {
          ...s.caseWorkspace,
          formalSummaryState: flow.formalSummaryState,
        },
      };
    });
  }, []);

  const setCaseState = useCallback((patch: Patch<CaseState>) => {
    setState((s) => ({ ...s, caseState: applyPatch(s.caseState, patch) }));
  }, []);

  const setDecisionState = useCallback((patch: Patch<DecisionState>) => {
    setState((s) => ({ ...s, decisionState: applyPatch(s.decisionState, patch) }));
  }, []);

  const setCustomerIntelligence = useCallback((patch: CustomerIntelligencePatch | ((prev: CustomerIntelligence) => CustomerIntelligencePatch)) => {
    setState((s) => ({
      ...s,
      customerIntelligence: mergeCustomerIntelligence(
        s.customerIntelligence,
        typeof patch === 'function' ? patch(s.customerIntelligence) : patch
      ),
    }));
  }, []);

  const setActiveProfileId = useCallback((activeProfileId: string | null) => {
    setState((s) => ({ ...s, activeProfileId }));
  }, []);

  const setCaseWorkspace = useCallback((patch: Patch<CaseWorkspace>) => {
    setState((s) => {
      const caseWorkspace = applyPatch(s.caseWorkspace, patch);
      const flow = caseWorkspace.chatMessages !== s.caseWorkspace.chatMessages
        ? advanceWechatFlowState(
            s.wechatFlowStage,
            s.wechatConsultationEntryState,
            s.eightQuestionState,
            caseWorkspace.formalSummaryState
          )
        : {
            wechatFlowStage: s.wechatFlowStage,
            formalSummaryState: caseWorkspace.formalSummaryState,
          };
      return {
        ...s,
        caseWorkspace: {
          ...caseWorkspace,
          formalSummaryState: flow.formalSummaryState,
        },
        wechatFlowStage: flow.wechatFlowStage,
      };
    });
  }, []);

  const setEightQuestionState = useCallback((patch: Patch<EightQuestionState>) => {
    setState((s) => {
      const eightQuestionState = alignEightQuestionConversationPosition(
        applyPatch(s.eightQuestionState, patch),
        s.eightQuestionConversationProgress
      );
      const flow = advanceWechatFlowState(
        s.wechatFlowStage,
        s.wechatConsultationEntryState,
        eightQuestionState,
        s.caseWorkspace.formalSummaryState
      );
      return {
        ...s,
        eightQuestionState,
        wechatFlowStage: flow.wechatFlowStage,
        caseWorkspace: {
          ...s.caseWorkspace,
          formalSummaryState: flow.formalSummaryState,
        },
      };
    });
  }, []);

  const applyWechatTurnDecisionAnalysis = useCallback((input: WechatTurnDecisionResultInput) => {
    setState((s) => applyWechatTurnDecisionResult(s, input));
  }, []);

  const confirmAiEightQuestionCandidate = useCallback((field: keyof CaseData) => {
    setState((s) => {
      const confirmed = confirmEightQuestionCandidate(
        s.eightQuestionState,
        s.caseData,
        s.caseFieldSources,
        field
      );
      if (!confirmed) return s;
      const eightQuestionState = alignEightQuestionConversationPosition(
        confirmed.eightQuestionState,
        s.eightQuestionConversationProgress
      );
      const flow = advanceWechatFlowState(
        s.wechatFlowStage,
        s.wechatConsultationEntryState,
        eightQuestionState,
        s.caseWorkspace.formalSummaryState
      );
      return {
        ...s,
        eightQuestionState,
        caseData: confirmed.caseData,
        caseFieldSources: confirmed.caseFieldSources,
        wechatFlowStage: flow.wechatFlowStage,
        caseWorkspace: {
          ...s.caseWorkspace,
          formalSummaryState: flow.formalSummaryState,
        },
      };
    });
  }, []);

  const editAiEightQuestionCandidate = useCallback((field: keyof CaseData, value: string) => {
    setState((s) => {
      const eightQuestionState = updateAiEightQuestionCandidate(s.eightQuestionState, field, value);
      return eightQuestionState === s.eightQuestionState ? s : { ...s, eightQuestionState };
    });
  }, []);

  const discardAiEightQuestionCandidate = useCallback((field: keyof CaseData) => {
    setState((s) => {
      const eightQuestionState = rejectAiEightQuestionCandidate(s.eightQuestionState, field);
      if (eightQuestionState === s.eightQuestionState) return s;
      const eightQuestionConversationProgress = { ...DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS };
      const flow = advanceWechatFlowState(
        s.wechatFlowStage,
        s.wechatConsultationEntryState,
        eightQuestionState,
        s.caseWorkspace.formalSummaryState
      );
      return {
        ...s,
        eightQuestionState,
        eightQuestionConversationProgress,
        wechatFlowStage: flow.wechatFlowStage,
        caseWorkspace: {
          ...s.caseWorkspace,
          formalSummaryState: flow.formalSummaryState,
        },
      };
    });
  }, []);

  const applyCaseExtraction = useCallback((caseData: CaseData, caseFieldSources: AppState['caseFieldSources']) => {
    setState((s) => ({ ...s, caseData, caseFieldSources }));
  }, []);

  const clearEntireCase = useCallback(() => {
    setState({
      ...DEFAULT_STATE,
      activeProfileId: null,
      caseData: { ...DEFAULT_STATE.caseData },
      caseState: {
        ...DEFAULT_STATE.caseState,
        collectedInformation: { ...DEFAULT_STATE.caseState.collectedInformation },
      },
      decisionState: { ...DEFAULT_STATE.decisionState },
      customerIntelligence: createCustomerIntelligence(),
      caseFieldSources: { ...DEFAULT_STATE.caseFieldSources },
      eightQuestionState: {
        ...DEFAULT_EIGHT_QUESTION_STATE,
        fields: { ...DEFAULT_EIGHT_QUESTION_STATE.fields },
        candidates: {},
        confirmations: {},
      },
      eightQuestionConversationProgress: { ...DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS },
      wechatConsultationEntryState: { ...DEFAULT_WECHAT_CONSULTATION_ENTRY_STATE },
      wechatFlowStage: DEFAULT_WECHAT_FLOW_STAGE,
      caseWorkspace: migrateCaseWorkspace(),
      wechatInputs: { ...DEFAULT_STATE.wechatInputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs },
      tutorInputs: { ...DEFAULT_STATE.tutorInputs },
      tutorOutputs: { ...DEFAULT_STATE.tutorOutputs },
      tacticalPlan: null,
      currentTutorStrategy: createCurrentTutorStrategy(),
      tutorDecision: null,
      tutorEventRecords: [],
      tutorEventHistory: [],
      tutorChat: migrateTutorChat(undefined),
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs },
    });
  }, []);

  const setPhoneInputs = useCallback((patch: Patch<PhoneInputs>) => {
    setState((s) => ({ ...s, phoneInputs: applyPatch(s.phoneInputs, patch) }));
  }, []);

  const setPhoneOutputs = useCallback((patch: Patch<PhoneOutputs>) => {
    setState((s) => ({ ...s, phoneOutputs: applyPatch(s.phoneOutputs, patch) }));
  }, []);

  const setPhoneInformationCollectionAnalysis = useCallback((phoneInformationCollectionAnalysis: PhoneInformationCollectionAnalysis) => {
    setState((s) => ({ ...s, phoneInformationCollectionAnalysis }));
  }, []);

  const setTutorInputs = useCallback((patch: Patch<TutorInputs>) => {
    setState((s) => ({ ...s, tutorInputs: applyPatch(s.tutorInputs, patch) }));
  }, []);

  const setTutorOutputs = useCallback((patch: Patch<TutorOutputs>) => {
    setState((s) => ({ ...s, tutorOutputs: applyPatch(s.tutorOutputs, patch) }));
  }, []);

  const setTacticalPlan = useCallback((tacticalPlan: TacticalPlan | null) => {
    setState((s) => ({ ...s, tacticalPlan }));
  }, []);

  const setCurrentTutorStrategy = useCallback((patch: Patch<CurrentTutorStrategy>) => {
    setState((s) => ({ ...s, currentTutorStrategy: applyPatch(s.currentTutorStrategy, patch) }));
  }, []);

  const setTutorDecision = useCallback((tutorDecision: TutorDecision | null) => {
    setState((s) => ({ ...s, tutorDecision }));
  }, []);

  const setTutorEventRecords = useCallback((next: TutorEventRecord[] | ((prev: TutorEventRecord[]) => TutorEventRecord[])) => {
    setState((s) => ({ ...s, tutorEventRecords: typeof next === 'function' ? next(s.tutorEventRecords) : next }));
  }, []);

  const setTutorEventHistory = useCallback((next: TutorEventHistory[] | ((prev: TutorEventHistory[]) => TutorEventHistory[])) => {
    setState((s) => ({ ...s, tutorEventHistory: typeof next === 'function' ? next(s.tutorEventHistory) : next }));
  }, []);

  const setTutorChat = useCallback((patch: Patch<TutorChat>) => {
    setState((s) => ({ ...s, tutorChat: applyPatch(s.tutorChat, patch) }));
  }, []);

  const setUpgradeInputs = useCallback((patch: Patch<UpgradeInputs>) => {
    setState((s) => ({ ...s, upgradeInputs: applyPatch(s.upgradeInputs, patch) }));
  }, []);

  const setUpgradeOutputs = useCallback((patch: Patch<UpgradeOutputs>) => {
    setState((s) => ({ ...s, upgradeOutputs: applyPatch(s.upgradeOutputs, patch) }));
  }, []);

  const loadEntireState = useCallback((next: AppState) => {
    const caseData = migrateCaseData(next.caseData, next.wechatInputs);
    const caseFieldSources = migrateFieldSources(next.caseFieldSources, caseData);
    const eightQuestionConversationProgress = migrateEightQuestionConversationProgress(next.eightQuestionConversationProgress);
    const eightQuestionState = alignEightQuestionConversationPosition(
      migrateEightQuestionState(next.eightQuestionState, caseData, caseFieldSources, next.caseFieldSources),
      eightQuestionConversationProgress
    );
    const caseWorkspace = migrateCaseWorkspace(next.caseWorkspace, next.wechatFlowStage);
    const wechatConsultationEntryState = migrateWechatConsultationEntryState(
      next.wechatConsultationEntryState,
      next.wechatFlowStage,
      caseWorkspace.chatAnalysis
    );
    setState({
      version: 2,
      activeProfileId: typeof next.activeProfileId === 'string' ? next.activeProfileId : null,
      caseData,
      caseState: migrateCaseState(next.caseState),
      decisionState: migrateDecisionState(next.decisionState),
      customerIntelligence: migrateCustomerIntelligence(next.customerIntelligence),
      caseFieldSources,
      eightQuestionState,
      eightQuestionConversationProgress,
      wechatConsultationEntryState,
      wechatFlowStage: migrateWechatFlowStage(
        next.wechatFlowStage,
        wechatConsultationEntryState,
        eightQuestionState,
        caseWorkspace.formalSummaryState
      ),
      caseWorkspace,
      wechatInputs: { ...DEFAULT_STATE.wechatInputs, ...next.wechatInputs },
      phoneInputs: { ...DEFAULT_STATE.phoneInputs, ...next.phoneInputs },
      phoneOutputs: { ...DEFAULT_STATE.phoneOutputs, ...next.phoneOutputs },
      phoneInformationCollectionAnalysis: migratePhoneInformationCollectionAnalysis(next.phoneInformationCollectionAnalysis),
      tutorInputs: { ...DEFAULT_STATE.tutorInputs, ...next.tutorInputs },
      tutorOutputs: { ...DEFAULT_STATE.tutorOutputs, ...next.tutorOutputs },
      tacticalPlan: next.tacticalPlan && typeof next.tacticalPlan === 'object' ? next.tacticalPlan : null,
      currentTutorStrategy: migrateCurrentTutorStrategy(next.currentTutorStrategy),
      tutorDecision: migrateTutorDecision(next.tutorDecision),
      tutorEventRecords: migrateTutorEventRecords(next.tutorEventRecords),
      tutorEventHistory: migrateTutorEventHistory(next.tutorEventHistory),
      tutorChat: migrateTutorChat(next.tutorChat),
      upgradeInputs: { ...DEFAULT_STATE.upgradeInputs, ...next.upgradeInputs },
      upgradeOutputs: { ...DEFAULT_STATE.upgradeOutputs, ...next.upgradeOutputs },
    });
  }, []);

  return {
    state,
    setWeChatInputs,
    setCaseData,
    setCaseState,
    setDecisionState,
    setCustomerIntelligence,
    setActiveProfileId,
    setCaseWorkspace,
    setEightQuestionState,
    applyWechatTurnDecisionAnalysis,
    confirmAiEightQuestionCandidate,
    editAiEightQuestionCandidate,
    discardAiEightQuestionCandidate,
    applyCaseExtraction,
    clearEntireCase,
    setPhoneInputs,
    setPhoneOutputs,
    setPhoneInformationCollectionAnalysis,
    setTutorInputs,
    setTutorOutputs,
    setTacticalPlan,
    setCurrentTutorStrategy,
    setTutorDecision,
    setTutorEventRecords,
    setTutorEventHistory,
    setTutorChat,
    setUpgradeInputs,
    setUpgradeOutputs,
    loadEntireState,
  };
}

export type AppContext = ReturnType<typeof useAppState>;
