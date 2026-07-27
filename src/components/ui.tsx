import { useState, useCallback } from 'react';
import { Check, Copy } from 'lucide-react';
import CollapsibleCard from './common/CollapsibleCard';

export function CopyButton({ text, label = '复制' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
  }, [text]);

  return (
    <button onClick={handleCopy} className="copy-btn" type="button">
      {copied ? (
        <>
          <Check size={13} className="text-emerald-600" />
          <span className="text-emerald-600">已复制</span>
        </>
      ) : (
        <>
          <Copy size={13} />
          {label}
        </>
      )}
    </button>
  );
}

type Accent = 'accent' | 'gold' | 'emerald' | 'sky' | 'red';

const ACCENT_TEXT: Record<Accent, string> = {
  accent: 'text-accent-600',
  gold: 'text-gold-600',
  emerald: 'text-emerald-600',
  sky: 'text-sky-600',
  red: 'text-red-600',
};

const ACCENT_BORDER: Record<Accent, string> = {
  accent: 'hover:border-accent-500/40',
  gold: 'hover:border-gold-500/40',
  emerald: 'hover:border-emerald-500/40',
  sky: 'hover:border-sky-500/40',
  red: 'hover:border-red-500/40',
};

const ACCENT_BAR: Record<Accent, string> = {
  accent: 'from-accent-500 to-accent-600',
  gold: 'from-gold-500 to-gold-600',
  emerald: 'from-emerald-500 to-emerald-600',
  sky: 'from-sky-500 to-sky-600',
  red: 'from-red-500 to-red-600',
};

export function OutputCard({
  title,
  icon,
  content,
  streaming,
  accent = 'accent',
  badge,
  defaultCollapsed = true,
}: {
  title: string;
  icon: React.ReactNode;
  content?: string;
  streaming?: boolean;
  accent?: Accent;
  badge?: string;
  defaultCollapsed?: boolean;
}) {
  const hasContent = content && content.length > 0;

  return (
    <CollapsibleCard
      defaultCollapsed={streaming ? false : defaultCollapsed}
      className={`glass-card p-4 animate-slide-up ${ACCENT_BORDER[accent]} relative overflow-hidden`}
      titleClassName="pt-0.5"
      contentClassName="pt-2.5"
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className={ACCENT_TEXT[accent]}>{icon}</span>
          <span className="truncate text-sm font-bold text-ink-100">{title}</span>
          {badge && (
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-ink-700/60 text-ink-400 font-semibold">
              {badge}
            </span>
          )}
        </span>
      }
      headerActions={hasContent && !streaming ? <CopyButton text={content} /> : undefined}
    >
      <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${ACCENT_BAR[accent]}`} />
      {streaming && !hasContent ? (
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
    </CollapsibleCard>
  );
}

export function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="text-ink-400 mb-3 animate-pulse-soft">{icon}</div>
      <p className="text-sm text-ink-400">{text}</p>
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm animate-slide-down">
      <span className="flex-1 leading-relaxed">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-500 hover:text-red-700 shrink-0">
          ✕
        </button>
      )}
    </div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="section-title text-ink-300 mb-3">{children}</div>;
}

// Renders AI text with bold 【】 terms highlighted
export function RichText({ text }: { text: string }) {
  if (!text) return null;
  const parts = text.split(/(【[^】]+】)/g);
  return (
    <div className="text-sm leading-relaxed text-ink-200 whitespace-pre-wrap">
      {parts.map((p, i) =>
        p.startsWith('【') && p.endsWith('】') ? (
          <span key={i} className="font-bold text-ink-100">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </div>
  );
}
