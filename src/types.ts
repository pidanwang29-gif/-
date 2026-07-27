export type TabId = 'wechat' | 'profile' | 'phone' | 'tutor' | 'upgrade';

export type ContactStatus = 'normal' | 'wechat_blocked' | 'wechat_deleted' | 'phone_blocked';
export type AttachmentStyle = '' | 'anxious' | 'secure' | 'avoidant' | 'fearful';

export type PhysicalLeverage = 'none' | 'pet' | 'valuables' | 'debt' | 'lease' | 'workplace';
export type SocialBonds = 'none' | 'parents_good' | 'mutual_friend';
export type CaseFieldSource = 'empty' | 'manual' | 'chat-ai' | 'essay-ai';

export interface CaseData {
  age: string;
  duration: string;
  breakupReason: string;
  fightTrigger: string;
  whoBrokeUp: string;
  breakupDays: string;
  actions: string;
  contactStatus: ContactStatus;
}

export type CaseFieldSources = Record<keyof CaseData, CaseFieldSource>;

export type EightQuestionFieldStatus = 'empty' | 'candidate' | 'confirmed';

export interface EightQuestionCandidate {
  field: keyof CaseData;
  value: string;
  source: 'AI';
  clarity: 'clear' | 'ambiguous';
  extractionSource: 'current_messages' | 'history_backfill';
  evidenceMessageIds: string[];
  createdAt: number;
}

export interface EightQuestionConfirmation {
  field: keyof CaseData;
  value: string;
  source: 'AI' | 'manual';
  confirmedBy: 'manual';
  candidateCreatedAt: number | null;
  confirmedAt: number;
}

export interface EightQuestionState {
  fields: Record<keyof CaseData, EightQuestionFieldStatus>;
  currentQuestionField: keyof CaseData | null;
  candidates: Partial<Record<keyof CaseData, EightQuestionCandidate>>;
  confirmations: Partial<Record<keyof CaseData, EightQuestionConfirmation>>;
}

export interface EightQuestionConversationProgressState {
  answeredPendingField: keyof CaseData | null;
  suggestedNextQuestionField: keyof CaseData | null;
  updatedAt: number | null;
}

export type WechatFlowStage =
  | 'CONSULTATION_ENTRY'
  | 'QUESTION_COLLECTION'
  | 'ANALYSIS_SUMMARY'
  | 'PHONE_GUIDE';

export type WechatConsultationDemandStatus = 'pending' | 'confirmed';

export interface WechatConsultationEntryState {
  consultationDemandStatus: WechatConsultationDemandStatus;
  aiAcknowledgementCompleted: boolean;
  confirmedAt: number | null;
}

export interface ChatMessage {
  id: string;
  side: 'self' | 'other';
  text: string;
  sentAt: number;
  updatedAt?: number;
}

export type ConsultationStageName = '信息收集期' | '探需期' | '分析总结期' | '建立信任期' | '引导付费电话咨询期';

export interface ConsultationStageAnalysis {
  stage: ConsultationStageName;
  basis: string;
  coreGoal: string;
  nextAction: string;
  nextQuestionOrStatement: string;
  avoid: string;
}

export interface CaseStateProposal {
  stage: ConsultationStageName;
  stageCompletion: number;
  coreGoal: string;
  primaryRisk: string;
  coreProblem: string;
  primaryConflict: string;
  customerEmotion: string;
  customerNeed: string;
  mentorTrust: string;
  analysisAcceptance: string;
  paymentIntent: string;
  canAdvance: boolean;
  progressed: boolean;
  majorChange: boolean;
}

export interface CaseState {
  stage: ConsultationStageName;
  stageCompletion: number;
  coreGoal: string;
  primaryRisk: string;
  collectedInformation: Record<keyof CaseData, boolean>;
  coreProblem: string;
  primaryConflict: string;
  customerEmotion: string;
  customerNeed: string;
  mentorTrust: string;
  analysisAcceptance: string;
  paymentIntent: string;
  canAdvance: boolean;
  lastAnalyzedMessageAt: number | null;
  lastAnalyzedTranscriptHash: string;
  updatedAt: number | null;
}

export type DecisionStageName = '陌生' | '开始倾诉' | '认可分析' | '认可导师' | '相信导师能解决' | '愿意电话咨询' | '愿意成交';

export interface DecisionStateProposal {
  stage: DecisionStageName;
  nextGoal: string;
  progressed: boolean;
  majorChange: boolean;
}

