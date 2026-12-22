// Tour.tsx - "New here?": a short guided tour of the app for a coach (or a judge) who opens it cold.
// Each step opens a page, lights up one part of it and explains it in a sentence or two.
// It is a modal dialog, so the page behind cannot be clicked, Tab stays in the card and Esc closes it.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type TourPage = 'home' | 'tendencies' | 'planner' | 'bans' | 'mirror' | 'brief';

interface Step {
  page: TourPage;
  targets: string[]; // the first one that is visible is lit up; none = a card in the middle
  title: string;
  text: string;
}

const TOUR_STEPS: Step[] = [
  {
    page: 'home',
    targets: [],
    title: 'Welcome to Fearless Room',
    text: 'In a Fearless series, a champion picked in one game is locked for both teams for the rest of the series. By Game 4, 30 champions are gone. This one-minute tour shows how the app helps you plan for that.',
  },
  {
    page: 'home',
    targets: ['.board'],
    title: 'The problem, on one board',
    text: 'Every champion is a tile. As the example series plays from Game 1 to Game 4, picked champions turn into locked tiles, and the choices left for both teams shrink.',
  },
  {
    page: 'tendencies',
    targets: ['.phase-grid'],
    title: 'Opponent tendencies',
    text: 'What the opponent picks and bans in each part of the draft. Every number shows the games behind it, for example 7 of 10, so you know how much to trust it.',
  },
  {
    page: 'planner',
    targets: ['.controls', '.settings-toggle'],
    title: 'Choose the teams',
    text: 'Pick your team, the opponent and how many of their recent games to use. Every planning page uses these settings.',
  },
  {
    page: 'planner',
    targets: ['.draft-main'],
    title: 'The draft room',
    text: 'Blue side, the champion pool and red side, for every game of the series. Striped tiles are locked by Fearless. Type a name and press Enter to choose a champion.',
  },
  {
    page: 'planner',
    targets: ['.lock-bar'],
    title: 'Lock in with a hold',
    text: 'Hold the button, or the Enter key, until the ring fills. A quick click never locks, so a mis-click cannot cost you a ban. Undo goes back one step.',
  },
  {
    page: 'planner',
    targets: ['.ban-plan', '.draft-lower'],
    title: 'Your ban plan',
    text: 'Your ban order for this game. Drag a row to change it. Open "Why this order" to see the numbers behind each ban. "We play it too" marks a champion your own team plays: picking it may beat banning it.',
  },
  {
    page: 'bans',
    targets: ['.ban-now'],
    title: 'Ban suggestions',
    text: 'Five bans for the next game, each with its reason. Champions already locked by Fearless are never suggested, because that ban would be wasted.',
  },
  {
    page: 'mirror',
    targets: ['.big-stats'],
    title: 'Mirror',
    text: 'The same score turned on your own team: how easy are your picks to predict? Predictable is not always bad, but it is good to know.',
  },
  {
    page: 'brief',
    targets: ['.brief'],
    title: 'Pre-match brief',
    text: 'One A4 page for your players: tendencies, the ban plan for each game, locked champions and space for notes. Print it or save it as a PDF.',
  },
  {
    page: 'planner',
    targets: ['.md-control', '.settings-toggle'],
    title: 'Match data',
    text: 'Shows which match data is in use and how new it is. Load the real GRID data here in one click, from the official hackathon repository. It is read in your browser and never uploaded.',
  },
  {
    page: 'home',
    targets: [],
    title: "You're ready",
    text: 'Open See an example series, or the Draft room to plan your own. Click any tile, step or count to see what it means. Help in the footer answers common questions, and New here? in the menu replays this tour.',
  },
];

interface Props {
  step: number;
  page: string; // the page open now
  onStep: (step: number) => void;
  onClose: () => void;
  goTo: (page: TourPage) => void;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6; // space around the lit-up part
const GAP = 14; // space between the lit-up part and the card
const EDGE = 12; // space to the screen edge

/** The first target that is on screen (visible), or null. */
function findTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const found = [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.getClientRects().length > 0);
    if (found) return found;
  }
  return null;
}

