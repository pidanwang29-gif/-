export type TabId = 'wechat' | 'phone' | 'tutor' | 'upgrade';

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

export interface ChatMessage {
  id: string;
  side: 'self' | 'other';
  text: string;
  sentAt: number;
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

export interface AnalysisResult {
  identified: string[];
  missing: string[];
  nextQuestions: string[];
  consultationStage?: ConsultationStageAnalysis;
  caseState?: CaseState;
  customerSummary?: string;
  suggestedReply?: string;
}

export interface CaseWorkspace {
  activeTab: TabId;
  chatMessages: ChatMessage[];
  chatDraft: string;
  essay: string;
  chatAnalysis: AnalysisResult | null;
  essayAnalysis: AnalysisResult | null;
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
  details: string;
  fileName: string | null;
  fileDataUrl: string | null;
}

export interface WeChatOutputs {
  personalityAnalysis: string;
  diagnosis: string;
  hookScript: string;
  defenseScript: string;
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
  coreFramework: string;
  deepAnalysis: string;
  groupScript: string;
  sevenDayPlan: string;
  proxyReplies: string;
  emergencyScript: string;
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
  caseFieldSources: CaseFieldSources;
  caseWorkspace: CaseWorkspace;
  wechatInputs: WeChatInputs;
  wechatOutputs: WeChatOutputs;
  phoneInputs: PhoneInputs;
  phoneOutputs: PhoneOutputs;
  tutorInputs: TutorInputs;
  tutorOutputs: TutorOutputs;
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

export const DEFAULT_CASE_WORKSPACE: CaseWorkspace = {
  activeTab: 'wechat',
  chatMessages: [],
  chatDraft: '',
  essay: '',
  chatAnalysis: null,
  essayAnalysis: null,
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
  details: '',
  fileName: null,
  fileDataUrl: null,
};

export const DEFAULT_WECHAT_OUTPUTS: WeChatOutputs = {
  personalityAnalysis: '',
  diagnosis: '',
  hookScript: '',
  defenseScript: '',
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
  coreFramework: '',
  deepAnalysis: '',
  groupScript: '',
  sevenDayPlan: '',
  proxyReplies: '',
  emergencyScript: '',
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
  caseFieldSources: DEFAULT_CASE_FIELD_SOURCES,
  caseWorkspace: DEFAULT_CASE_WORKSPACE,
  wechatInputs: DEFAULT_WECHAT_INPUTS,
  wechatOutputs: DEFAULT_WECHAT_OUTPUTS,
  phoneInputs: DEFAULT_PHONE_INPUTS,
  phoneOutputs: DEFAULT_PHONE_OUTPUTS,
  tutorInputs: DEFAULT_TUTOR_INPUTS,
  tutorOutputs: DEFAULT_TUTOR_OUTPUTS,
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