export interface DecisionState {
  stage: DecisionStageName;
  nextGoal: string;
  lastAnalyzedMessageAt: number | null;
  lastAnalyzedTranscriptHash: string;
  updatedAt: number | null;
}

export interface CustomerIntelligenceProfile {
  basicSituation: string;
  relationshipBackground: string;
}

export interface CustomerIntelligenceCurrentState {
  emotion: string;
  consultationStage: ConsultationStageName | '';
  trustLevel: string;
  paymentIntent: string;
  currentRisk: string;
}

export interface CustomerIntelligenceInsights {
  coreProblem: string;
  relationshipConflict: string;
  psychologicalNeed: string;
  behaviorPattern: string;
}

export interface CustomerIntelligenceMemory {
  id: string;
  source: string;
  timestamp: number;
  content: string;
}

export interface CustomerIntelligenceSourceRecord {
  sourceModule: string;
  updatedAt: number;
}

export interface CustomerIntelligence {
  profile: CustomerIntelligenceProfile;
  currentState: CustomerIntelligenceCurrentState;
  insights: CustomerIntelligenceInsights;
  memories: CustomerIntelligenceMemory[];
  sourceRecords: CustomerIntelligenceSourceRecord[];
}

export interface AnalysisResult {
  identified: string[];
  missing: string[];
  nextQuestions: string[];
  consultationStage?: ConsultationStageAnalysis;
  caseState?: CaseState;
  customerSummary?: string;
  suggestedReply?: string;
}

export type WeChatReplyProcessingStage =
  | '情绪承接阶段'
  | '信息收集阶段'
  | '事实验证阶段'
  | '建立专业认知阶段'
  | '建立信任阶段'
  | '电话咨询引导阶段';

export type WeChatReplyContinuityJudgment = 'new_issue' | 'continuation' | 'goal_completed' | 'new_fact';

export interface WeChatReplyExecutionProposal {
  previousPurposeCompleted: boolean;
  hasNewInformation: boolean;
  continuityJudgment: WeChatReplyContinuityJudgment;
  processingStage: WeChatReplyProcessingStage;
  replyPurpose: string;
  expectedCustomerReaction: string;
  completedSteps: string[];
  transitionReason: string;
}

export interface WeChatConversationExecutionState {
  lastCustomerMessage: string;
  lastSuggestedReply: string;
  lastSentReply: string;
  replyPurpose: string;
  expectedCustomerReaction: string;
  processingStage: WeChatReplyProcessingStage;
  completedSteps: string[];
  continuityJudgment: WeChatReplyContinuityJudgment;
  updatedAt: number | null;
}

export type TurnCustomerNeedKind =
  | 'flow_answer'
  | 'customer_question'
  | 'trust_concern'
  | 'emotional_need'
  | 'solution_request'
  | 'refusal'
  | 'critical_update'
  | 'other';

export type TurnCustomerNeedStatus = 'new' | 'ongoing' | 'resolved';

export type TurnAction =
  | 'CONTINUE_FLOW'
  | 'CLARIFY'
  | 'ANSWER_ONLY'
  | 'ANSWER_AND_CONTINUE'
  | 'GIVE_LIMITED_GUIDANCE'
  | 'DEFER_FIELD'
  | 'SUMMARIZE'
  | 'INVITE_PHONE'
  | 'RESPECT_PHONE_REFUSAL';

export interface TurnDecisionFieldUpdate {
  field: keyof CaseData;
  value: string;
  evidence: string;
  clarity: 'clear' | 'ambiguous';
  source: 'current_messages' | 'history_backfill';
  evidenceMessageIds: string[];
}

export interface TurnDecision {
  customerNeed: {
    kind: TurnCustomerNeedKind;
    topic: string | null;
    status: TurnCustomerNeedStatus;
    evidence: string;
  };
  fieldUpdates: TurnDecisionFieldUpdate[];
  action: TurnAction;
  targetField: keyof CaseData | null;
  replyGoal: string;
  internalAdvice: string;
  customerSummary: string;
  suggestedReply: string;
  decisionBasis: string;
}

export interface WechatFormalSummaryState {
  status: 'not_started' | 'pending' | 'generated';
  content: string;
  generatedAt: number | null;
  sourceChatFingerprint: string | null;
}

export interface WechatAiValidationWarning {
  code: string;
  field?: keyof CaseData;
  message: string;
  rejectedValue?: string;
}

export interface WechatAiRejectedFieldUpdate {
  field?: string;
  value?: string;
  evidence?: string;
  clarity?: string;
  source?: string;
  evidenceMessageIds?: string[];
  reason: string;
}