export function Tour({ step, page, onStep, onClose, goTo }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLElement | null>(null);
  // A new object on every measure, so the card is placed again even when there is still no hole.
  const [place, setPlace] = useState<{ hole: Box | null }>({ hole: null });
  const hole = place.hole;
  const wantFocus = useRef(false);
  const current = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;
  // Read inside the step effect without restarting it.
  const pageNow = useRef(page);
  const go = useRef(goTo);
  useEffect(() => {
    pageNow.current = page;
    go.current = goTo;
  });

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  /** Measure the lit-up part again (after scrolling or resizing). */
  const measure = useCallback(() => {
    const el = target.current;
    if (!el) {
      setPlace({ hole: null });
      return;
    }
    const r = el.getBoundingClientRect();
    const top = Math.max(EDGE, r.top - PAD);
    const left = Math.max(EDGE, r.left - PAD);
    const bottom = Math.min(window.innerHeight - EDGE, r.bottom + PAD);
    const right = Math.min(window.innerWidth - EDGE, r.right + PAD);
    setPlace({ hole: { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) } });
  }, []);

  // A new step: open its page, wait for the part to appear, bring it into view and light it up.
  useEffect(() => {
    let frame = 0;
    let tries = 0;
    target.current = null;
    card.current?.classList.remove('placed');
    go.current(current.page);
    const look = () => {
      // Wait until the step's page is shown (some parts, like the settings row, are on several pages)
      // and its part is there (the page may still be loading).
      const ready = pageNow.current === current.page;
      const el = ready && current.targets.length ? findTarget(current.targets) : null;
      if ((!ready || (!el && current.targets.length)) && tries++ < 90) {
        frame = requestAnimationFrame(look);
        return;
      }
      if (el) {
        const tall = el.getBoundingClientRect().height > window.innerHeight * 0.6;
        el.scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'instant' });
        if (tall) window.scrollBy(0, -80);
      } else {
        window.scrollTo(0, 0);
      }
      target.current = el;
      wantFocus.current = true;
      measure();
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [step, current, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, [measure]);

  // Place the card next to the lit-up part: below it, else above, else to its right or left, else in a corner.
  // Written straight to the card, as it depends on the card's own measured size.
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let top = Math.max(EDGE, (vh - h) / 2);
    let left = Math.max(EDGE, (vw - w) / 2);
    if (hole) {
      const below = hole.top + hole.height + GAP;
      const above = hole.top - GAP - h;
      const right = hole.left + hole.width + GAP;
      const leftOf = hole.left - GAP - w;
      const sideTop = Math.min(Math.max(EDGE, hole.top), vh - h - EDGE);
      if (below + h <= vh - EDGE || above >= EDGE) {
        left = Math.min(Math.max(EDGE, hole.left), vw - w - EDGE);
        top = below + h <= vh - EDGE ? below : above;
      } else if (right + w <= vw - EDGE) {
        [left, top] = [right, sideTop];
      } else if (leftOf >= EDGE) {
        [left, top] = [leftOf, sideTop];
      } else {
        // The part fills the screen: the card goes in the bottom right corner, over it.
        [left, top] = [vw - w - EDGE - 12, vh - h - EDGE - 12];
      }
    }
    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
    el.classList.add('placed');
    if (wantFocus.current) {
      wantFocus.current = false;
      next.current?.focus();
    }
  }, [place, hole]);

  return (
    <dialog
      ref={dialog}
      className="tour no-print"
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && !last) onStep(step + 1);
        if (e.key === 'ArrowLeft' && step > 0) onStep(step - 1);
      }}
    >
      {hole ? (
        <div className="tour-hole" style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }} aria-hidden="true" />
      ) : (
        <div className="tour-shade" aria-hidden="true" />
      )}
      <div ref={card} className="tour-card">
        <p className="tour-count">
          Step <span className="mono">{step + 1}</span> of <span className="mono">{TOUR_STEPS.length}</span>
        </p>
        <h2 id="tour-title">{current.title}</h2>
        <p id="tour-text">{current.text}</p>
        <span className="tour-dots" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => (
            <span key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />
          ))}
        </span>
        <div className="tour-actions">
          <button type="button" className="link-btn tour-skip" onClick={onClose}>
            {last ? 'Close' : 'Skip tour'}
          </button>
          {step > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onStep(step - 1)}>
              Back
            </button>
          )}
          <button ref={next} type="button" className="btn btn-amber btn-sm" onClick={() => (last ? onClose() : onStep(step + 1))}>
            {last ? 'Finish' : step === 0 ? 'Start the tour' : 'Next'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
