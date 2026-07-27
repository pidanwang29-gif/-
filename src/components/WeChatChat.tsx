import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, Loader2, MoreHorizontal, Pencil, RefreshCw, Send, Sparkles, Trash2, X } from 'lucide-react';
import { AppContext } from '../state';
import {
  extractWechatTurnDecision,
  validateWechatTurnDecision,
  WechatTurnDecisionParseError,
} from '../case/analysis';
import { buildChatExtractionPrompt } from '../case/analysisPrompts';
import { CASE_FIELD_KEYS, getNextConversationQuestionField } from '../case/CaseData';
import { createChatFingerprint, getWechatAnalysisCustomerMessages } from '../case/CaseState';
import AnalysisPanel from './AnalysisPanel';
import { ENGINE_LABELS, loadSettings } from '../ai';

export default function WeChatChat({ ctx, onError, detailsPanel }: { ctx: AppContext; onError: (value: string) => void; detailsPanel?: ReactNode }) {
  const {
    state,
    setCaseWorkspace,
    applyWechatTurnDecisionAnalysis,
  } = ctx;
  const [side, setSide] = useState<'self' | 'other'>('other');
  const [loading, setLoading] = useState(false);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [state.caseWorkspace.chatMessages.length]);

  const send = useCallback(() => {
    const text = state.caseWorkspace.chatDraft.trim();
    if (!text) return;
    setCaseWorkspace((workspace) => ({
      chatDraft: '',
      chatMessages: [...workspace.chatMessages, { id: `m_${Date.now()}`, side, text, sentAt: Date.now() }],
    }));
  }, [setCaseWorkspace, side, state.caseWorkspace.chatDraft]);

  const deleteMessage = useCallback((messageId: string) => {
    setCaseWorkspace((workspace) => ({
      chatMessages: workspace.chatMessages.filter((message) => message.id !== messageId),
    }));
    setActiveMessageId(null);
    if (editingMessageId === messageId) setEditingMessageId(null);
  }, [editingMessageId, setCaseWorkspace]);

  const toggleMessageSide = useCallback((messageId: string) => {
    setCaseWorkspace((workspace) => ({
      chatMessages: workspace.chatMessages.map((message) => (
        message.id === messageId
          ? { ...message, side: message.side === 'self' ? 'other' : 'self', updatedAt: Date.now() }
          : message
      )),
    }));
    setActiveMessageId(null);
  }, [setCaseWorkspace]);

  const beginEditing = useCallback((messageId: string, text: string) => {
    setEditingMessageId(messageId);
    setEditDraft(text);
    setActiveMessageId(null);
  }, []);

  const saveEdit = useCallback(() => {
    const text = editDraft.trim();
    if (!editingMessageId || !text) return;
    setCaseWorkspace((workspace) => ({
      chatMessages: workspace.chatMessages.map((message) => (
        message.id === editingMessageId ? { ...message, text, updatedAt: Date.now() } : message
      )),
    }));
    setEditingMessageId(null);
    setEditDraft('');
  }, [editDraft, editingMessageId, setCaseWorkspace]);

  const cancelEdit = useCallback(() => {
    setEditingMessageId(null);
    setEditDraft('');
  }, []);

  const analyze = useCallback(async (_overwrite = false) => {
    if (!state.caseWorkspace.chatMessages.length) return;
    setLoading(true);
    onError('');
    setCaseWorkspace({ wechatAiValidationResult: null });
    const settings = loadSettings();
    const model = `${ENGINE_LABELS[settings.activeEngine]} / ${settings[settings.activeEngine].model}`;
    try {
      const transcriptHash = createChatFingerprint(state.caseWorkspace.chatMessages);
      const recentChatMessages = state.caseWorkspace.chatMessages.slice(-50);
      const analysisCustomerMessages = getWechatAnalysisCustomerMessages(
        state.caseWorkspace.chatMessages,
        state.caseState.lastAnalyzedMessageAt,
        state.caseState.lastAnalyzedTranscriptHash,
        transcriptHash
      );
      const analysisCustomerMessageIds = new Set(analysisCustomerMessages.map((message) => message.id));
      const historyCustomerMessages = state.caseWorkspace.chatMessages
        .filter((message) => message.side === 'other' && !analysisCustomerMessageIds.has(message.id))
        .slice(-100);
      const currentQuestionField = getNextConversationQuestionField(state.eightQuestionState);
      const confirmedCaseData = Object.fromEntries(
        CASE_FIELD_KEYS
          .filter((field) => state.eightQuestionState.fields[field] === 'confirmed')
          .map((field) => [field, state.caseData[field]])
      );
      const latestMessageAt = state.caseWorkspace.chatMessages.reduce<number | null>(
        (latest, message) => {
          const messageTime = message.updatedAt ?? message.sentAt;
          return latest === null ? messageTime : Math.max(latest, messageTime);
        },
        null
      );
      const latestCustomerMessage = [...state.caseWorkspace.chatMessages]
        .reverse()
        .find((message) => message.side === 'other')?.text ?? '';
      const extraction = await extractWechatTurnDecision(
        buildChatExtractionPrompt({
          wechatFlowStage: state.wechatFlowStage,
          recommendedNextField: currentQuestionField,
          eightQuestionState: state.eightQuestionState,
          confirmedCaseData,
          recentChatMessages,
          analysisCustomerMessages,
          historyCustomerMessages,
          latestCustomerMessage,
          lastTurnDecision: state.caseWorkspace.lastTurnDecision,
        }),
        undefined,
        1500
      );
      const validation = validateWechatTurnDecision(
        extraction.turnDecision,
        state.wechatFlowStage,
        latestCustomerMessage,
        analysisCustomerMessages.map((message) => message.text),
        historyCustomerMessages,
        state.eightQuestionState,
        currentQuestionField,
        extraction
      );
      const validationResult = {
        ...validation.validationResult,
        wechatFlowStage: state.wechatFlowStage,
        model,
        analysisCustomerMessages: analysisCustomerMessages.map((message) => message.text),
      };
      console.groupCollapsed('[Wechat AI] TurnDecision validation');
      console.log('wechatFlowStage', state.wechatFlowStage);
      console.log('recommendedNextField', currentQuestionField);
      console.log('analysisCustomerMessages', analysisCustomerMessages);
      console.log('rawModelOutput', extraction.rawModelOutput);
      console.log('parsedTurnDecision', extraction.turnDecision);
      console.log('acceptedFieldUpdates', validation.acceptedFieldUpdates);
      console.log('nextRecommendedField', validation.nextRecommendedField);
      console.log('rejectedFieldUpdates', validationResult.rejectedFieldUpdates);
      console.log('validationWarnings', validationResult.warnings);
      console.groupEnd();
      applyWechatTurnDecisionAnalysis({
        turnDecision: validation.turnDecision,
        suggestions: validation.acceptedFieldUpdates,
        recommendedNextField: currentQuestionField,
        analyzedCustomerMessages: analysisCustomerMessages,
        latestMessageAt,
        transcriptHash,
        validationResult,
      });
    } catch (error) {
      const parseError = error instanceof WechatTurnDecisionParseError ? error : null;
      const errorCode = parseError?.code ?? 'AI_REQUEST_FAILED';
      const errorMessage = error instanceof Error ? error.message : '聊天解析失败。';
      const failureResult = {
        accepted: false,
        warnings: [],
        rejectedFieldUpdates: [],
        rawModelOutput: parseError?.rawModelOutput ?? '',
        parseError: errorMessage,
        errorCode,
        wechatFlowStage: state.wechatFlowStage,
        model,
        analysisCustomerMessages: getWechatAnalysisCustomerMessages(
          state.caseWorkspace.chatMessages,
          state.caseState.lastAnalyzedMessageAt,
          state.caseState.lastAnalyzedTranscriptHash,
          createChatFingerprint(state.caseWorkspace.chatMessages)
        ).map((message) => message.text),
      };
      setCaseWorkspace({ wechatAiValidationResult: failureResult });
      console.error('[Wechat AI] analysis failed', failureResult);
      onError(`${errorCode}: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }, [applyWechatTurnDecisionAnalysis, onError, setCaseWorkspace, state]);

  const validationResult = state.caseWorkspace.wechatAiValidationResult;
  const hasValidationNotice = Boolean(
    validationResult
    && (!validationResult.accepted
      || validationResult.warnings.length
      || validationResult.rejectedFieldUpdates.length)
  );

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center">
        <h2 className="section-title">微信聊天采集</h2>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[332px_minmax(280px,1fr)_minmax(320px,0.95fr)]">
        <div className="mx-auto w-full max-w-[332px] space-y-3 xl:mx-0">
          <div className="relative flex w-full aspect-[390/844] flex-col overflow-hidden rounded-[46px] border-[7px] border-slate-900 bg-[#f2f2f2] shadow-xl">
        <div className="relative flex h-8 shrink-0 items-center justify-between bg-[#ededed] px-5 pt-1 text-[10px] font-semibold text-slate-900">
          <span>9:41</span>
          <span className="absolute left-1/2 top-1.5 h-5 w-20 -translate-x-1/2 rounded-full bg-slate-900" aria-hidden="true" />
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="flex items-end gap-px">
              <i className="block h-1 w-0.5 rounded-sm bg-slate-900" />
              <i className="block h-1.5 w-0.5 rounded-sm bg-slate-900" />
              <i className="block h-2 w-0.5 rounded-sm bg-slate-900" />
              <i className="block h-2.5 w-0.5 rounded-sm bg-slate-900" />
            </span>
            <span className="relative h-2.5 w-3.5 rounded-[50%] border-t-2 border-slate-900" />
            <span className="relative h-2.5 w-5 rounded-[3px] border border-slate-900 after:absolute after:-right-1 after:top-0.5 after:h-1 after:w-0.5 after:rounded-r after:bg-slate-900">
              <i className="absolute inset-0.5 rounded-[1px] bg-slate-900" />
            </span>
          </div>
          </div>
        <div className="relative flex h-11 shrink-0 items-center justify-center border-b border-slate-300 bg-[#ededed] px-4 text-sm font-semibold text-slate-900">
          <ChevronLeft size={20} className="absolute left-3" aria-hidden="true" />
          <span>微信</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-10 space-y-3">
          {!state.caseWorkspace.chatMessages.length && <p className="text-center text-xs font-medium text-slate-600 pt-20">添加双方聊天内容</p>}
          {state.caseWorkspace.chatMessages.map((message, index) => (
            <div key={message.id}>
              {(index === 0 || message.sentAt - state.caseWorkspace.chatMessages[index - 1].sentAt > 300000) && (
                <p className="text-[9px] font-medium text-center text-slate-600 mb-2">{new Date(message.sentAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</p>
              )}
              <div className={`group flex items-start gap-1 ${message.side === 'self' ? 'flex-row-reverse justify-start' : 'justify-start'}`}>
                {editingMessageId === message.id ? (
                  <div className={`max-w-[78%] rounded-lg border p-2 shadow-sm ${message.side === 'self' ? 'bg-[#95ec69] border-[#75d850]' : 'bg-white border-slate-200'}`}>
                    <textarea
                      value={editDraft}
                      onChange={(event) => setEditDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          saveEdit();
                        }
                        if (event.key === 'Escape') cancelEdit();
                      }}
                      rows={2}
                      autoFocus
                      className="w-full resize-none rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-950 focus:outline-none focus:border-emerald-600"
                    />
                    <div className="mt-1 flex justify-end gap-1">
                      <button type="button" onClick={cancelEdit} aria-label="取消编辑" className="rounded p-1 text-slate-600 hover:bg-slate-100"><X size={13} /></button>
                      <button type="button" onClick={saveEdit} disabled={!editDraft.trim()} aria-label="保存编辑" className="rounded bg-[#07c160] p-1 text-slate-950 disabled:bg-slate-200 disabled:text-slate-500"><Check size={13} /></button>
                    </div>
                  </div>
                ) : (
                  <div className={`max-w-[78%] px-3 py-2 rounded-lg text-xs font-medium leading-relaxed text-slate-950 shadow-sm border ${message.side === 'self' ? 'bg-[#95ec69] border-[#75d850]' : 'bg-white border-slate-200'}`}>{message.text}</div>
                )}
                {editingMessageId !== message.id && (
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveMessageId((current) => current === message.id ? null : message.id)}
                      aria-label="消息操作"
                      aria-expanded={activeMessageId === message.id}
                      className="rounded-full p-1 text-slate-600 opacity-70 transition hover:bg-white hover:opacity-100 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    >
                      <MoreHorizontal size={14} />
                    </button>
                    {activeMessageId === message.id && (
                      <div className={`absolute top-7 z-20 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1 shadow-lg ${message.side === 'self' ? 'right-0' : 'left-0'}`}>
                        <button type="button" onClick={() => beginEditing(message.id, message.text)} aria-label="编辑消息" title="编辑" className="rounded p-1.5 text-slate-700 hover:bg-slate-100"><Pencil size={13} /></button>
                        <button type="button" onClick={() => toggleMessageSide(message.id)} aria-label="切换我方或对方" title="切换我方/对方" className="rounded p-1.5 text-slate-700 hover:bg-slate-100"><RefreshCw size={13} /></button>
                        <button type="button" onClick={() => deleteMessage(message.id)} aria-label="删除消息" title="删除" className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} aria-hidden="true" />
        </div>
          <div className="flex shrink-0 gap-2 border-t border-slate-300 bg-[#f7f7f7] p-2 pb-5">
            <input value={state.caseWorkspace.chatDraft} onChange={(event) => setCaseWorkspace({ chatDraft: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') send(); }} className="flex-1 rounded-md bg-white border border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-950 placeholder:text-slate-500 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/30" placeholder="输入一条聊天内容" />
            <button type="button" onClick={send} disabled={!state.caseWorkspace.chatDraft.trim()} aria-label="发送消息" className="rounded-md bg-[#07c160] text-slate-950 px-2.5 hover:bg-[#06ad56] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"><Send size={14} /></button>
          </div>
        </div>
          <div className="flex justify-center">
            <div className="flex overflow-hidden rounded-md border border-slate-300 bg-white text-[10px] shadow-sm">
              <button type="button" onClick={() => setSide('other')} className={`px-4 py-1.5 font-semibold transition-colors ${side === 'other' ? 'bg-orange-100 text-orange-900' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'}`}>对方</button>
              <button type="button" onClick={() => setSide('self')} className={`px-4 py-1.5 font-semibold transition-colors ${side === 'self' ? 'bg-orange-100 text-orange-900' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'}`}>我方</button>
            </div>
          </div>
        </div>
        <div className="flex min-w-0 min-h-0 max-h-[70vh] flex-col gap-3 xl:h-[718px] xl:max-h-none">
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <button type="button" onClick={() => analyze(false)} disabled={loading || !state.caseWorkspace.chatMessages.length} className="btn-gold text-xs disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed"><Sparkles size={13} />{loading ? <Loader2 size={13} className="animate-spin" /> : 'AI聊天解析'}</button>
            <button type="button" onClick={() => analyze(true)} disabled={loading || !state.caseWorkspace.chatMessages.length} className="btn-ghost text-xs bg-white text-slate-800 hover:bg-slate-100 hover:text-slate-950 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed">重新覆盖八问</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 scrollbar-thin">
            <section className="rounded-lg border border-ink-700 bg-ink-750 p-3">
              <h3 className="mb-3 text-sm font-bold text-ink-100">AI聊天分析</h3>
              {state.caseWorkspace.chatAnalysis ? (
                <AnalysisPanel
                  result={state.caseWorkspace.chatAnalysis}
                  chat
                  wechatProgramState={{
                    stage: state.wechatFlowStage,
                    eightQuestionState: state.eightQuestionState,
                    consultationEntryState: state.wechatConsultationEntryState,
                    formalSummaryState: state.caseWorkspace.formalSummaryState,
                  }}
                />
              ) : (
                <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-ink-600 bg-white p-5 text-center text-xs leading-relaxed text-slate-500">
                  添加客户聊天记录后点击“AI聊天解析”，分析结果会显示在这里。
                </div>
              )}
            </section>
            {hasValidationNotice && validationResult && (
              <details className={`mt-3 rounded-lg border p-3 text-xs ${
                validationResult.accepted
                  ? 'border-amber-300 bg-amber-50 text-amber-950'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}>
                <summary className="cursor-pointer font-bold">
                  {validationResult.accepted
                    ? 'AI结果已生成，部分内容未写入资料，点击查看详情。'
                    : '查看AI原始结果与错误详情'}
                </summary>
                <div className="mt-3 space-y-3">
                  {!validationResult.accepted && (
                    <div>
                      <p className="font-bold">{validationResult.errorCode || 'UNKNOWN_ERROR'}</p>
                      <p className="mt-1 whitespace-pre-wrap">{validationResult.parseError || '未知解析错误'}</p>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p><span className="font-bold">当前阶段：</span>{validationResult.wechatFlowStage || state.wechatFlowStage}</p>
                    <p><span className="font-bold">当前模型：</span>{validationResult.model || '未知'}</p>
                  </div>
                  {validationResult.warnings.length > 0 && (
                    <div>
                      <p className="font-bold">校验警告</p>
                      <ul className="mt-1 space-y-1">
                        {validationResult.warnings.map((warning, index) => (
                          <li key={`${warning.code}-${warning.field ?? 'general'}-${index}`}>
                            [{warning.code}]{warning.field ? ` ${warning.field}` : ''}：{warning.message}
                            {warning.rejectedValue ? `（值：${warning.rejectedValue}）` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {validationResult.rejectedFieldUpdates.length > 0 && (
                    <div>
                      <p className="font-bold">未写入的字段</p>
                      <ul className="mt-1 space-y-1">
                        {validationResult.rejectedFieldUpdates.map((update, index) => (
                          <li key={`${update.field ?? 'unknown'}-${index}`}>
                            {update.field || '未知字段'}{update.value ? `=${update.value}` : ''}：{update.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div>
                    <p className="font-bold">本轮待分析消息</p>
                    <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded border border-current/20 bg-white/60 p-2">{(validationResult.analysisCustomerMessages || []).join('\n') || '无'}</pre>
                  </div>
                  <div>
                    <p className="font-bold">AI原始返回</p>
                    <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded border border-current/20 bg-white/60 p-2">{validationResult.rawModelOutput || '无原始返回内容'}</pre>
                  </div>
                </div>
              </details>
            )}
          </div>
        </div>
        <aside className="min-w-0 space-y-3 xl:h-[718px] xl:overflow-y-auto xl:pr-1 scrollbar-thin">
          {detailsPanel}
        </aside>
      </div>
    </div>
  );
}
