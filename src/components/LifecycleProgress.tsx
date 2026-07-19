import { Check, Loader2, AlertCircle, X } from 'lucide-react';
import { StageStatus } from '../generate';

interface Props {
  stages: StageStatus[];
  active: boolean;
  onDismiss: () => void;
}

export default function LifecycleProgress({ stages, active, onDismiss }: Props) {
  if (!active && stages.length === 0) return null;

  const done = stages.filter((s) => s.status === 'done').length;
  const total = stages.length;
  const pct = total > 0 ? (done / total) * 100 : 0;
  const hasError = stages.some((s) => s.status === 'error');
  const allDone = done === total && total > 0;

  return (
    <div className="fixed bottom-5 right-5 z-40 w-80 max-w-[calc(100vw-2.5rem)] animate-slide-up">
      <div className="glass-panel p-4 space-y-3 shadow-glow-accent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {allDone ? (
              <Check size={16} className="text-emerald-600" />
            ) : hasError ? (
              <AlertCircle size={16} className="text-red-600" />
            ) : (
              <Loader2 size={16} className="text-accent-600 animate-spin" />
            )}
            <span className="text-sm font-bold text-ink-100">
              {allDone ? '全流程生成完成' : hasError ? '生成中断' : '全流程一键诊断中'}
            </span>
          </div>
          <button
            onClick={onDismiss}
            className="text-ink-400 hover:text-ink-200 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 rounded-full bg-ink-700/60 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-accent-500 to-gold-500 transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Step list */}
        <div className="space-y-1.5">
          {stages.map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-xs">
              <span className="shrink-0">
                {s.status === 'done' ? (
                  <Check size={13} className="text-emerald-600" />
                ) : s.status === 'running' ? (
                  <Loader2 size={13} className="text-accent-600 animate-spin" />
                ) : s.status === 'error' ? (
                  <AlertCircle size={13} className="text-red-600" />
                ) : (
                  <span className="inline-block w-3 h-3 rounded-full border border-ink-600" />
                )}
              </span>
              <span
                className={`flex-1 truncate ${
                  s.status === 'pending' ? 'text-ink-400' : 'text-ink-200'
                }`}
              >
                {s.label}
                {s.status === 'running' && ' · 生成中...'}
                {s.status === 'done' && ' · 完成'}
                {s.status === 'error' && ` · 失败`}
              </span>
            </div>
          ))}
        </div>

        {hasError && (
          <p className="text-[11px] text-red-600 leading-relaxed">
            部分阶段生成失败，可点击对应 Tab 的"更新此阶段方案"按钮重试。
          </p>
        )}
      </div>
    </div>
  );
}
