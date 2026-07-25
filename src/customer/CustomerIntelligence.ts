import {
  ConsultationStageName,
  CustomerIntelligence,
  CustomerIntelligenceCurrentState,
  CustomerIntelligenceInsights,
  CustomerIntelligenceProfile,
  DEFAULT_CUSTOMER_INTELLIGENCE,
} from '../types';

const CONSULTATION_STAGES: ConsultationStageName[] = [
  '信息收集期',
  '探需期',
  '分析总结期',
  '建立信任期',
  '引导付费电话咨询期',
];

export interface CustomerIntelligencePatch {
  profile?: Partial<CustomerIntelligenceProfile>;
  currentState?: Partial<CustomerIntelligenceCurrentState>;
  insights?: Partial<CustomerIntelligenceInsights>;
  memories?: CustomerIntelligence['memories'];
  sourceRecords?: CustomerIntelligence['sourceRecords'];
}

export function createCustomerIntelligence(): CustomerIntelligence {
  return {
    profile: { ...DEFAULT_CUSTOMER_INTELLIGENCE.profile },
    currentState: { ...DEFAULT_CUSTOMER_INTELLIGENCE.currentState },
    insights: { ...DEFAULT_CUSTOMER_INTELLIGENCE.insights },
    memories: [],
    sourceRecords: [],
  };
}

export function mergeCustomerIntelligence(
  current: CustomerIntelligence,
  patch: CustomerIntelligencePatch
): CustomerIntelligence {
  return {
    profile: { ...current.profile, ...patch.profile },
    currentState: { ...current.currentState, ...patch.currentState },
    insights: { ...current.insights, ...patch.insights },
    memories: patch.memories ? [...patch.memories] : current.memories,
    sourceRecords: patch.sourceRecords ? [...patch.sourceRecords] : current.sourceRecords,
  };
}

export function migrateCustomerIntelligence(value: unknown): CustomerIntelligence {
  const fallback = createCustomerIntelligence();
  if (!value || typeof value !== 'object') return fallback;

  const source = value as Partial<CustomerIntelligence>;
  const profile: Partial<CustomerIntelligenceProfile> = source.profile && typeof source.profile === 'object' ? source.profile : {};
  const currentState: Partial<CustomerIntelligenceCurrentState> = source.currentState && typeof source.currentState === 'object' ? source.currentState : {};
  const insights: Partial<CustomerIntelligenceInsights> = source.insights && typeof source.insights === 'object' ? source.insights : {};
  const stage = currentState.consultationStage;

  return {
    profile: {
      basicSituation: typeof profile.basicSituation === 'string' ? profile.basicSituation : '',
      relationshipBackground: typeof profile.relationshipBackground === 'string' ? profile.relationshipBackground : '',
    },
    currentState: {
      emotion: typeof currentState.emotion === 'string' ? currentState.emotion : '',
      consultationStage: typeof stage === 'string' && CONSULTATION_STAGES.includes(stage as ConsultationStageName)
        ? stage as ConsultationStageName
        : '',
      trustLevel: typeof currentState.trustLevel === 'string' ? currentState.trustLevel : '',
      paymentIntent: typeof currentState.paymentIntent === 'string' ? currentState.paymentIntent : '',
      currentRisk: typeof currentState.currentRisk === 'string' ? currentState.currentRisk : '',
    },
    insights: {
      coreProblem: typeof insights.coreProblem === 'string' ? insights.coreProblem : '',
      relationshipConflict: typeof insights.relationshipConflict === 'string' ? insights.relationshipConflict : '',
      psychologicalNeed: typeof insights.psychologicalNeed === 'string' ? insights.psychologicalNeed : '',
      behaviorPattern: typeof insights.behaviorPattern === 'string' ? insights.behaviorPattern : '',
    },
    memories: Array.isArray(source.memories)
      ? source.memories.flatMap((memory) => {
          if (!memory || typeof memory !== 'object') return [];
          return [{
            id: typeof memory.id === 'string' ? memory.id : '',
            source: typeof memory.source === 'string' ? memory.source : '',
            timestamp: typeof memory.timestamp === 'number' ? memory.timestamp : 0,
            content: typeof memory.content === 'string' ? memory.content : '',
          }];
        })
      : [],
    sourceRecords: Array.isArray(source.sourceRecords)
      ? source.sourceRecords.flatMap((record) => {
          if (!record || typeof record !== 'object') return [];
          return [{
            sourceModule: typeof record.sourceModule === 'string' ? record.sourceModule : '',
            updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : 0,
          }];
        })
      : [],
  };
}
