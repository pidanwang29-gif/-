import { useCallback, useState } from 'react';
import { FolderOpen, Save, Trash2, X } from 'lucide-react';
import { AppContext } from '../state';
import { CaseArchive, deleteCaseArchive, loadCaseArchives, saveCaseArchive } from '../case/CaseStorage';

export default function CaseActions({ ctx }: { ctx: AppContext }) {
  const [open, setOpen] = useState(false);
  const [archives, setArchives] = useState<CaseArchive[]>([]);
  const [saved, setSaved] = useState(false);
  const save = useCallback(() => {
    const name = window.prompt('请输入案件名称', `案件 ${new Date().toLocaleDateString('zh-CN')}`);
    if (name === null) return;
    saveCaseArchive(name, ctx.state);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }, [ctx.state]);
  const show = useCallback(() => { setArchives(loadCaseArchives()); setOpen(true); }, []);
  const clear = useCallback(() => {
    if (window.confirm('确定清空当前案件吗？已单独存档的案件和 API 设置不会删除。')) ctx.clearEntireCase();
  }, [ctx]);
  return (
    <>
      <div className="grid gap-1.5">
        <button type="button" onClick={save} className="btn-ghost w-full justify-start text-xs"><Save size={14} />{saved ? '已存档' : '存档当前案件'}</button>
        <button type="button" onClick={show} className="btn-ghost w-full justify-start text-xs"><FolderOpen size={14} />打开历史案件</button>
        <button type="button" onClick={clear} className="btn-ghost w-full justify-start text-xs text-red-600"><Trash2 size={14} />清空当前案件</button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-4 space-y-3 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-ink-100">打开案件</h3><button type="button" onClick={() => setOpen(false)}><X size={16} /></button></div>
            {!archives.length && <p className="text-xs text-ink-400 py-6 text-center">暂无案件存档</p>}
            {archives.map((archive) => (
              <div key={archive.id} className="flex items-center gap-2 border border-ink-700 rounded-lg p-3">
                <button type="button" className="flex-1 text-left" onClick={() => { ctx.loadEntireState(archive.state); setOpen(false); }}>
                  <p className="text-xs font-semibold text-ink-100">{archive.name}</p>
                  <p className="text-[10px] text-ink-500">{new Date(archive.savedAt).toLocaleString('zh-CN')}</p>
                </button>
                <button type="button" className="text-red-500" onClick={() => { deleteCaseArchive(archive.id); setArchives(loadCaseArchives()); }}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
