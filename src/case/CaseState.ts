import {
  CaseData,
  CaseFieldSources,
  CaseState,
  CaseStateProposal,
  ChatMessage,
  ConsultationStageName,
} from '../types';

const STAGES: ConsultationStageName[] = [
  '信息收集期',
  '探需期',
  '分析总结期',
  '建立信任期',
  '引导付费电话咨询期',
];

export function updateCaseState(
  current: CaseState,
  proposal: CaseStateProposal | undefined,
  caseData: CaseData,
  sources: CaseFieldSources,
  latestMessageAt: number | null,
  transcriptHash: string
): CaseState {
  const collectedInformation = Object.fromEntries(
    (Object.keys(caseData) as (keyof CaseData)[]).map((key) => [
      key,
      sources[key] !== 'empty' && String(caseData[key] ?? '').trim().length > 0,
    ])
  ) as CaseState['collectedInformation'];

  if (!proposal) {
    return { ...current, collectedInformation, lastAnalyzedMessageAt: latestMessageAt, lastAnalyzedTranscriptHash: transcriptHash, updatedAt: Date.now() };
  }

  const currentIndex = STAGES.indexOf(current.stage);
  const proposedIndex = STAGES.indexOf(proposal.stage);
  const hasHistory = current.updatedAt !== null;
  const hasChatChanges = transcriptHash !== current.lastAnalyzedTranscriptHash;
  if (hasHistory && !hasChatChanges) {
    return {
      ...current,
      collectedInformation,
      lastAnalyzedMessageAt: latestMessageAt,
      lastAnalyzedTranscriptHash: transcriptHash,
      updatedAt: Date.now(),
    };
  }
  const jumpsForward = hasHistory && proposedIndex > currentIndex + 1;
  const rollsBackWithoutReason = hasHistory && proposedIndex < currentIndex && !proposal.majorChange;
  const changesStageWithoutProgress = hasHistory && proposedIndex !== currentIndex && (!hasChatChanges || !proposal.progressed);
  const rejectStageChange = jumpsForward || rollsBackWithoutReason || changesStageWithoutProgress;

  if (rejectStageChange) {
    return {
      ...current,
      primaryRisk: proposal.primaryRisk || current.primaryRisk,
      coreProblem: proposal.coreProblem || current.coreProblem,
      primaryConflict: proposal.primaryConflict || current.primaryConflict,
      customerEmotion: proposal.customerEmotion || current.customerEmotion,
      customerNeed: proposal.customerNeed || current.customerNeed,
      mentorTrust: proposal.mentorTrust || current.mentorTrust,
      analysisAcceptance: proposal.analysisAcceptance || current.analysisAcceptance,
      paymentIntent: proposal.paymentIntent || current.paymentIntent,
      collectedInformation,
      lastAnalyzedMessageAt: latestMessageAt,
      lastAnalyzedTranscriptHash: transcriptHash,
      updatedAt: Date.now(),
    };
  }

  const stageProgressed = !hasHistory || proposal.progressed;
  return {
    stage: proposal.stage,
    stageCompletion: stageProgressed ? proposal.stageCompletion : current.stageCompletion,
    coreGoal: stageProgressed ? (proposal.coreGoal || current.coreGoal) : current.coreGoal,
    primaryRisk: proposal.primaryRisk || current.primaryRisk,
    collectedInformation,
    coreProblem: proposal.coreProblem || current.coreProblem,
    primaryConflict: proposal.primaryConflict || current.primaryConflict,
    customerEmotion: proposal.customerEmotion || current.customerEmotion,
    customerNeed: proposal.customerNeed || current.customerNeed,
    mentorTrust: proposal.mentorTrust || current.mentorTrust,
    analysisAcceptance: proposal.analysisAcceptance || current.analysisAcceptance,
    paymentIntent: proposal.paymentIntent || current.paymentIntent,
    canAdvance: proposal.canAdvance,
    lastAnalyzedMessageAt: latestMessageAt,
    lastAnalyzedTranscriptHash: transcriptHash,
    updatedAt: Date.now(),
  };
}

export function createChatFingerprint(messages: ChatMessage[]): string {
  const source = messages
    .map((message) => `${message.id}|${message.side}|${message.sentAt}|${message.updatedAt ?? ''}|${message.text}`)
    .join('\n');
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${messages.length}:${(hash >>> 0).toString(36)}`;
}

export function getWechatAnalysisCustomerMessages(
  messages: ChatMessage[],
  lastAnalyzedMessageAt: number | null,
  lastAnalyzedTranscriptHash: string,
  currentTranscriptHash: string
): ChatMessage[] {
  const customerMessages = messages.filter((message) => message.side === 'other');
  if (!customerMessages.length) return [];
  if (lastAnalyzedMessageAt === null) return customerMessages;

  const pendingMessages = customerMessages.filter(
    (message) => (message.updatedAt ?? message.sentAt) > lastAnalyzedMessageAt
  );
  if (pendingMessages.length) return pendingMessages;

  // Legacy messages do not have updatedAt. If their transcript changed, keep the
  // evidence scope narrow while still allowing the edited latest message to be rechecked.
  if (currentTranscriptHash !== lastAnalyzedTranscriptHash) {
    return [customerMessages[customerMessages.length - 1]];
  }
  return [customerMessages[customerMessages.length - 1]];
}
