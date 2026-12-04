import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}

/** Panel compacto; en móvil funciona como desplegable (<details>). */
export function Panel({ title, badge, children, className = '', defaultOpen = true }: PanelProps) {
  const open = defaultOpen && (typeof window === 'undefined' || window.innerWidth > 900);
  return (
    <details className={`panel ${className}`} open={open}>
      <summary>
        <span className="panel-title">{title}</span>
        {badge}
      </summary>
      <div className="panel-body">{children}</div>
    </details>
  );
}

export function DemoBadge({ text = 'DEMO' }: { text?: string }) {
  return <span className="demo-badge" title="Datos simulados — no son producción">{text}</span>;
}

export function Tag({ children, tone = 'muted' }: { children: ReactNode; tone?: 'ok' | 'warn' | 'err' | 'info' | 'muted' | 'violet' }) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}