export interface WechatAiValidationResult {
  accepted: boolean;
  warnings: WechatAiValidationWarning[];
  rejectedFieldUpdates: WechatAiRejectedFieldUpdate[];
  rawModelOutput?: string;
  parseError?: string;
  errorCode?: string;
  wechatFlowStage?: WechatFlowStage;
  model?: string;
  analysisCustomerMessages?: string[];
}

export interface CaseWorkspace {
  activeTab: TabId;
  chatMessages: ChatMessage[];
  chatDraft: string;
  chatAnalysis: AnalysisResult | null;
  conversationExecutionState: WeChatConversationExecutionState;
  lastTurnDecision: TurnDecision | null;
  formalSummaryState: WechatFormalSummaryState;
  wechatAiValidationResult: WechatAiValidationResult | null;
}

export const CONTACT_STATUS_OPTIONS: { value: ContactStatus; label: string }[] = [
  { value: 'normal', label: '微信正常' },
  { value: 'wechat_blocked', label: '微信被拉黑' },
  { value: 'wechat_deleted', label: '微信被删除' },
  { value: 'phone_blocked', label: '电话拒接/全网拉黑' },
];

export const ATTACHMENT_OPTIONS: { value: AttachmentStyle; label: string }[] = [
  { value: '', label: '— 请选择 —' },
  { value: 'anxious', label: '黏人没安全感（焦虑型）' },
  { value: 'secure', label: '心态情绪稳定（安全型）' },
  { value: 'avoidant', label: '嘴硬喜欢逃避（回避型）' },
  { value: 'fearful', label: '又作又怕受伤（恐惧型）' },
];

export const ATTACHMENT_LABELS: Record<string, string> = {
  anxious: '黏人没安全感',
  secure: '心态情绪稳定',
  avoidant: '嘴硬喜欢逃避',
  fearful: '又作又怕受伤',
};

export const PHYSICAL_LEVERAGE_OPTIONS: { value: PhysicalLeverage; label: string }[] = [
  { value: 'none', label: '没抓手纯聊天' },
  { value: 'pet', label: '有共同宠物' },
  { value: 'valuables', label: '有贵重物品在对方家' },
  { value: 'debt', label: '有借钱账目纠葛' },
  { value: 'lease', label: '租房退租问题' },
  { value: 'workplace', label: '工作有业务交集' },
];

export const SOCIAL_BONDS_OPTIONS: { value: SocialBonds; label: string }[] = [
  { value: 'none', label: '无共同朋友圈' },
  { value: 'parents_good', label: '双方父母关系好' },
  { value: 'mutual_friend', label: '有共同朋友能当助攻' },
];

export interface WeChatInputs {
  age: string;
  duration: string;
  breakupReason: string;
  fightTrigger: string;
  whoBrokeUp: string;
  breakupDays: string;
  actions: string;
  contactStatus: ContactStatus;
  userAttachment: AttachmentStyle;
  exAttachment: AttachmentStyle;
}

export interface PhoneInputs {
  interactionMode: string;
  coreConflict: string;
  exPersonality: string;
  interestTies: string;
  liveDetails: string;
}

export interface PhoneOutputs {
  deepDiagnosis: string;
  salesRhythm: string;
  objectionA: string;
  objectionB: string;
  objectionC: string;
  objectionD: string;
  objectionE: string;
}

export interface PhoneInformationCollectionFactUpdate {
  field: keyof CaseData;
  value: string;
  evidence: string;
}

export interface PhoneInformationCollectionAnalysis {
  newInformationSummary: string;
  userPainPoints: string;
  coreProblem: string;
  relationshipAnalysis: string;
  psychologicalState: string;
  exRelationshipRisk: string;
  nextStageDirection: string;
  followUpStrategy: string;
  conversionAdvice: string;
  pricingDirection: string;
  objectionHandlingDirection: string;
  factUpdates: PhoneInformationCollectionFactUpdate[];
  generatedAt: number | null;
}

export interface TutorInputs {
  latestExActivity: string;
  historyLog: string;
  activePhase: string;
  scheduleLocked: boolean;
  lockedSchedule: string;
  physicalLeverage: PhysicalLeverage;
  leverageDetail: string;
  psychologicalAnchors: string;
  socialBonds: SocialBonds;
  clientAction: string;
  exLatestResponse: string;
}

export interface TutorOutputs {
  emergencyScript: string;
}

export type StrategyPhase =
  | '断联降压阶段'
  | '弱联系观察阶段'
  | '正常承接阶段'
  | '顺势推进阶段'
  | '复合验证阶段'
  | '见面推进阶段';

