import { DecisionStageName, DecisionState, DecisionStateProposal } from '../types';

const DECISION_STAGES: DecisionStageName[] = [
  '陌生',
  '开始倾诉',
  '认可分析',
  '认可导师',
  '相信导师能解决',
  '愿意电话咨询',
  '愿意成交',
];

export function updateDecisionState(
  current: DecisionState,
  proposal: DecisionStateProposal | undefined,
  latestMessageAt: number | null,
  transcriptHash: string
): DecisionState {
  if (!proposal) {
    return { ...current, lastAnalyzedMessageAt: latestMessageAt, lastAnalyzedTranscriptHash: transcriptHash, updatedAt: Date.now() };
  }

  const currentIndex = DECISION_STAGES.indexOf(current.stage);
  const proposedIndex = DECISION_STAGES.indexOf(proposal.stage);
  const hasHistory = current.updatedAt !== null;
  const hasChatChanges = transcriptHash !== current.lastAnalyzedTranscriptHash;
  if (hasHistory && !hasChatChanges) {
    return {
      ...current,
      lastAnalyzedMessageAt: latestMessageAt,
      lastAnalyzedTranscriptHash: transcriptHash,
      updatedAt: Date.now(),
    };
  }
  const jumpsForward = hasHistory && proposedIndex > currentIndex + 1;
  const rollsBackWithoutReason = hasHistory && proposedIndex < currentIndex && !proposal.majorChange;
  const changesStageWithoutProgress = hasHistory && proposedIndex !== currentIndex && (!hasChatChanges || !proposal.progressed);
  const rejectStageChange = jumpsForward || rollsBackWithoutReason || changesStageWithoutProgress;

  return {
    stage: rejectStageChange ? current.stage : proposal.stage,
    nextGoal: rejectStageChange ? current.nextGoal : (proposal.nextGoal || current.nextGoal),
    lastAnalyzedMessageAt: latestMessageAt,
    lastAnalyzedTranscriptHash: transcriptHash,
    updatedAt: Date.now(),
  };
}
