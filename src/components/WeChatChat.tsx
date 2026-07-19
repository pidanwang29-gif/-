import { useCallback, useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import { AppContext } from '../state';
import { extractCaseData, toAnalysisResult } from '../case/analysis';
import { buildChatExtractionPrompt } from '../case/analysisPrompts';
import { mergeExtractedCaseData } from '../case/caseSync';
import AnalysisPanel from './AnalysisPanel';

export default function WeChatChat({ ctx, onError }: { ctx: AppContext; onError: (value: string) => void }) {
  const { state, setCaseWorkspace, applyCaseExtraction } = ctx;
  const [side, setSide] = useState<'self' | 'other'>('other');
  const [loading, setLoading] = useState(false);
  const send = useCallback(() => {
    const text = state.caseWorkspace.chatDraft.trim();
    if (!text) return;
    setCaseWorkspace((workspace) => ({
      chatDraft: '',
      chatMessages: [...workspace.chatMessages, { id: `m_${Date.now()}`, side, text, sentAt: Date.now() }],
    }));
  }, [setCaseWorkspace, side, state.caseWorkspace.chatDraft]);

  const analyze = useCallback(async (overwrite = false) => {
    if (!state.caseWorkspace.chatMessages.length) return;
    setLoading(true);
    onError('');
    try {
      const transcript = state.caseWorkspace.chatMessages
        .map((message) => `${message.side === 'self' ? '我方' : '对方'}：${message.text}`)
        .join('\n');
      const result = await extractCaseData(buildChatExtractionPrompt(transcript));
      const merged = mergeExtractedCaseData(state.caseData, state.caseFieldSources, result.data, 'chat-ai', overwrite);
      applyCaseExtraction(merged.data, merged.sources);
      setCaseWorkspace({ chatAnalysis: toAnalysisResult(result) });
    } catch (error) {
      onError(error instanceof Error ? error.message : '聊天解析失败。');
    } finally {
      setLoading(false);
    }
  }, [applyCaseExtraction, onError, setCaseWorkspace, state]);

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="section-title">微信聊天采集</h2>
        <div className="flex rounded-md border border-ink-700 overflow-hidden text-[10px]">
          <button type="button" onClick={() => setSide('other')} className={`px-2 py-1 ${side === 'other' ? 'bg-accent-100 text-accent-700' : 'text-ink-400'}`}>对方</button>
          <button type="button" onClick={() => setSide('self')} className={`px-2 py-1 ${side === 'self' ? 'bg-accent-100 text-accent-700' : 'text-ink-400'}`}>我方</button>
        </div>
      </div>
      <div className="mx-auto max-w-sm rounded-[28px] border-[5px] border-ink-800 bg-[#f2f2f2] shadow-xl overflow-hidden">
        <div className="bg-[#ededed] px-4 py-2 text-center text-xs font-semibold text-ink-800 border-b border-black/5">微信</div>
        <div className="h-64 overflow-y-auto p-3 space-y-3">
          {!state.caseWorkspace.chatMessages.length && <p className="text-center text-xs text-ink-500 pt-20">添加双方聊天内容</p>}
          {state.caseWorkspace.chatMessages.map((message, index) => (
            <div key={message.id}>
              {(index === 0 || message.sentAt - state.caseWorkspace.chatMessages[index - 1].sentAt > 300000) && (
                <p className="text-[9px] text-center text-ink-500 mb-2">{new Date(message.sentAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</p>
              )}
              <div className={`flex ${message.side === 'self' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[78%] px-3 py-2 rounded-lg text-xs leading-relaxed text-ink-900 shadow-sm ${message.side === 'self' ? 'bg-[#95ec69]' : 'bg-white'}`}>{message.text}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-[#f7f7f7] border-t border-black/5 p-2 flex gap-2">
          <input value={state.caseWorkspace.chatDraft} onChange={(event) => setCaseWorkspace({ chatDraft: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') send(); }} className="flex-1 rounded-md bg-white border border-black/10 px-2 py-1.5 text-xs text-ink-900" placeholder="输入一条聊天内容" />
          <button type="button" onClick={send} className="rounded-md bg-[#07c160] text-white px-2.5"><Send size={14} /></button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => analyze(false)} disabled={loading || !state.caseWorkspace.chatMessages.length} className="btn-gold text-xs"><Sparkles size={13} />{loading ? <Loader2 size={13} className="animate-spin" /> : 'AI聊天解析'}</button>
        <button type="button" onClick={() => analyze(true)} disabled={loading || !state.caseWorkspace.chatMessages.length} className="btn-ghost text-xs">重新覆盖八问</button>
      </div>
      {state.caseWorkspace.chatAnalysis && <AnalysisPanel result={state.caseWorkspace.chatAnalysis} chat />}
    </div>
  );
}