export interface TacticalPlan {
  strategyReport: {
    relationshipAssessment: string;
    currentSituation: string;
    currentPhase: StrategyPhase;
    currentRelationshipStage: string;
    stageReason: string;
    stageGoal: string;
    coreProblem: string;
    selectedStrategy: '严格断联' | '弱联系观察' | '正常承接' | '顺势推进' | '复合验证' | '见面推进';
    strategyReason: string;
    supportingEvidence: string[];
    contradictingEvidence: string[];
    uncertainFactors: string[];
    risks: string[];
    forbiddenActions: string[];
    allowedActions: string[];
    recoveryRoadmap: Array<{
      name: string;
      goal: string;
      entryConditions: string[];
      exitConditions: string[];
    }>;
  };
  executionPlan: {
    phaseWindow: string;
    strategicGoal: string;
    dayPlan: Array<{
      day: string;
      objective: string;
      action: string;
      restrictions: string[];
      expectedOutcome: string;
      clientActions: string[];
      tutorActions: string[];
      observationIndicators: string[];
    }>;
    entryConditions: string[];
    exitConditions: string[];
    progressIndicators: {
      positive: string[];
      negative: string[];
    };
  };
  communicationGuide: {
    communicationPrinciples: string[];
    replyDirection: string[];
    emotionalBoundary: string[];
    prohibitedReplies: string[];
    scenarioHandling: Array<{ scenario: string; guidance: string }>;
  };
  strategyVersion: number;
  previousStrategy: {
    strategyVersion: number;
    currentPhase: StrategyPhase;
    selectedStrategy: string;
    strategicGoal: string;
    updatedAt: number;
  } | null;
  changeReason: string;
  newEvidence: string[];
  updatedAt: number;
}

export interface StrategyReevaluationRequest {
  required: boolean;
  newFacts: string[];
  strategyConflicts: string[];
  riskChanges: string[];
  reason: string;
  sourceMessageId: string;
  createdAt: number;
}

export interface TutorStrategyAction {
  objective: string;
  action: string;
  timing: string;
  status: string;
}

export interface TutorProxyDecisionRules {
  canContact: boolean | null;
  pressureLevel: string;
  replyTone: string;
  allowedActions: string[];
  prohibitedExpressions: string[];
}

export interface TutorStrategyEvidence {
  sourceModule: string;
  content: string;
  timestamp: number;
}

export type TutorStrategySource =
  | 'tacticalPlan';

export interface TutorStrategySourceRecord {
  source: TutorStrategySource;
  summary: string;
  createdAt: number;
}

export interface TutorStrategySnapshot {
  currentStage: string;
  currentGoal: string;
  coreStrategy: string;
  allowedBehaviors: string[];
  stageAdvanceConditions: string[];
  currentRisks: string[];
  forbiddenBehaviors: string[];
  communicationPrinciples: string[];
  currentActionPlan: TutorStrategyAction[];
  proxyDecisionRules: TutorProxyDecisionRules;
  emergencyRules: string[];
}

export interface TutorStrategyHistoryRecord {
  version: number;
  oldStrategy: TutorStrategySnapshot;
  newStrategy: TutorStrategySnapshot;
  changeReason: string;
  createdAt: number;
}

export interface CurrentTutorStrategy {
  currentStage: string;
  currentGoal: string;
  coreStrategy: string;
  allowedBehaviors: string[];
  stageAdvanceConditions: string[];
  currentRisks: string[];
  forbiddenBehaviors: string[];
  communicationPrinciples: string[];
  currentActionPlan: TutorStrategyAction[];
  proxyDecisionRules: TutorProxyDecisionRules;
  emergencyRules: string[];
  latestAdjustmentReason: string;
  evidence: TutorStrategyEvidence[];
  sourceRecords: TutorStrategySourceRecord[];
  strategyHistory: TutorStrategyHistoryRecord[];
  version: number;
  lastGeneratedAt: number | null;
  strategyStatus: 'active' | 'expired';
  updatedAt: number | null;
}

export interface TutorDecision {
  eventType: string;
  eventLevel: 3;
  eventDescription: string;
  strategyImpact: string;
  currentJudgment: string;
  decisionReason: string;
  customerEmotionControl: string;
  executionPlan: string[];
  replyDirection: string;
  forbiddenActions: string[];
  linkedEventId: string;
  eventImpact: 'low' | 'medium' | 'high';
  resolutionPlan: {
    goal: string;
    steps: string[];
    verification: string;
    completionCriteria: string;
  };
  closureSuggested: boolean;
  closureReason: string;
  createdAt: number;
  source: 'tutorAI_decision';
  sourceMessageId: string;
}

