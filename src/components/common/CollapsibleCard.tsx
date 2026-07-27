import { ReactNode, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CollapsibleCardProps {
  title: ReactNode;
  children: ReactNode;
  defaultCollapsed?: boolean;
  className?: string;
  titleClassName?: string;
  contentClassName?: string;
  headerActions?: ReactNode;
}

export default function CollapsibleCard({
  title,
  children,
  defaultCollapsed = true,
  className = '',
  titleClassName = '',
  contentClassName = '',
  headerActions,
}: CollapsibleCardProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-expanded={!collapsed}
          className={`flex min-w-0 flex-1 items-center gap-2 text-left ${titleClassName}`}
        >
          <span className="shrink-0 text-ink-400" aria-hidden="true">
            {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
          </span>
          <span className="min-w-0 flex-1">{title}</span>
        </button>
        {headerActions && <div className="shrink-0">{headerActions}</div>}
      </div>
      {!collapsed && <div className={contentClassName}>{children}</div>}
    </div>
  );
}
