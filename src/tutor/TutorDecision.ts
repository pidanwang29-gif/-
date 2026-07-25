import { TutorDecision, TutorEventHistory, TutorEventRecord } from '../types';

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function migrateTutorDecision(value: unknown): TutorDecision | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Partial<TutorDecision>;
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  if (source.eventLevel !== 3 || source.source !== 'tutorAI_decision') return null;
  return {
    eventType: text(source.eventType),
    eventLevel: 3,
    eventDescription: text(source.eventDescription),
    strategyImpact: text(source.strategyImpact),
    currentJudgment: text(source.currentJudgment),
    decisionReason: text(source.decisionReason),
    customerEmotionControl: text(source.customerEmotionControl),
    executionPlan: strings(source.executionPlan),
    replyDirection: text(source.replyDirection),
    forbiddenActions: strings(source.forbiddenActions),
    linkedEventId: text(source.linkedEventId),
    eventImpact: source.eventImpact === 'low' || source.eventImpact === 'medium' || source.eventImpact === 'high'
      ? source.eventImpact
      : 'high',
    resolutionPlan: {
      goal: text(source.resolutionPlan?.goal),
      steps: strings(source.resolutionPlan?.steps),
      verification: text(source.resolutionPlan?.verification),
      completionCriteria: text(source.resolutionPlan?.completionCriteria),
    },
    closureSuggested: source.closureSuggested === true,
    closureReason: text(source.closureReason),
    createdAt: typeof source.createdAt === 'number' ? source.createdAt : 0,
    source: 'tutorAI_decision',
    sourceMessageId: text(source.sourceMessageId),
  };
}

export function migrateTutorEventRecords(value: unknown): TutorEventRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): TutorEventRecord[] => {
    if (!item || typeof item !== 'object') return [];
    const source = item as Partial<TutorEventRecord>;
    const text = (value: unknown) => typeof value === 'string' ? value : '';
    if (!text(source.id)) return [];
    const status = source.status === 'pending' || source.status === 'processing' || source.status === 'resolved'
      ? source.status
      : 'processing';
    return [{
      id: text(source.id),
      eventType: text(source.eventType),
      eventLevel: 3,
      title: text(source.title),
      customerMessage: text(source.customerMessage),
      eventDescription: text(source.eventDescription),
      tutorJudgment: text(source.tutorJudgment),
      decision: text(source.decision),
      executionPlan: strings(source.executionPlan),
      replyDirection: text(source.replyDirection),
      forbiddenActions: strings(source.forbiddenActions),
      resolutionGoal: text(source.resolutionGoal),
      status,
      followUpRequired: source.followUpRequired !== false,
      resolution: text(source.resolution),
      createdAt: typeof source.createdAt === 'number' ? source.createdAt : 0,
      updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : 0,
      source: 'tutorAI_event',
    }];
  });
}

export function migrateTutorEventHistory(value: unknown): TutorEventHistory[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): TutorEventHistory[] => {
    if (!item || typeof item !== 'object') return [];
    const source = item as Partial<TutorEventHistory>;
    const text = (value: unknown) => typeof value === 'string' ? value : '';
    if (!text(source.id) || !text(source.eventId)) return [];
    return [{
      id: text(source.id),
      eventId: text(source.eventId),
      eventTime: typeof source.eventTime === 'number' ? source.eventTime : 0,
      eventType: text(source.eventType),
      title: text(source.title),
      tutorJudgment: text(source.tutorJudgment),
      executionResult: text(source.executionResult),
      resolutionStatus: 'resolved',
      createdAt: typeof source.createdAt === 'number' ? source.createdAt : 0,
    }];
  });
}