export interface TutorEventRecord {
  id: string;
  eventType: string;
  eventLevel: 3;
  title: string;
  customerMessage: string;
  eventDescription: string;
  tutorJudgment: string;
  decision: string;
  executionPlan: string[];
  replyDirection: string;
  forbiddenActions: string[];
  resolutionGoal: string;
  status: 'pending' | 'processing' | 'resolved';
  followUpRequired: boolean;
  resolution: string;
  createdAt: number;
  updatedAt: number;
  source: 'tutorAI_event';
}

export interface TutorEventHistory {
  id: string;
  eventId: string;
  eventTime: number;
  eventType: string;
  title: string;
  tutorJudgment: string;
  executionResult: string;
  resolutionStatus: 'resolved';
  createdAt: number;
}

export interface TutorChatMessage {
  id: string;
  side: 'tutor' | 'client';
  text: string;
  sentAt: number;
}

export interface TutorChatTask {
  id: string;
  type: 'today' | 'stage' | 'history';
  goal: string;
  content: string;
  status: 'pending' | 'completed' | 'incomplete';
  customerFeedback: string;
  mentorNote: string;
  incompleteReason: string;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  source?: 'event_adjustment' | 'strategy_plan' | 'manual';
  linkedEventId?: string;
  strategyVersion?: number;
  planDay?: number;
}

export interface TutorChatAnalysisResult {
  problemJudgment: string;
  emotionAssessment: string;
  riskAlert: string;
  suggestedDirection: string;
}

export interface TutorChatStageInsights {
  executionAbility: string;
  cooperationLevel: string;
  emotionChange: string;
  newFindings: string;
}

export interface TutorTaskRecommendation {
  action: 'none' | 'add' | 'modify' | 'pause';
  needsNewTask: boolean;
  needsAdjustment: boolean;
  currentTaskProblem: string;
  reason: string;
  recommendedGoal: string;
  recommendedContent: string;
  priority: '' | 'high' | 'medium' | 'low';
  targetTaskId: string;
}

export interface TutorTodayAnalysis {
  customerStatus: string;
  emotionAssessment: string;
  executionAssessment: string;
  riskAlert: string;
  todayFocus: string;
  recommendedDirection: string;
}

export interface TutorTodayExecutionPlan {
  planDay: string;
  todayGoal: string;
  todayStrategy: string;
  requiredConditions: string[];
  executionSteps: string[];
  conversationDirection: string;
  forbiddenActions: string[];
  expectedOutcome: string;
}

export interface TutorNextConversationGuide {
  direction: string;
  purpose: string;
  expectedEffect: string;
}

export interface ConversationExecutionState {
  lastCustomerQuestion: string;
  lastSuggestedReply: string;
  lastSentReply: string;
  customerFeedback: string;
  replyPurpose: string;
  expectedCustomerReaction: string;
  executionStatus: 'waiting_customer' | 'customer_replied' | 'needs_adjustment';
  conversationGoal: string;
  processingStage: '情绪承接阶段' | '信息收集阶段' | '事实验证阶段' | '行动指导阶段' | '关系推进阶段';
  completedSteps: string[];
}

export interface TutorChatDailyReview {
  id: string;
  date: string;
  source: 'tutorAI_daily_review';
  createdAt: number;
  customerStatusChange: string;
  emotionChange: string;
  executionChange: string;
  newProblem: string;
  riskChange: string;
  customerProgress: string;
  tomorrowFocus: string;
}

export interface TutorChatMemorySummary {
  id: string;
  source: 'tutorAI_chat_summary';
  createdAt: number;
  throughMessageId: string;
  period: string;
  keyEvents: string;
  customerEmotion: string;
  mainProblems: string;
  executedActions: string;
  unresolvedProblems: string;
  importantRisks: string;
}

export interface TutorChat {
  messages: TutorChatMessage[];
  draft: string;
  source: 'tutorAI' | null;
  analysisResult: TutorChatAnalysisResult;
  aiSuggestion: string;
  aiReplyPurpose: string;
  aiReplyCautions: string;
  aiStrategyAlignment: string;
  realtimeAnalysisUpdatedAt: number | null;
  replySuggestionUpdatedAt: number | null;
  taskRecommendation: TutorTaskRecommendation;
  todayTasks: TutorChatTask[];
  taskFeedback: string;
  serviceStage: '' | '稳定期' | '重建期' | '重新连接期';
  currentGoal: string;
  currentRisk: string;
  todayFocus: string;
  stageInsights: TutorChatStageInsights;
  todayAnalysis: TutorTodayAnalysis;
  todayExecutionPlan: TutorTodayExecutionPlan;
  nextConversationGuide: TutorNextConversationGuide;
  conversationExecutionState: ConversationExecutionState;
  strategyReevaluationRequest: StrategyReevaluationRequest | null;
  todayAnalysisUpdatedAt: number | null;
  dailyReviews: TutorChatDailyReview[];
  chatSummaries: TutorChatMemorySummary[];
  updatedAt: number | null;
}

