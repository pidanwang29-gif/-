import { generateRaw } from '../ai';
import { AnalysisResult, CaseData, ContactStatus } from '../types';
import { CaseExtraction } from './caseSync';

const CONTACT_STATUSES: ContactStatus[] = ['normal', 'wechat_blocked', 'wechat_deleted', 'phone_blocked'];

export async function extractCaseData(prompt: string, signal?: AbortSignal): Promise<CaseExtraction> {
  const raw = await generateRaw(prompt, 0.2, signal);
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI 返回格式无法识别，请重试。');
  const parsed = JSON.parse(match[0]) as {
    data?: Partial<CaseData>;
    identified?: unknown;
    missing?: unknown;
    nextQuestions?: unknown;
    suggestedReply?: unknown;
  };
  const data = { ...(parsed.data || {}) };
  if (data.contactStatus && !CONTACT_STATUSES.includes(data.contactStatus)) delete data.contactStatus;
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  return {
    data,
    identified: strings(parsed.identified),
    missing: strings(parsed.missing),
    nextQuestions: strings(parsed.nextQuestions),
    suggestedReply: typeof parsed.suggestedReply === 'string' ? parsed.suggestedReply : '',
  };
}

export function toAnalysisResult(result: CaseExtraction): AnalysisResult {
  return {
    identified: result.identified,
    missing: result.missing,
    nextQuestions: result.nextQuestions,
    suggestedReply: result.suggestedReply,
  };
}
