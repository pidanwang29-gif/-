import { Clock, X } from 'lucide-react';

export interface HistoryEntry {
  id: number;
  prefix: string;
  text: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  entries: HistoryEntry[];
}

export default function HistoryDrawer({ open, onClose, entries }: Props) {
  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      {/* Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-ink-900/95 backdrop-blur-xl border-r border-ink-700/60 shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-ink-700/60 flex items-center justify-between bg-ink-800/60">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-accent-400" />
            <span className="text-xs font-bold tracking-wider text-ink-100">历史关键交锋时间轴</span>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-ink-400 hover:text-ink-100 px-2 py-1 rounded bg-ink-700/40 border border-ink-700/60 transition-all"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto scrollbar-thin h-[calc(100%-60px)]">
          <div className="text-[10px] bg-ink-800/60 text-ink-400 p-2 rounded text-center border border-ink-700/60 mb-2">
            当前已交锋 {entries.length} 次 / 历史日志已智能压缩快照
          </div>
          {entries.length === 0 ? (
            <p className="text-xs text-ink-500 text-center py-4">暂无历史交锋记录</p>
          ) : (
            entries.map((log) => (
              <div
                key={log.id}
                className="p-3 bg-ink-800/60 rounded-lg border border-ink-700/50 text-xs leading-relaxed"
              >
                <span
                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${
                    log.prefix === '已翻篇'
                      ? 'bg-ink-700/60 text-ink-400'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {log.prefix}
                </span>
                <p className="mt-1 text-ink-200">{log.text}</p>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