export interface UpgradeInputs {
  trigger: string;
  resistanceLog: string;
}

export interface UpgradeOutputs {
  valueScript: string;
  crisisScript: string;
}

export interface AppState {
  version: 2;
  activeProfileId: string | null;
  caseData: CaseData;
  caseState: CaseState;
  decisionState: DecisionState;
  customerIntelligence: CustomerIntelligence;
  caseFieldSources: CaseFieldSources;
  eightQuestionState: EightQuestionState;
  eightQuestionConversationProgress: EightQuestionConversationProgressState;
  wechatConsultationEntryState: WechatConsultationEntryState;
  wechatFlowStage: WechatFlowStage;
  caseWorkspace: CaseWorkspace;
  wechatInputs: WeChatInputs;
  phoneInputs: PhoneInputs;
  phoneOutputs: PhoneOutputs;
  phoneInformationCollectionAnalysis: PhoneInformationCollectionAnalysis;
  tutorInputs: TutorInputs;
  tutorOutputs: TutorOutputs;
  tacticalPlan: TacticalPlan | null;
  currentTutorStrategy: CurrentTutorStrategy;
  tutorDecision: TutorDecision | null;
  tutorEventRecords: TutorEventRecord[];
  tutorEventHistory: TutorEventHistory[];
  tutorChat: TutorChat;
  upgradeInputs: UpgradeInputs;
  upgradeOutputs: UpgradeOutputs;
}

export const DEFAULT_CASE_DATA: CaseData = {
  age: '',
  duration: '',
  breakupReason: '',
  fightTrigger: '',
  whoBrokeUp: '',
  breakupDays: '',
  actions: '',
  contactStatus: 'normal',
};

export const DEFAULT_CASE_FIELD_SOURCES: CaseFieldSources = {
  age: 'empty',
  duration: 'empty',
  breakupReason: 'empty',
  fightTrigger: 'empty',
  whoBrokeUp: 'empty',
  breakupDays: 'empty',
  actions: 'empty',
  contactStatus: 'empty',
};

export const DEFAULT_EIGHT_QUESTION_STATE: EightQuestionState = {
  fields: {
    age: 'empty',
    duration: 'empty',
    breakupReason: 'empty',
    fightTrigger: 'empty',
    whoBrokeUp: 'empty',
    breakupDays: 'empty',
    actions: 'empty',
    contactStatus: 'empty',
  },
  currentQuestionField: 'age',
  candidates: {},
  confirmations: {},
};

export const DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS: EightQuestionConversationProgressState = {
  answeredPendingField: null,
  suggestedNextQuestionField: null,
  updatedAt: null,
};

export const DEFAULT_WECHAT_FLOW_STAGE: WechatFlowStage = 'CONSULTATION_ENTRY';

export const DEFAULT_WECHAT_CONSULTATION_ENTRY_STATE: WechatConsultationEntryState = {
  consultationDemandStatus: 'pending',
  aiAcknowledgementCompleted: false,
  confirmedAt: null,
};

export const DEFAULT_CASE_STATE: CaseState = {
  stage: '信息收集期',
  stageCompletion: 0,
  coreGoal: '收集影响当前关系判断的关键信息',
  primaryRisk: '',
  collectedInformation: {
    age: false,
    duration: false,
    breakupReason: false,
    fightTrigger: false,
    whoBrokeUp: false,
    breakupDays: false,
    actions: false,
    contactStatus: false,
  },
  coreProblem: '',
  primaryConflict: '',
  customerEmotion: '',
  customerNeed: '',
  mentorTrust: '',
  analysisAcceptance: '',
  paymentIntent: '',
  canAdvance: false,
  lastAnalyzedMessageAt: null,
  lastAnalyzedTranscriptHash: '',
  updatedAt: null,
};

export const DEFAULT_DECISION_STATE: DecisionState = {
  stage: '陌生',
  nextGoal: '引导客户开始表达真实情况与当前困扰',
  lastAnalyzedMessageAt: null,
  lastAnalyzedTranscriptHash: '',
  updatedAt: null,
};

