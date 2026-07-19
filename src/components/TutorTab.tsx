import { useCallback, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Target,
  Brain,
  MessageSquare,
  CalendarDays,
  Umbrella,
  Zap,
  Info,
  Lock,
  Unlock,
  AlertTriangle,
  Siren,
  Loader2,
  Clock,
  Send,
} from 'lucide-react';
import { AppContext } from '../state';
import { generateTutor, generateTutorEmergency } from '../generate';
import { evaluateRules } from '../rules';
import {
  TUTOR_PHASES,
  PHYSICAL_LEVERAGE_OPTIONS,
  SOCIAL_BONDS_OPTIONS,
  PhysicalLeverage,
  SocialBonds,
} from '../types';
import { CopyButton, EmptyState, ErrorBanner } from './ui';
import HistoryDrawer, { HistoryEntry } from './HistoryDrawer';

interface Props {
  ctx: AppContext;
  fullLifecycleRunning: boolean;
}

export default function TutorTab({ ctx, fullLifecycleRunning }: Props) {
  const { state, setTutorInputs, setTutorOutputs } = ctx;
  const [loading, setLoading] = useState(false);
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [error, setError] = useState('');
  const [streaming, setStreaming] = useState<Record<string, boolean>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const rules = useMemo(() => evaluateRules(state), [state]);

  // Parse history log into entries
  const historyEntries: HistoryEntry[] = useMemo(() => {
    const log = state.tutorInputs.historyLog.trim();
    if (!log) return [];
    return log
      .split(/[;\n；]/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, i) => ({
        id: i + 1,
        prefix: i === 0 ? '当前生效' : '已翻篇',
        text: line,
      }))
      .reverse();
  }, [state.tutorInputs.historyLog]);

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setError('');
    abortRef.current = new AbortController();
    setStreaming({
      coreFramework: true, deepAnalysis: true, groupScript: true,
      sevenDayPlan: true, proxyReplies: true,
    });
    if (state.tutorInputs.scheduleLocked && state.tutorOutputs.sevenDayPlan) {
      setTutorInputs({ lockedSchedule: state.tutorOutputs.sevenDayPlan });
    }
    try {
      await generateTutor(ctx, abortRef.current.signal);
      if (state.tutorInputs.scheduleLocked && state.tutorInputs.lockedSchedule) {
        setTutorOutputs((prev) => ({ ...prev, sevenDayPlan: state.tutorInputs.lockedSchedule }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败，请检查 API Key 和网络。');
    } finally {
      setStreaming({
        coreFramework: false, deepAnalysis: false, groupScript: false,
        sevenDayPlan: false, proxyReplies: false,
      });
      setLoading(false);
    }
  }, [ctx, state.tutorInputs, state.tutorOutputs, setTutorInputs, setTutorOutputs]);

  const handleEmergency = useCallback(async () => {
    setEmergencyLoading(true);
    setError('');
    try {
      await generateTutorEmergency(ctx);
    } catch (e) {
      setError(e instanceof Error ? e.message : '紧急方案生成失败。');
    } finally {
      setEmergencyLoading(false);
    }
  }, [ctx]);

  const handleToggleLock = useCallback(() => {
    if (rules.circuitBreaker) return;
    const newLocked = !state.tutorInputs.scheduleLocked;
    setTutorInputs({
      scheduleLocked: newLocked,
      lockedSchedule: newLocked ? state.tutorOutputs.sevenDayPlan : '',
    });
  }, [state.tutorInputs, state.tutorOutputs, setTutorInputs, rules.circuitBreaker]);

  const hasOutput =
    state.tutorOutputs.coreFramework ||
    state.tutorOutputs.deepAnalysis ||
    state.tutorOutputs.groupScript ||
    state.tutorOutputs.sevenDayPlan ||
    state.tutorOutputs.proxyReplies;

  return (
    <div className="grid lg:grid-cols-2 gap-4 h-full">
      {/* Left Column - Inputs */}
      <div className="glass-panel p-4 overflow-y-auto scrollbar-thin pr-2 space-y-4 h-[calc(100vh-140px)]">
        <div className="flex items-center justify-between">
          <div className="glass-card p-3.5 border-amber-300/60 flex-1 mr-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                <Info size={15} className="text-amber-600" />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-700 mb-0.5">系统提示</p>
                <p className="text-xs text-ink-200 leading-relaxed">
                  已完美继承前两阶段全部线索，进入实战操盘阶段。
                </p>
              </div>
            </div>
          </div>
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-1.5 text-xs text-accent-600 bg-ink-750 px-2.5 py-2.5 rounded-lg border border-ink-600 hover:bg-ink-700/60 transition-all shrink-0"
          >
            <Clock size={14} />
            <span>历史日志 ({historyEntries.length})</span>
          </button>
        </div>

        {/* Rule + Risk Alerts */}
        {rules.alerts.length + rules.riskAlerts.length > 0 && (
          <div className="space-y-2">
            {rules.alerts.map((alert, i) => (
              <div key={`rule-${i}`} className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed animate-slide-down">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>{alert}</span>
              </div>
            ))}
            {rules.riskAlerts.map((alert, i) => (
              <div key={`risk-${i}`} className={`flex items-start gap-2 p-3 rounded-lg border text-xs leading-relaxed animate-slide-down ${
                alert.startsWith('🚨')
                  ? 'bg-red-50 border-red-200 text-red-700 font-semibold'
                  : alert.startsWith('🛡️')
                    ? 'bg-sky-50 border-sky-200 text-sky-700'
                    : 'bg-orange-50 border-orange-200 text-orange-700'
              }`}>
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>{alert}</span>
              </div>
            ))}
          </div>
        )}

        {/* Core Leverage & Physical Anchor Matrix */}
        <div className="glass-card p-4 space-y-3">
          <h2 className="section-title">
            <Zap size={15} className="text-accent-400" />
            🔑 核心羁绊与物理抓手组件
          </h2>

          <div className="grid sm:grid-cols-2 gap-2.5">
            <div>
              <label className="premium-label text-[11px]">物理抓手选择</label>
              <select
                value={state.tutorInputs.physicalLeverage}
                onChange={(e) => setTutorInputs({ physicalLeverage: e.target.value as PhysicalLeverage })}
                className="premium-input cursor-pointer text-xs"
              >
                {PHYSICAL_LEVERAGE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="premium-label text-[11px]">社交纽带关系</label>
              <select
                value={state.tutorInputs.socialBonds}
                onChange={(e) => setTutorInputs({ socialBonds: e.target.value as SocialBonds })}
                className="premium-input cursor-pointer text-xs"
              >
                {SOCIAL_BONDS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="premium-label text-[11px]">物理抓手具体描述</label>
            <input
              type="text"
              value={state.tutorInputs.leverageDetail}
              onChange={(e) => setTutorInputs({ leverageDetail: e.target.value })}
              placeholder="例如：欠前任5万块钱未清，或者猫在对方家里"
              className="premium-input text-xs"
            />
          </div>

          {/* Psychological Anchor with Lock */}
          <div>
            <label className="flex items-center justify-between premium-label text-[11px]">
              <span>双方共同正面心锚 / 专属昵称</span>
              {rules.anchorShield && (
                <span className="text-[10px] text-red-700 flex items-center gap-0.5 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                  <Lock size={10} /> 智能锁闭中
                </span>
              )}
            </label>
            <textarea
              disabled={rules.anchorShield}
              value={state.tutorInputs.psychologicalAnchors}
              onChange={(e) => setTutorInputs({ psychologicalAnchors: e.target.value })}
              placeholder="如专属绰号、共同深度回忆暗示..."
              rows={2}
              className={`premium-input resize-y text-xs transition-all ${
                rules.anchorShield ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            />
            {rules.anchorShield && (
              <p className="text-[10px] text-red-600 mt-1 leading-relaxed">
                ⚠️ 前任回复能量极低（≤5个字），暴露心锚会产生过度索爱嫌疑。系统已强行锁死此项。
              </p>
            )}
          </div>
        </div>

        {/* Bubble Chat Dual Input */}
        <div className="glass-card p-4 space-y-3">
          <h2 className="section-title">
            <MessageSquare size={15} className="text-accent-400" />
            💡 双向交锋气泡流（对照解析模式）
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-[10px] font-bold text-emerald-700 tracking-widest uppercase flex items-center gap-1 mb-1.5">
                <Send size={11} /> 学员已发送
              </span>
              <textarea
                value={state.tutorInputs.clientAction}
                onChange={(e) => setTutorInputs({ clientAction: e.target.value })}
                placeholder="粘贴学员发过去的真实文案..."
                rows={4}
                className="w-full bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg p-2.5 text-xs focus:outline-none focus:border-emerald-400 resize-y placeholder-ink-400 leading-relaxed"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold text-sky-700 tracking-widest uppercase flex items-center gap-1 mb-1.5">
                <MessageSquare size={11} /> 前任最新回复
              </span>
              <textarea
                value={state.tutorInputs.exLatestResponse}
                onChange={(e) => setTutorInputs({ exLatestResponse: e.target.value })}
                placeholder="输入报警测试、或小于5字敷衍内容..."
                rows={4}
                className="w-full bg-sky-50 border border-sky-200 text-sky-900 rounded-lg p-2.5 text-xs focus:outline-none focus:border-sky-400 resize-y placeholder-ink-400 leading-relaxed"
              />
            </div>
          </div>
        </div>

        {/* Phase + History + Buttons */}
        <div className="glass-card p-4 space-y-3">
          <div>
            <label className="premium-label text-[11px]">当前服务阶段</label>
            <select
              value={state.tutorInputs.activePhase}
              onChange={(e) => setTutorInputs({ activePhase: e.target.value })}
              className="premium-input cursor-pointer text-xs"
            >
              {Object.entries(TUTOR_PHASES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="premium-label text-[11px]">历史关键事件日志追踪</label>
            <textarea
              value={state.tutorInputs.historyLog}
              onChange={(e) => setTutorInputs({ historyLog: e.target.value })}
              placeholder="例如：Day 2 共同好友测试成功; Day 3 对方回复态度缓和..."
              rows={3}
              className="premium-input resize-y text-xs"
            />
          </div>

          {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

          <button
            onClick={handleGenerate}
            disabled={loading || fullLifecycleRunning}
            className="btn-gold w-full text-sm"
          >
            <Zap size={15} />
            {loading ? '推演中...' : '⚡ 更新此阶段方案'}
          </button>

          <button
            onClick={handleEmergency}
            disabled={emergencyLoading || fullLifecycleRunning}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-all duration-200 disabled:opacity-50"
          >
            {emergencyLoading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Siren size={15} />
            )}
            {emergencyLoading ? '紧急方案生成中...' : '⚠️ 客户私自破戒/作死·紧急擦屁股方案'}
          </button>
        </div>
      </div>

      {/* Right Column - Outputs */}
      <div className="space-y-3 overflow-y-auto scrollbar-thin pr-2 h-[calc(100vh-140px)]">
        {!hasOutput && !loading && !streaming.coreFramework && !state.tutorOutputs.emergencyScript && (
          <div className="glass-panel">
            <EmptyState
              icon={<GraduationCap size={40} />}
              text="录入实战操盘线索后，点击生成获取大师级交付方案。"
            />
          </div>
        )}

        {/* Emergency Script */}
        {state.tutorOutputs.emergencyScript && (
          <div className="relative overflow-hidden rounded-xl border border-red-200 bg-red-50 p-4 space-y-2.5 animate-slide-up shadow-sm">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-red-600 to-red-500" />
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-2 text-sm font-bold text-red-700">
                <Siren size={16} />
                ⚠️ 紧急擦屁股方案
              </div>
              <CopyButton text={state.tutorOutputs.emergencyScript} />
            </div>
            <div className="text-sm leading-relaxed text-ink-100 whitespace-pre-wrap">
              {state.tutorOutputs.emergencyScript}
            </div>
          </div>
        )}

        {(state.tutorOutputs.coreFramework || streaming.coreFramework) && (
          <div className="relative overflow-hidden rounded-xl border border-gold-500/40 bg-amber-50 p-4 space-y-2.5 animate-slide-up shadow-sm">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-gold-500 via-accent-500 to-gold-500" />
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-2 text-sm font-bold text-gold-600">
                <Target size={16} />
                🎯 核心操盘框架与落地手法
              </div>
              {state.tutorOutputs.coreFramework && !streaming.coreFramework && (
                <CopyButton text={state.tutorOutputs.coreFramework} />
              )}
            </div>
            {streaming.coreFramework && !state.tutorOutputs.coreFramework ? (
              <div className="space-y-2">
                <div className="skeleton-line w-full" />
                <div className="skeleton-line w-11/12" />
                <div className="skeleton-line w-4/5" />
              </div>
            ) : (
              <div className="text-sm leading-relaxed text-ink-100 whitespace-pre-wrap">
                {state.tutorOutputs.coreFramework}
                {streaming.coreFramework && <span className="inline-block w-1.5 h-4 bg-gold-500 ml-0.5 animate-pulse" />}
              </div>
            )}
          </div>
        )}

        {(state.tutorOutputs.deepAnalysis || streaming.deepAnalysis) && (
          <StreamingCard
            title="局势研判：前任心理潜台词脱水与危机窗口拦截"
            icon={<Brain size={16} />}
            content={state.tutorOutputs.deepAnalysis}
            streaming={streaming.deepAnalysis}
            accent="accent"
          />
        )}

        {/* 7-Day Plan with Lock Toggle — always mounted */}
        <div className="glass-card p-4 space-y-2.5 animate-slide-up relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-sky-500 to-sky-600" />
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays size={16} className="text-sky-600" />
              <span className="text-sm font-bold text-ink-100 truncate">手把手带练：定制化7天破冰破局排期</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleToggleLock}
                disabled={rules.circuitBreaker}
                className={`flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-md border font-semibold transition-all ${
                  rules.circuitBreaker
                    ? 'bg-red-50 border-red-200 text-ink-400 cursor-not-allowed'
                    : state.tutorInputs.scheduleLocked
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-blue-50/50 border-blue-200 text-blue-600 hover:bg-blue-100 hover:border-blue-300'
                }`}
                title={rules.circuitBreaker ? '熔断锁激活·排期已清空' : state.tutorInputs.scheduleLocked ? '已锁定·更新时保留' : '点击锁定排期'}
              >
                {state.tutorInputs.scheduleLocked || rules.circuitBreaker ? <Lock size={11} /> : <Unlock size={11} />}
                {rules.circuitBreaker ? '已熔断' : state.tutorInputs.scheduleLocked ? '已锁定' : '🔒 锁定当前主干排期'}
              </button>
              {state.tutorOutputs.sevenDayPlan && !streaming.sevenDayPlan && (
                <CopyButton text={state.tutorOutputs.sevenDayPlan} />
              )}
            </div>
          </div>
          {rules.circuitBreaker && !streaming.sevenDayPlan ? (
            <div className="py-4 text-center">
              <span className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded animate-pulse inline-block">
                [⚠️ 7天排期表被系统强制清空隔离]
              </span>
              <p className="text-[11px] text-ink-400 mt-2">未来 72 小时属于司法/人身绝对防御期，禁止任何前端形式的撩拨动作。</p>
            </div>
          ) : streaming.sevenDayPlan && !state.tutorOutputs.sevenDayPlan ? (
            <div className="space-y-2">
              <div className="skeleton-line w-full" />
              <div className="skeleton-line w-11/12" />
              <div className="skeleton-line w-4/5" />
            </div>
          ) : !state.tutorOutputs.sevenDayPlan ? (
            <div className="py-6 text-center">
              <p className="text-xs text-ink-400 leading-relaxed">
                点击左侧"更新此阶段方案"后，系统将根据当前羁绊、抓手与阶段生成定制化 7 天行动排期。
              </p>
            </div>
          ) : (
            <div className="text-sm leading-relaxed text-ink-200 whitespace-pre-wrap">
              {state.tutorOutputs.sevenDayPlan}
              {streaming.sevenDayPlan && <span className="inline-block w-1.5 h-4 bg-sky-500 ml-0.5 animate-pulse" />}
              {state.tutorInputs.scheduleLocked && !streaming.sevenDayPlan && (
                <div className="mt-2 text-[11px] text-blue-600 flex items-center gap-1">
                  <Lock size={10} /> 本排期已锁定，更新方案时将保留此版本
                </div>
              )}
            </div>
          )}
        </div>

        {(state.tutorOutputs.groupScript || streaming.groupScript) && (
          <StreamingCard
            title="导师立规矩与即时价值对冲补偿"
            icon={<MessageSquare size={16} />}
            content={state.tutorOutputs.groupScript}
            streaming={streaming.groupScript}
            accent="emerald"
          />
        )}

        {(state.tutorOutputs.proxyReplies || streaming.proxyReplies) && (
          <StreamingCard
            title="实时代聊聊天/复联申请决策伞"
            icon={<Umbrella size={16} />}
            content={state.tutorOutputs.proxyReplies}
            streaming={streaming.proxyReplies}
            accent="gold"
          />
        )}
      </div>

      <HistoryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        entries={historyEntries}
      />
    </div>
  );
}

function StreamingCard({
  title,
  icon,
  content,
  streaming,
  accent,
}: {
  title: string;
  icon: React.ReactNode;
  content: string;
  streaming?: boolean;
  accent: 'accent' | 'gold' | 'emerald' | 'sky' | 'red';
}) {
  const accentText: Record<string, string> = {
    accent: 'text-accent-600',
    gold: 'text-gold-600',
    emerald: 'text-emerald-600',
    sky: 'text-sky-600',
    red: 'text-red-600',
  };
  const accentBar: Record<string, string> = {
    accent: 'from-accent-500 to-accent-600',
    gold: 'from-gold-500 to-gold-600',
    emerald: 'from-emerald-500 to-emerald-600',
    sky: 'from-sky-500 to-sky-600',
    red: 'from-red-500 to-red-600',
  };

  return (
    <div className="glass-card p-4 space-y-2.5 animate-slide-up relative overflow-hidden">
      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${accentBar[accent]}`} />
      <div className="flex items-center justify-between pt-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={accentText[accent]}>{icon}</span>
          <span className="text-sm font-bold text-ink-100 truncate">{title}</span>
        </div>
        {content && !streaming && <CopyButton text={content} />}
      </div>
      {streaming && !content ? (
        <div className="space-y-2">
          <div className="skeleton-line w-full" />
          <div className="skeleton-line w-11/12" />
          <div className="skeleton-line w-4/5" />
        </div>
      ) : (
        <div className="text-sm leading-relaxed text-ink-200 whitespace-pre-wrap">
          {content}
          {streaming && <span className="inline-block w-1.5 h-4 bg-accent-500 ml-0.5 animate-pulse" />}
        </div>
      )}
    </div>
  );
}
