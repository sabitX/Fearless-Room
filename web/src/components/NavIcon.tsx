// NavIcon.tsx - the small drawings in the menu, one per page. Our own drawings, taken from the app itself:
// the champion board, the four parts of a draft, the 5-against-5 slots, a ban slot, a reflection and the printed brief.
// The part marked "accent" turns amber on the open page (see index.css), the colour the app uses for what is live.

export type NavPage = 'home' | 'tendencies' | 'planner' | 'bans' | 'mirror' | 'brief' | 'tour';

const DRAWINGS: Record<NavPage, { base: string; accent: string; dashed?: boolean }> = {
  // The champion board: open tiles, and one locked by Fearless (crossed out).
  home: {
    base: 'M3 3h5.5v5.5H3zM11.5 3H17v5.5h-5.5zM3 11.5h5.5V17H3z',
    accent: 'M11.5 11.5H17V17h-5.5zM11.5 11.5L17 17M17 11.5L11.5 17',
  },
  // Ban 1, pick 1, ban 2, pick 2: how often, per part of the draft. The tallest bar is the habit.
  tendencies: {
    base: 'M2.5 17.5h15M4.5 17.5v-6M8 17.5v-3.5M15 17.5v-8',
    accent: 'M11.5 17.5v-13',
  },
  // Blue slots and red slots facing each other; the accent is the slot being drafted now.
  planner: {
    base: 'M2.5 3h5v3h-5zM2.5 8.5h5v3h-5zM2.5 14h5v3h-5zM12.5 3h5v3h-5zM12.5 14h5v3h-5zM10 2v16',
    accent: 'M12.5 8.5h5v3h-5z',
  },
  // A ban slot, the same shape as in the draft room, and the slash that bans it.
  bans: {
    base: 'M2.5 5.5a2 2 0 012-2h11a2 2 0 012 2v9a2 2 0 01-2 2h-11a2 2 0 01-2-2z',
    accent: 'M5.5 15.5l9-11',
  },
  // A shape and its reflection: how the opponent sees our own drafts.
  mirror: {
    base: 'M7.5 3.5L2.5 10l5 6.5M10 2v2M10 7v2M10 12v2M10 17v1',
    accent: 'M12.5 3.5l5 6.5-5 6.5',
    dashed: true,
  },
  // The printed A4 brief with its numbered ban order; the accent is ban number 1.
  brief: {
    base: 'M4.5 2.5h7.5l3.5 3.5v11.5h-11zM12 2.5V6h3.5M7 11h6.5M7 14h6.5',
    accent: 'M7 8h6.5',
  },
  // "New here?": a question mark in a circle.
  tour: {
    base: 'M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15z',
    accent: 'M7.8 7.8a2.3 2.3 0 114 1.5c-.9.6-1.8 1.1-1.8 2.3M10 14.2v.3',
  },
};

export function NavIcon({ page }: { page: NavPage }) {
  const { base, accent, dashed } = DRAWINGS[page];
  return (
    <svg className="nav-icon" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d={base} />
      <path className="nav-accent" d={accent} strokeDasharray={dashed ? '2 2' : undefined} />
    </svg>
  );
}