export const DEFAULT_CUSTOMER_INTELLIGENCE: CustomerIntelligence = {
  profile: {
    basicSituation: '',
    relationshipBackground: '',
  },
  currentState: {
    emotion: '',
    consultationStage: '',
    trustLevel: '',
    paymentIntent: '',
    currentRisk: '',
  },
  insights: {
    coreProblem: '',
    relationshipConflict: '',
    psychologicalNeed: '',
    behaviorPattern: '',
  },
  memories: [],
  sourceRecords: [],
};

export const DEFAULT_CASE_WORKSPACE: CaseWorkspace = {
  activeTab: 'wechat',
  chatMessages: [],
  chatDraft: '',
  chatAnalysis: null,
  conversationExecutionState: {
    lastCustomerMessage: '',
    lastSuggestedReply: '',
    lastSentReply: '',
    replyPurpose: '',
    expectedCustomerReaction: '',
    processingStage: '信息收集阶段',
    completedSteps: [],
    continuityJudgment: 'new_issue',
    updatedAt: null,
  },
  lastTurnDecision: null,
  formalSummaryState: {
    status: 'not_started',
    content: '',
    generatedAt: null,
    sourceChatFingerprint: null,
  },
  wechatAiValidationResult: null,
};

export const DEFAULT_WECHAT_INPUTS: WeChatInputs = {
  age: '',
  duration: '',
  breakupReason: '',
  fightTrigger: '',
  whoBrokeUp: '',
  breakupDays: '',
  actions: '',
  contactStatus: 'normal',
  userAttachment: '',
  exAttachment: '',
};

export const DEFAULT_PHONE_INPUTS: PhoneInputs = {
  interactionMode: '',
  coreConflict: '',
  exPersonality: '',
  interestTies: '',
  liveDetails: '',
};

export const DEFAULT_PHONE_OUTPUTS: PhoneOutputs = {
  deepDiagnosis: '',
  salesRhythm: '',
  objectionA: '',
  objectionB: '',
  objectionC: '',
  objectionD: '',
  objectionE: '',
};

export const DEFAULT_PHONE_INFORMATION_COLLECTION_ANALYSIS: PhoneInformationCollectionAnalysis = {
  newInformationSummary: '',
  userPainPoints: '',
  coreProblem: '',
  relationshipAnalysis: '',
  psychologicalState: '',
  exRelationshipRisk: '',
  nextStageDirection: '',
  followUpStrategy: '',
  conversionAdvice: '',
  pricingDirection: '',
  objectionHandlingDirection: '',
  factUpdates: [],
  generatedAt: null,
};

export const DEFAULT_TUTOR_INPUTS: TutorInputs = {
  latestExActivity: '',
  historyLog: '',
  activePhase: 'day1',
  scheduleLocked: false,
  lockedSchedule: '',
  physicalLeverage: 'none',
  leverageDetail: '',
  psychologicalAnchors: '',
  socialBonds: 'none',
  clientAction: '',
  exLatestResponse: '',
};

export const DEFAULT_TUTOR_OUTPUTS: TutorOutputs = {
  emergencyScript: '',
};

export const DEFAULT_CURRENT_TUTOR_STRATEGY: CurrentTutorStrategy = {
  currentStage: '',
  currentGoal: '',
  coreStrategy: '',
  allowedBehaviors: [],
  stageAdvanceConditions: [],
  currentRisks: [],
  forbiddenBehaviors: [],
  communicationPrinciples: [],
  currentActionPlan: [],
  proxyDecisionRules: {
    canContact: null,
    pressureLevel: '',
    replyTone: '',
    allowedActions: [],
    prohibitedExpressions: [],
  },
  emergencyRules: [],
  latestAdjustmentReason: '',
  evidence: [],
  sourceRecords: [],
  strategyHistory: [],
  version: 0,
  lastGeneratedAt: null,
  strategyStatus: 'expired',
  updatedAt: null,
};

