import { useCallback, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Target,
  MessageSquare,
  CalendarDays,
  Zap,
  Info,
  Lock,
  AlertTriangle,
  Siren,
  Loader2,
  Clock,
  Send,
  Smartphone,
  ArrowLeft,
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
import TutorChat from './TutorChat';
import CollapsibleCard from './common/CollapsibleCard';

interface Props {
  ctx: AppContext;
  fullLifecycleRunning: boolean;
}

export default function TutorTab({ ctx, fullLifecycleRunning }: Props) {
  const { state, setTutorInputs } = ctx;
  const [loading, setLoading] = useState(false);
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [error, setError] = useState('');
  const [streaming, setStreaming] = useState<Record<string, boolean>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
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
    setStreaming({ tacticalPlan: true });
    try {
      await generateTutor(ctx, abortRef.current.signal);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败，请检查 API Key 和网络。');
    } finally {
      setStreaming({ tacticalPlan: false });
      setLoading(false);
    }
  }, [ctx]);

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

  const hasOutput = Boolean(state.tacticalPlan);

  if (chatOpen) {
    return (
      <div className="h-full space-y-3 overflow-hidden">
        <button type="button" onClick={() => setChatOpen(false)} className="btn-ghost text-xs">
          <ArrowLeft size={14} /> 返回导师交付工作台
        </button>
        <div className="h-[calc(100%-44px)]">
          <TutorChat ctx={ctx} />
        </div>
      </div>
    );
  }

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

        <button type="button" onClick={() => setChatOpen(true)} className="btn-gold w-full text-sm">
          <Smartphone size={15} /> 进入导师陪跑手机
        </button>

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
        {!hasOutput && !loading && !streaming.tacticalPlan && !state.tutorOutputs.emergencyScript && (
          <div className="glass-panel">
            <EmptyState
              icon={<GraduationCap size={40} />}
              text="录入实战操盘线索后，点击生成获取大师级交付方案。"
            />
          </div>
        )}

        {/* Emergency Script */}
        {state.tutorOutputs.emergencyScript && (
          <CollapsibleCard
            defaultCollapsed={false}
            className="relative overflow-hidden rounded-xl border border-red-200 bg-red-50 p-4 animate-slide-up shadow-sm"
            titleClassName="pt-0.5 text-sm font-bold text-red-700"
            contentClassName="pt-2.5"
            title={<span className="flex items-center gap-2"><Siren size={16} />⚠️ 紧急擦屁股方案</span>}
            headerActions={<CopyButton text={state.tutorOutputs.emergencyScript} />}
          >
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 via-red-600 to-red-500" />
            <div className="text-sm leading-relaxed text-ink-100 whitespace-pre-wrap">
              {state.tutorOutputs.emergencyScript}
            </div>
          </CollapsibleCard>
        )}

        {streaming.tacticalPlan && !state.tacticalPlan && (
          <div className="glass-panel p-5 space-y-3">
            <div className="skeleton-line w-full" />
            <div className="skeleton-line w-11/12" />
            <div className="skeleton-line w-4/5" />
          </div>
        )}

        {state.tacticalPlan && (
          <>
            <CollapsibleCard
              title={<span className="section-title"><Target size={16} className="text-gold-600" />战略报告</span>}
              className="glass-card p-4 border-amber-200"
              contentClassName="space-y-3 pt-3"
            >
              <div className="grid gap-2 sm:grid-cols-2 text-sm text-ink-100">
                <p><span className="font-semibold">当前关系判断：</span>{state.tacticalPlan.strategyReport.relationshipAssessment || '暂无'}</p>
                <p><span className="font-semibold">当前局势：</span>{state.tacticalPlan.strategyReport.currentSituation || '暂无'}</p>
                <p><span className="font-semibold">当前阶段：</span>{state.tacticalPlan.strategyReport.currentPhase}</p>
                <p><span className="font-semibold">关系阶段：</span>{state.tacticalPlan.strategyReport.currentRelationshipStage || state.tacticalPlan.strategyReport.currentPhase}</p>
                <p><span className="font-semibold">阶段目标：</span>{state.tacticalPlan.strategyReport.stageGoal || state.tacticalPlan.executionPlan.strategicGoal || '暂无'}</p>
                <p><span className="font-semibold">核心矛盾：</span>{state.tacticalPlan.strategyReport.coreProblem || '暂无'}</p>
                <p><span className="font-semibold">战略选择：</span>{state.tacticalPlan.strategyReport.selectedStrategy}</p>
              </div>
              <p className="text-sm leading-relaxed text-ink-200"><span className="font-semibold">判断依据：</span>{state.tacticalPlan.strategyReport.strategyReason}</p>
              <p className="text-sm leading-relaxed text-ink-200"><span className="font-semibold">阶段原因：</span>{state.tacticalPlan.strategyReport.stageReason || state.tacticalPlan.strategyReport.strategyReason || '暂无'}</p>
              <p className="text-sm leading-relaxed text-emerald-700"><span className="font-semibold">支持证据：</span>{state.tacticalPlan.strategyReport.supportingEvidence.join('；') || '暂无'}</p>
              <p className="text-sm leading-relaxed text-amber-700"><span className="font-semibold">反向证据：</span>{state.tacticalPlan.strategyReport.contradictingEvidence.join('；') || '暂无'}</p>
              <p className="text-sm leading-relaxed text-red-700"><span className="font-semibold">风险：</span>{state.tacticalPlan.strategyReport.risks.join('；') || '暂无'}</p>
              <p className="text-sm leading-relaxed text-ink-400"><span className="font-semibold">不确定因素：</span>{state.tacticalPlan.strategyReport.uncertainFactors.join('；') || '暂无'}</p>
              {(state.tacticalPlan.strategyReport.recoveryRoadmap?.length ?? 0) > 0 && (
                <div className="space-y-2 rounded-lg border border-amber-100 bg-amber-50 p-3">
                  <p className="text-sm font-semibold text-amber-800">挽回路线规划</p>
                  {state.tacticalPlan.strategyReport.recoveryRoadmap.map((stage, index) => (
                    <div key={`${stage.name}_${index}`} className="text-sm leading-relaxed text-ink-200">
                      <p className="font-semibold">阶段{index + 1}：{stage.name}</p>
                      <p>目标：{stage.goal || '暂无'}</p>
                      <p>进入条件：{stage.entryConditions.join('；') || '暂无'}</p>
                      <p>退出条件：{stage.exitConditions.join('；') || '暂无'}</p>
                    </div>
                  ))}
                </div>
              )}
            </CollapsibleCard>

            <CollapsibleCard
              title={<span className="section-title"><CalendarDays size={16} className="text-sky-600" />执行计划</span>}
              className="glass-card p-4 border-sky-200"
              contentClassName="space-y-3 pt-3"
            >
              <div className="grid gap-2 sm:grid-cols-2 text-sm text-ink-100">
                <p><span className="font-semibold">阶段窗口：</span>{state.tacticalPlan.executionPlan.phaseWindow || '暂无'}</p>
                <p><span className="font-semibold">战略目标：</span>{state.tacticalPlan.executionPlan.strategicGoal || '暂无'}</p>
                <p><span className="font-semibold">进入条件：</span>{state.tacticalPlan.executionPlan.entryConditions.join('；') || '暂无'}</p>
                <p><span className="font-semibold">转换条件：</span>{state.tacticalPlan.executionPlan.exitConditions.join('；') || '暂无'}</p>
                <p><span className="font-semibold">正向指标：</span>{state.tacticalPlan.executionPlan.progressIndicators?.positive.join('；') || '暂无'}</p>
                <p><span className="font-semibold">负向指标：</span>{state.tacticalPlan.executionPlan.progressIndicators?.negative.join('；') || '暂无'}</p>
              </div>
              <div className="space-y-2">
                {state.tacticalPlan.executionPlan.dayPlan.map((day) => (
                  <div key={day.day} className="rounded-lg border border-sky-100 bg-sky-50 p-3 text-sm text-ink-100">
                    <p className="font-bold text-sky-700">{day.day} · {day.objective}</p>
                    <p className="mt-1">动作：{day.action || '暂无'}</p>
                    <p className="mt-1">客户动作：{day.clientActions?.join('；') || '暂无'}</p>
                    <p className="mt-1">导师动作：{day.tutorActions?.join('；') || '暂无'}</p>
                    <p className="mt-1 text-emerald-700">观察指标：{day.observationIndicators?.join('；') || '暂无'}</p>
                    <p className="mt-1 text-red-700">限制：{day.restrictions.join('；') || '暂无'}</p>
                    <p className="mt-1 text-ink-400">预期：{day.expectedOutcome || '暂无'}</p>
                  </div>
                ))}
              </div>
            </CollapsibleCard>

            <CollapsibleCard
              title={<span className="section-title"><MessageSquare size={16} className="text-emerald-600" />沟通执行</span>}
              className="glass-card p-4 border-emerald-200"
              contentClassName="space-y-3 pt-3"
            >
              <p className="text-sm text-ink-100"><span className="font-semibold">聊天原则：</span>{state.tacticalPlan.communicationGuide.communicationPrinciples.join('；') || '暂无'}</p>
              <p className="text-sm text-ink-100"><span className="font-semibold">回复方向：</span>{state.tacticalPlan.communicationGuide.replyDirection.join('；') || '暂无'}</p>
              <p className="text-sm text-ink-100"><span className="font-semibold">情绪边界：</span>{state.tacticalPlan.communicationGuide.emotionalBoundary.join('；') || '暂无'}</p>
              <p className="text-sm text-red-700"><span className="font-semibold">禁止表达：</span>{state.tacticalPlan.communicationGuide.prohibitedReplies.join('；') || '暂无'}</p>
              <div className="space-y-2">
                {state.tacticalPlan.communicationGuide.scenarioHandling.map((item, index) => (
                  <div key={`${item.scenario}_${index}`} className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm">
                    <p className="font-semibold text-emerald-700">{item.scenario || '场景处理'}</p>
                    <p className="mt-1 text-ink-100">{item.guidance}</p>
                  </div>
                ))}
              </div>
            </CollapsibleCard>
          </>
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
