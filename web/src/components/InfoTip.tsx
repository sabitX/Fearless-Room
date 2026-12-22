// InfoTip.tsx - a part of the page that explains itself when clicked: a button that opens a small description.
// It uses the browser's popover layer, so it is never cut off by a strip that hides overflow (the header tiles),
// and the browser closes it with Esc or a click elsewhere. It is placed under the button, inside the screen.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface Props {
  className: string; // the look of the button (a tile, a step, a status chip...)
  label: ReactNode; // what the button shows
  title: string; // the description's heading
  children: ReactNode; // the description
  action?: { text: string; onClick: () => void }; // one optional next step, e.g. Open the draft room
  ariaLabel?: string; // when the label alone does not say enough
}

const GAP = 8;
const EDGE = 8;

export function InfoTip({ className, label, title, children, action, ariaLabel }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const element = tip.current;
    if (!element) return;
    const place = () => {
      const anchor = button.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const left = Math.min(Math.max(EDGE, anchor.left), window.innerWidth - width - EDGE);
      const below = anchor.bottom + GAP;
      const top = below + height > window.innerHeight - EDGE ? Math.max(EDGE, anchor.top - GAP - height) : below;
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
    };
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === 'open';
      setOpen(isOpen);
      if (isOpen) place();
    };
    // Place it before it shows too, so it never flashes in the middle of the screen.
    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') requestAnimationFrame(place);
    };
    const close = () => element.matches(':popover-open') && element.hidePopover();
    element.addEventListener('beforetoggle', onBeforeToggle);
    element.addEventListener('toggle', onToggle);
    window.addEventListener('scroll', close, { passive: true });
    window.addEventListener('resize', close);
    return () => {
      element.removeEventListener('beforetoggle', onBeforeToggle);
      element.removeEventListener('toggle', onToggle);
      window.removeEventListener('scroll', close);
      window.removeEventListener('resize', close);
    };
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`tip-btn ${className}`}
        popoverTarget={id}
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        {label}
      </button>
      <div ref={tip} id={id} popover="auto" className="tip" role="dialog" aria-label={title}>
        <p className="tip-title">{title}</p>
        <div className="tip-text">{children}</div>
        {action && (
          <button
            type="button"
            className="btn btn-amber btn-sm tip-action"
            onClick={() => {
              tip.current?.hidePopover();
              action.onClick();
            }}
          >
            {action.text}
          </button>
        )}
      </div>
    </>
  );
}
