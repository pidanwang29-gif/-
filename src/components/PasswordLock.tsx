import { useState, useCallback, FormEvent } from 'react';
import { Lock, Heart, ShieldCheck } from 'lucide-react';

const PASSWORD = 'LoveEngine2026';
const STORAGE_KEY = 'loveengine_unlocked_v1';

export function isUnlocked(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function lockApp(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export default function PasswordLock({ onUnlock }: { onUnlock: () => void }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (input === PASSWORD) {
        try {
          sessionStorage.setItem(STORAGE_KEY, 'true');
        } catch {
          // ignore
        }
        onUnlock();
      } else {
        setError(true);
        setAttempts((a) => a + 1);
        setInput('');
      }
    },
    [input, onUnlock]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/95 backdrop-blur-xl animate-fade-in">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl animate-pulse-soft" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gold-500/5 rounded-full blur-3xl animate-pulse-soft" />
      </div>

      <div className="relative w-full max-w-md mx-4">
        <div className="glass-panel p-8 space-y-6 animate-slide-up">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-50 to-amber-50 border border-accent-200 flex items-center justify-center shadow-glow-accent">
                <Heart className="text-accent-600" size={36} fill="currentColor" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white border border-ink-600 flex items-center justify-center">
                <Lock className="text-gold-600" size={14} />
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-ink-100 tracking-tight">LoveEngine</h1>
              <p className="text-sm text-ink-400 mt-1">情感挽回转化工作台 · 授权访问</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="premium-label flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-gold-600" />
                访问密码
              </label>
              <input
                type="password"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setError(false);
                }}
                placeholder="请输入访问密码"
                autoFocus
                className={`premium-input text-center tracking-widest ${
                  error ? 'border-red-400 ring-1 ring-red-300' : ''
                }`}
              />
              {error && (
                <p className="text-xs text-red-600 mt-2 animate-slide-down">
                  密码错误，请重试{attempts > 2 ? `（已尝试 ${attempts} 次）` : ''}
                </p>
              )}
            </div>

            <button type="submit" className="btn-primary w-full" disabled={!input}>
              <Lock size={15} />
              解锁工作台
            </button>
          </form>

          <p className="text-center text-xs text-ink-400">
            仅限授权人员使用 · 所有数据本地加密存储
          </p>
        </div>
      </div>
    </div>
  );
}
