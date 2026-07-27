import {
  CurrentTutorStrategy,
  DEFAULT_CURRENT_TUTOR_STRATEGY,
  TutorProxyDecisionRules,
  TutorStrategyAction,
  TutorStrategyEvidence,
  TutorStrategyHistoryRecord,
  TutorStrategySnapshot,
  TutorStrategySource,
  TutorStrategySourceRecord,
} from '../types';

export const TUTOR_STRATEGY_VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;

const STRATEGY_SOURCES: TutorStrategySource[] = [
  'tacticalPlan',
];

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function migrateAction(value: unknown): TutorStrategyAction | null {
  if (!value || typeof value !== 'object') return null;
  const action = value as Partial<TutorStrategyAction>;
  return {
    objective: typeof action.objective === 'string' ? action.objective : '',
    action: typeof action.action === 'string' ? action.action : '',
    timing: typeof action.timing === 'string' ? action.timing : '',
    status: typeof action.status === 'string' ? action.status : '',
  };
}

function migrateEvidence(value: unknown): TutorStrategyEvidence | null {
  if (!value || typeof value !== 'object') return null;
  const evidence = value as Partial<TutorStrategyEvidence>;
  return {
    sourceModule: typeof evidence.sourceModule === 'string' ? evidence.sourceModule : '',
    content: typeof evidence.content === 'string' ? evidence.content : '',
    timestamp: typeof evidence.timestamp === 'number' ? evidence.timestamp : 0,
  };
}

function migrateProxyRules(value: unknown): TutorProxyDecisionRules {
  const rules = value && typeof value === 'object' ? value as Partial<TutorProxyDecisionRules> : {};
  return {
    canContact: typeof rules.canContact === 'boolean' ? rules.canContact : null,
    pressureLevel: typeof rules.pressureLevel === 'string' ? rules.pressureLevel : '',
    replyTone: typeof rules.replyTone === 'string' ? rules.replyTone : '',
    allowedActions: strings(rules.allowedActions),
    prohibitedExpressions: strings(rules.prohibitedExpressions),
  };
}

function migrateSnapshot(value: unknown): TutorStrategySnapshot {
  const source = value && typeof value === 'object' ? value as Partial<TutorStrategySnapshot> : {};
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  return {
    currentStage: text(source.currentStage),
    currentGoal: text(source.currentGoal),
    coreStrategy: text(source.coreStrategy),
    allowedBehaviors: strings(source.allowedBehaviors),
    stageAdvanceConditions: strings(source.stageAdvanceConditions),
    currentRisks: strings(source.currentRisks),
    forbiddenBehaviors: strings(source.forbiddenBehaviors),
    communicationPrinciples: strings(source.communicationPrinciples),
    currentActionPlan: Array.isArray(source.currentActionPlan)
      ? source.currentActionPlan.map(migrateAction).filter((item): item is TutorStrategyAction => item !== null)
      : [],
    proxyDecisionRules: migrateProxyRules(source.proxyDecisionRules),
    emergencyRules: strings(source.emergencyRules),
  };
}

function migrateSourceRecord(value: unknown): TutorStrategySourceRecord | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<TutorStrategySourceRecord>;
  if (!STRATEGY_SOURCES.includes(record.source as TutorStrategySource)) return null;
  return {
    source: record.source as TutorStrategySource,
    summary: typeof record.summary === 'string' ? record.summary : '',
    createdAt: typeof record.createdAt === 'number' ? record.createdAt : 0,
  };
}

function migrateHistoryRecord(value: unknown): TutorStrategyHistoryRecord | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<TutorStrategyHistoryRecord>;
  const version = Number(record.version);
  if (!Number.isFinite(version) || version < 1) return null;
  return {
    version: Math.floor(version),
    oldStrategy: migrateSnapshot(record.oldStrategy),
    newStrategy: migrateSnapshot(record.newStrategy),
    changeReason: typeof record.changeReason === 'string' ? record.changeReason : '',
    createdAt: typeof record.createdAt === 'number' ? record.createdAt : 0,
  };
}

export function toTutorStrategySnapshot(strategy: CurrentTutorStrategy): TutorStrategySnapshot {
  return migrateSnapshot(strategy);
}

export function createCurrentTutorStrategy(): CurrentTutorStrategy {
  return {
    ...DEFAULT_CURRENT_TUTOR_STRATEGY,
    allowedBehaviors: [],
    stageAdvanceConditions: [],
    currentRisks: [],
    forbiddenBehaviors: [],
    communicationPrinciples: [],
    currentActionPlan: [],
    proxyDecisionRules: migrateProxyRules(undefined),
    emergencyRules: [],
    evidence: [],
    sourceRecords: [],
    strategyHistory: [],
  };
}

export function migrateCurrentTutorStrategy(value: unknown): CurrentTutorStrategy {
  const fallback = createCurrentTutorStrategy();
  if (!value || typeof value !== 'object') return fallback;
  const source = value as Partial<CurrentTutorStrategy>;
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  const version = Number(source.version);
  const lastGeneratedAt = typeof source.lastGeneratedAt === 'number'
    ? source.lastGeneratedAt
    : typeof source.updatedAt === 'number' ? source.updatedAt : null;
  const strategyStatus = lastGeneratedAt !== null && Date.now() - lastGeneratedAt <= TUTOR_STRATEGY_VALIDITY_MS
    ? 'active'
    : 'expired';
  return {
    currentStage: text(source.currentStage),
    currentGoal: text(source.currentGoal),
    coreStrategy: text(source.coreStrategy),
    allowedBehaviors: strings(source.allowedBehaviors),
    stageAdvanceConditions: strings(source.stageAdvanceConditions),
    currentRisks: strings(source.currentRisks),
    forbiddenBehaviors: strings(source.forbiddenBehaviors),
    communicationPrinciples: strings(source.communicationPrinciples),
    currentActionPlan: Array.isArray(source.currentActionPlan)
      ? source.currentActionPlan.map(migrateAction).filter((item): item is TutorStrategyAction => item !== null)
      : [],
    proxyDecisionRules: migrateProxyRules(source.proxyDecisionRules),
    emergencyRules: strings(source.emergencyRules),
    latestAdjustmentReason: text(source.latestAdjustmentReason),
    evidence: Array.isArray(source.evidence)
      ? source.evidence.map(migrateEvidence).filter((item): item is TutorStrategyEvidence => item !== null)
      : [],
    sourceRecords: Array.isArray(source.sourceRecords)
      ? source.sourceRecords.map(migrateSourceRecord).filter((item): item is TutorStrategySourceRecord => item !== null)
      : [],
    strategyHistory: Array.isArray(source.strategyHistory)
      ? source.strategyHistory.map(migrateHistoryRecord).filter((item): item is TutorStrategyHistoryRecord => item !== null)
      : [],
    version: Number.isFinite(version) && version >= 0 ? Math.floor(version) : 0,
    lastGeneratedAt,
    strategyStatus,
    updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : null,
  };
}
