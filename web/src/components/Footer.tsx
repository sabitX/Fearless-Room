// Footer.tsx - the links at the bottom of every page, and the data notice. Not printed.

import { DATA_NOTICE, RIOT_NOTICE } from '../lib/legal';

const REPO = 'https://github.com/sabitX/Fearless-Room';

const GROUPS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Support',
    links: [
      { label: 'Help and questions', href: '#help' },
      { label: 'Report a problem', href: `${REPO}/issues/new` },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of use', href: '#terms' },
      { label: 'Privacy', href: '#privacy' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'Source code', href: REPO },
      { label: 'How the score works', href: `${REPO}#the-ban-score` },
    ],
  },
];

interface Props {
  isDemo: boolean;
  dataLine: string; // where the real data in use comes from; empty on the demo
  onOpenData: () => void;
}

export function Footer({ isDemo, dataLine, onOpenData }: Props) {
  return (
    <footer className="site-foot no-print">
      <div className="foot-main">
        <div className="foot-about">
          <a className="foot-brand" href="#home" onClick={() => window.scrollTo(0, 0)}>
            <img src="./logo-mark.webp" alt="" width={32} height={32} />
            <span className="brand-name">FEARLESS ROOM</span>
          </a>
          <p>Plan every pick and ban of a Fearless series.</p>
        </div>
        <nav className="foot-groups" aria-label="Footer">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.label}>
                    {/* "#terms" style links change the open page (see useHashTab), so start at its top. */}
                    <a href={link.href} onClick={() => link.href.startsWith('#') && window.scrollTo(0, 0)}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      {isDemo && (
        <p className="foot-demo">
          <b>Demo version:</b> GRID (grid.gg), the official esports data provider, collected the professional League of
          Legends match data used to build and test Fearless Room. It covers January 2025 to October 2026 (LCK, LEC, LTA and LCS).
          It can't be hosted on this site, so all teams and matches here are made up. You can load it from the official
          hackathon repository:{' '}
          <button type="button" className="link-btn" onClick={onOpenData}>
            Load real data
          </button>
          .
        </p>
      )}
      {dataLine && (
        <p className="foot-data">
          <b>Match data:</b> {dataLine}
        </p>
      )}
      <div className="foot-legal">
        <p>© 2026 sabitX</p>
        <p>
          {DATA_NOTICE} {RIOT_NOTICE}
        </p>
      </div>
    </footer>
  );
}
