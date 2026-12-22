// Fold.tsx - a panel that opens and closes. Closed, it still shows its title and a short summary.

import { useState, type ReactNode } from 'react';

// Which panels are open. Kept while the page is open, so a new step, game or tab does not close them.
const openPanels = new Set<string>();

interface Props {
  id: string;
  title: string;
  hint?: string; // the short summary next to the title
  summary?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Fold({ id, title, hint, summary, className = 'panel', children }: Props) {
  const [open, setOpen] = useState(openPanels.has(id));
  return (
    <details
      className={`fold ${className}`}
      open={open}
      onToggle={(e) => {
        const next = e.currentTarget.open;
        if (next) openPanels.add(id);
        else openPanels.delete(id);
        setOpen(next);
      }}
    >
      <summary>
        {summary ?? (
          <>
            <h2>{title}</h2>
            {hint && <span className="muted small">{hint}</span>}
          </>
        )}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
