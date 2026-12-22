// Glyphs.tsx - the small drawings used across the app: lock, ban, won, lost, pause, play, grip, undo, folder.
// Our own shapes in the text colour (currentColor), so the CSS decides the colour.

interface GlyphProps {
  className?: string;
  size?: number;
}

export function LockGlyph({ className = 'glyph', size = 12 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="5.5" width="8" height="5.5" rx="1" fill="currentColor" />
      <path d="M4 5.5V4a2 2 0 014 0v1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** A circle with a slash: banned. */
export function BanGlyph({ className = 'glyph', size = 12 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.8 9.2l6.4-6.4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function CheckGlyph({ className = 'glyph', size = 12 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossGlyph({ className = 'glyph', size = 12 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PauseGlyph({ className = 'glyph', size = 14 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path d="M4.5 3v8M9.5 3v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function PlayGlyph({ className = 'glyph', size = 14 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path d="M4.5 2.8v8.4L11 7z" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** Six dots: "drag me". */
export function GripGlyph({ className = 'glyph', size = 18 }: GlyphProps) {
  return (
    <svg className={className} width={(size * 2) / 3} height={size} viewBox="0 0 12 18" aria-hidden="true">
      <g fill="currentColor">
        <circle cx="3" cy="4" r="1.5" /><circle cx="9" cy="4" r="1.5" />
        <circle cx="3" cy="9" r="1.5" /><circle cx="9" cy="9" r="1.5" />
        <circle cx="3" cy="14" r="1.5" /><circle cx="9" cy="14" r="1.5" />
      </g>
    </svg>
  );
}

export function UndoGlyph({ className = 'glyph', size = 16 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3L2 7l4 4M2 7h8a4 4 0 010 8H8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronGlyph({ className = 'glyph', size = 14, up = false }: GlyphProps & { up?: boolean }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path d={up ? 'M3 9l4-4 4 4' : 'M3 5l4 4 4-4'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** A folder: where match data files go. */
export function FolderGlyph({ className = 'glyph', size = 28 }: GlyphProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 8.5a2 2 0 012-2h5.6l2.4 2.6H23a2 2 0 012 2V21a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M14 18.5v-6M11.2 15l2.8-2.8 2.8 2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