export const DEFAULT_TUTOR_CHAT: TutorChat = {
  messages: [],
  draft: '',
  source: null,
  analysisResult: {
    problemJudgment: '',
    emotionAssessment: '',
    riskAlert: '',
    suggestedDirection: '',
  },
  aiSuggestion: '',
  aiReplyPurpose: '',
  aiReplyCautions: '',
  aiStrategyAlignment: '',
  realtimeAnalysisUpdatedAt: null,
  replySuggestionUpdatedAt: null,
  taskRecommendation: {
    action: 'none',
    needsNewTask: false,
    needsAdjustment: false,
    currentTaskProblem: '',
    reason: '',
    recommendedGoal: '',
    recommendedContent: '',
    priority: '',
    targetTaskId: '',
  },
  todayTasks: [],
  taskFeedback: '',
  serviceStage: '',
  currentGoal: '',
  currentRisk: '',
  todayFocus: '',
  stageInsights: {
    executionAbility: '',
    cooperationLevel: '',
    emotionChange: '',
    newFindings: '',
  },
  todayAnalysis: {
    customerStatus: '',
    emotionAssessment: '',
    executionAssessment: '',
    riskAlert: '',
    todayFocus: '',
    recommendedDirection: '',
  },
  todayExecutionPlan: {
    planDay: '',
    todayGoal: '',
    todayStrategy: '',
    requiredConditions: [],
    executionSteps: [],
    conversationDirection: '',
    forbiddenActions: [],
    expectedOutcome: '',
  },
  nextConversationGuide: {
    direction: '',
    purpose: '',
    expectedEffect: '',
  },
  conversationExecutionState: {
    lastCustomerQuestion: '',
    lastSuggestedReply: '',
    lastSentReply: '',
    customerFeedback: '',
    replyPurpose: '',
    expectedCustomerReaction: '',
    executionStatus: 'needs_adjustment',
    conversationGoal: '',
    processingStage: '情绪承接阶段',
    completedSteps: [],
  },
  strategyReevaluationRequest: null,
  todayAnalysisUpdatedAt: null,
  dailyReviews: [],
  chatSummaries: [],
  updatedAt: null,
};

export const DEFAULT_UPGRADE_INPUTS: UpgradeInputs = {
  trigger: '',
  resistanceLog: '',
};

export const DEFAULT_UPGRADE_OUTPUTS: UpgradeOutputs = {
  valueScript: '',
  crisisScript: '',
};

export const DEFAULT_STATE: AppState = {
  version: 2,
  activeProfileId: null,
  caseData: DEFAULT_CASE_DATA,
  caseState: DEFAULT_CASE_STATE,
  decisionState: DEFAULT_DECISION_STATE,
  customerIntelligence: DEFAULT_CUSTOMER_INTELLIGENCE,
  caseFieldSources: DEFAULT_CASE_FIELD_SOURCES,
  eightQuestionState: DEFAULT_EIGHT_QUESTION_STATE,
  eightQuestionConversationProgress: DEFAULT_EIGHT_QUESTION_CONVERSATION_PROGRESS,
  wechatConsultationEntryState: DEFAULT_WECHAT_CONSULTATION_ENTRY_STATE,
  wechatFlowStage: DEFAULT_WECHAT_FLOW_STAGE,
  caseWorkspace: DEFAULT_CASE_WORKSPACE,
  wechatInputs: DEFAULT_WECHAT_INPUTS,
  phoneInputs: DEFAULT_PHONE_INPUTS,
  phoneOutputs: DEFAULT_PHONE_OUTPUTS,
  phoneInformationCollectionAnalysis: DEFAULT_PHONE_INFORMATION_COLLECTION_ANALYSIS,
  tutorInputs: DEFAULT_TUTOR_INPUTS,
  tutorOutputs: DEFAULT_TUTOR_OUTPUTS,
  tacticalPlan: null,
  currentTutorStrategy: DEFAULT_CURRENT_TUTOR_STRATEGY,
  tutorDecision: null,
  tutorEventRecords: [],
  tutorEventHistory: [],
  tutorChat: DEFAULT_TUTOR_CHAT,
  upgradeInputs: DEFAULT_UPGRADE_INPUTS,
  upgradeOutputs: DEFAULT_UPGRADE_OUTPUTS,
};

export const PHONE_OBJECTIONS: Record<string, string> = {
  A: '嫌套餐太贵/考虑考虑',
  B: '怕没效果/觉得是骗子',
  C: '情绪崩溃大哭/无法沟通',
  D: '追问前任新欢紧急要答案',
  E: '态度傲慢质疑专业度',
};

export const TUTOR_PHASES: Record<string, string> = {
  day1: 'Day 1: 入群控心与权威确立',
  day2_10: 'Day 2-10: 人设重塑与沙盘布局',
  day11_30: 'Day 11-30: 试探复联与情绪推拉',
};

export const UPGRADE_TRIGGERS: Record<string, string> = {
  A: '14天服务到期危机',
  B: '出现新欢加码公关',
  C: '约线下见面落地陪跑',
};
