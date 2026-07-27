import { useCallback, useMemo, useRef, useState } from 'react';
import { TrendingUp, Zap, DollarSign, AlertTriangle, Shield, Timer, Lock, Activity } from 'lucide-react';
import { AppContext } from '../state';
import { generateUpgrade } from '../generate';
import { evaluateRules } from '../rules';
import { UPGRADE_TRIGGERS } from '../types';
import { OutputCard, EmptyState, ErrorBanner } from './ui';

interface Props {
  ctx: AppContext;
  fullLifecycleRunning: boolean;
}

export default function UpgradeTab({ ctx, fullLifecycleRunning }: Props) {
  const { state, setUpgradeInputs } = ctx;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [streaming, setStreaming] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  const rules = useMemo(() => evaluateRules(state), [state]);

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setError('');
    abortRef.current = new AbortController();
    setStreaming({ valueScript: true, crisisScript: true });
    try {
      await generateUpgrade(ctx, abortRef.current.signal);
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败，请检查 API Key 和网络。');
    } finally {
      setStreaming({ valueScript: false, crisisScript: false });
      setLoading(false);
    }
  }, [ctx]);

  const hasOutput = state.upgradeOutputs.valueScript || state.upgradeOutputs.crisisScript;

  return (
    <div className="grid lg:grid-cols-2 gap-4 h-full">
      {/* Left Column - Inputs */}
      <div className="glass-panel p-4 overflow-y-auto scrollbar-thin pr-2 space-y-4 h-[calc(100vh-140px)]">
        <div className="glass-card p-4 space-y-3">
          <h2 className="section-title">
            <TrendingUp size={15} className="text-gold-600" />
            升级套餐·触发场景
          </h2>

          <div>
            <label className="premium-label text-[11px]">升级导火索</label>
            <select
              value={state.upgradeInputs.trigger}
              onChange={(e) => setUpgradeInputs({ trigger: e.target.value })}
              className="premium-input cursor-pointer text-xs"
            >
              <option value="">— 选择一个触发场景 —</option>
              {Object.entries(UPGRADE_TRIGGERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {k}. {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="premium-label text-[11px]">
              学员反水/质疑话术复制粘贴流（风控触发器）
            </label>
            <textarea
              value={state.upgradeInputs.resistanceLog}
              onChange={(e) => setUpgradeInputs({ resistanceLog: e.target.value })}
              placeholder="测试输入：我觉得你们机构就是故意拖延时间割我韭菜..."
              rows={4}
              className="premium-input resize-y text-xs"
            />
            <p className="text-[10px] text-ink-500 mt-1 leading-relaxed">
              当检测到"割韭菜""拖延时间""骗人"等关键词时，系统自动激活反反水防御矩阵。
            </p>
          </div>

          {/* Counter-Sales Shield Alert */}
          {rules.counterSales && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 text-xs leading-relaxed animate-slide-down">
              <Shield size={14} className="shrink-0 mt-0.5" />
              <span>
                🛡️ 降维极速逼单盾全面升空。检测到客户反水/质疑信号，系统已激活反反水防御矩阵。生成的话术将包含"主动剥夺服务"逼单模式。
              </span>
            </div>
          )}

          {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}

          <button
            onClick={handleGenerate}
            disabled={loading || fullLifecycleRunning || !state.upgradeInputs.trigger}
            className="btn-gold w-full text-sm"
          >
            <Zap size={15} />
            {loading ? '生成中...' : '⚡ 更新此阶段方案'}
          </button>
        </div>

        {/* Upgrade Interception Countdown & Anti-Defection Lock Card */}
        <div className="glass-card p-4 space-y-3 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-blue-500 to-blue-600" />
          <div className="flex items-center gap-2 pt-0.5">
            <Timer size={16} className="text-blue-600" />
            <span className="text-sm font-bold text-ink-100">升级公关实时拦截倒计时与防反水锁定</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-3 space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-blue-600 font-bold flex items-center gap-1">
                <Activity size={10} /> 当前触发节点
              </p>
              <p className="text-xs font-semibold text-ink-100 leading-snug">
                {state.upgradeInputs.trigger
                  ? `${state.upgradeInputs.trigger}. ${UPGRADE_TRIGGERS[state.upgradeInputs.trigger]}`
                  : '尚未选择触发场景'}
              </p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-amber-700 font-bold flex items-center gap-1">
                <Timer size={10} /> 建议介入窗口
              </p>
              <p className="text-xs font-semibold text-ink-100 leading-snug">
                {state.upgradeInputs.trigger === 'A' ? '服务到期前 48 小时内' : state.upgradeInputs.trigger === 'B' ? '确认新欢 24 小时内' : state.upgradeInputs.trigger === 'C' ? '见面前 72 小时内' : '选择触发场景后显示'}
              </p>
            </div>
          </div>

          <div className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-semibold ${
            rules.counterSales
              ? 'bg-blue-600 border-blue-600 text-white'
              : rules.circuitBreaker
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-ink-750 border-ink-600 text-ink-300'
          }`}>
            <Lock size={13} className="shrink-0" />
            <span>
              {rules.circuitBreaker
                ? '熔断锁激活·升级动作全面冻结'
                : rules.counterSales
                  ? '防反水锁定中·反反水防御矩阵已升空'
                  : '防反水盾待机·未检测到质疑信号'}
            </span>
          </div>

          <div className="space-y-1.5">
            {[
              { label: '价值重塑话术', ready: !!state.upgradeOutputs.valueScript },
              { label: '危机加码公关脚本', ready: !!state.upgradeOutputs.crisisScript },
              { label: '反反水防御矩阵', ready: rules.counterSales },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${item.ready ? 'bg-emerald-500' : 'bg-ink-500'}`} />
                <span className={item.ready ? 'text-ink-200' : 'text-ink-400'}>{item.label}</span>
                <span className={`ml-auto text-[10px] font-bold ${item.ready ? 'text-emerald-600' : 'text-ink-400'}`}>
                  {item.ready ? '就绪' : '待激活'}
                </span>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-ink-400 leading-relaxed">
            本卡片实时反映升级公关的准备状态。当学员出现质疑或反水信号时，防反水盾自动升空，锁定续费逼单话术框架。
          </p>
        </div>
      </div>

      {/* Right Column - Outputs */}
      <div className="space-y-3 overflow-y-auto scrollbar-thin pr-2 h-[calc(100vh-140px)]">
        {!hasOutput && !loading && !streaming.valueScript && (
          <div className="glass-panel">
            <EmptyState
              icon={<TrendingUp size={40} />}
              text="选择升级触发场景后，点击生成获取价值重塑与公关脚本。"
            />
          </div>
        )}

        {(state.upgradeOutputs.valueScript || streaming.valueScript) && (
          <OutputCard
            title="高溢价升级：价值重塑勾子话术"
            icon={<DollarSign size={16} />}
            content={state.upgradeOutputs.valueScript}
            streaming={streaming.valueScript}
            accent="gold"
            defaultCollapsed={false}
          />
        )}

        {(state.upgradeOutputs.crisisScript || streaming.crisisScript) && (
          <OutputCard
            title="突发危机节点紧急加码公关脚本"
            icon={<AlertTriangle size={16} />}
            content={state.upgradeOutputs.crisisScript}
            streaming={streaming.crisisScript}
            accent="red"
            badge={rules.counterSales ? '反反水模式' : '可直接复制'}
            defaultCollapsed={false}
          />
        )}
      </div>
    </div>
  );
}
