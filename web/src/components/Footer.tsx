// Footer.tsx - the links at the bottom of every page, and the data notice. Not printed.

const REPO = 'https://github.com/sabitX/Fearless-Room';

const GROUPS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Plan',
    links: [
      { label: 'Opponent tendencies', href: '#tendencies' },
      { label: 'Draft room', href: '#planner' },
      { label: 'Ban suggestions', href: '#bans' },
      { label: 'Pre-match brief', href: '#brief' },
    ],
  },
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
      { label: 'Code licence (MIT)', href: `${REPO}/blob/main/LICENSE` },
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

export function Footer({ gamesLoaded }: { gamesLoaded: string }) {
  return (
    <footer className="site-foot no-print">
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
      <p>
        Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot
        Games.
      </p>
      <p>© 2026 sabitX. Made for the Cloud9 x JetBrains Sky's the Limit hackathon.</p>
      <p>{gamesLoaded}</p>
    </footer>
  );
}
