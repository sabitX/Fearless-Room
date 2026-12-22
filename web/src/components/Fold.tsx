// Fold.tsx - a panel that opens and closes. Closed, it still shows its title and a one-line summary.

import { useState, type ReactNode } from 'react';

// Which panels the coach opened or closed. Kept while the page is open, so a new step, game or tab does not change them.
const openPanels = new Set<string>();
const closedPanels = new Set<string>();

interface Props {
  id: string;
  title: string;
  hint?: string; // the short summary next to the title
  summary?: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  headingLevel?: 2 | 3;
  children: ReactNode;
}

export function Fold({ id, title, hint, summary, className = 'panel', defaultOpen = false, headingLevel = 2, children }: Props) {
  const [open, setOpen] = useState(openPanels.has(id) || (defaultOpen && !closedPanels.has(id)));
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <details
      className={`fold ${className}`}
      open={open}
      onToggle={(e) => {
        const next = e.currentTarget.open;
        if (next) {
          openPanels.add(id);
          closedPanels.delete(id);
        } else {
          openPanels.delete(id);
          closedPanels.add(id);
        }
        setOpen(next);
      }}
    >
      <summary>
        {summary ?? (
          <>
            <Heading>{title}</Heading>
            {hint && <span className="fold-hint">{hint}</span>}
          </>
        )}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
