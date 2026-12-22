// Footer.tsx - the links at the bottom of every page, and the data notice. Not printed.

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

export function Footer({ isDemo }: { isDemo: boolean }) {
  return (
    <footer className="site-foot no-print">
      <div className="foot-main">
        <div className="foot-about">
          <a className="foot-brand" href="#home" onClick={() => window.scrollTo(0, 0)}>
            <img src="./favicon.svg" alt="" width={28} height={28} />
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
          <b>Demo version:</b> all teams and matches here are made up, because GRID match data can't be published.
        </p>
      )}
      <div className="foot-legal">
        <p>© 2026 sabitX</p>
        <p>
          Match data provided by GRID. Fearless Room isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
      </div>
    </footer>
  );
}
