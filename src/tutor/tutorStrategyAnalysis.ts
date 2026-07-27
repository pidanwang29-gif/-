import { AppState, CurrentTutorStrategy, TacticalPlan } from '../types';
import { migrateCurrentTutorStrategy, toTutorStrategySnapshot } from './CurrentTutorStrategy';

export function mapTacticalPlanToCurrentTutorStrategy(
  state: AppState,
  plan: TacticalPlan,
): CurrentTutorStrategy {
  const now = plan.updatedAt;
  const next = migrateCurrentTutorStrategy({
    currentStage: plan.strategyReport.currentPhase,
    currentGoal: plan.strategyReport.stageGoal || plan.executionPlan.strategicGoal,
    coreStrategy: plan.strategyReport.selectedStrategy,
    allowedBehaviors: plan.strategyReport.allowedActions,
    stageAdvanceConditions: plan.executionPlan.exitConditions,
    currentRisks: plan.strategyReport.risks,
    forbiddenBehaviors: plan.strategyReport.forbiddenActions,
    communicationPrinciples: plan.communicationGuide.communicationPrinciples,
    currentActionPlan: plan.executionPlan.dayPlan.flatMap((day) => {
      const clientActions = day.clientActions.length ? day.clientActions : (day.action ? [day.action] : []);
      const tutorActions = day.tutorActions;
      return [
        ...clientActions.map((action) => ({
          objective: day.objective,
          action: `客户：${action}`,
          timing: day.day,
          status: '待条件触发',
        })),
        ...tutorActions.map((action) => ({
          objective: day.objective,
          action: `导师：${action}`,
          timing: day.day,
          status: '待条件触发',
        })),
      ];
    }),
    proxyDecisionRules: {
      canContact: plan.strategyReport.selectedStrategy === '严格断联' ? false : null,
      pressureLevel: plan.strategyReport.currentPhase.includes('降压') ? '低压' : '',
      replyTone: plan.communicationGuide.replyDirection.join('；'),
      allowedActions: plan.strategyReport.allowedActions,
      prohibitedExpressions: plan.communicationGuide.prohibitedReplies,
    },
    emergencyRules: state.currentTutorStrategy.emergencyRules,
    latestAdjustmentReason: plan.changeReason || plan.strategyReport.strategyReason,
    evidence: [
      ...plan.strategyReport.supportingEvidence.map((content) => ({ sourceModule: 'TacticalPlan.supportingEvidence', content, timestamp: now })),
      ...plan.strategyReport.contradictingEvidence.map((content) => ({ sourceModule: 'TacticalPlan.contradictingEvidence', content, timestamp: now })),
      ...plan.strategyReport.uncertainFactors.map((content) => ({ sourceModule: 'TacticalPlan.uncertainFactors', content, timestamp: now })),
    ],
    sourceRecords: [{ source: 'tacticalPlan', summary: plan.strategyReport.strategyReason, createdAt: now }],
    strategyHistory: state.currentTutorStrategy.strategyHistory,
    version: plan.strategyVersion,
    lastGeneratedAt: now,
    strategyStatus: 'active',
    updatedAt: now,
  });
  if (state.currentTutorStrategy.version > 0) {
    next.strategyHistory = [...state.currentTutorStrategy.strategyHistory, {
      version: plan.strategyVersion,
      oldStrategy: toTutorStrategySnapshot(state.currentTutorStrategy),
      newStrategy: toTutorStrategySnapshot(next),
      changeReason: plan.changeReason || plan.strategyReport.strategyReason,
      createdAt: now,
    }];
  }
  return next;
}
