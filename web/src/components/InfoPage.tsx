// InfoPage.tsx - the Help, Terms of use and Privacy pages, opened from the footer.
// Keep these true: if the app starts storing or sending something new, update the Privacy page.

import { winChanceTestSentence } from '../lib/winChance';

const ISSUES = 'https://github.com/sabitX/Fearless-Room/issues/new';

export type InfoTab = 'help' | 'terms' | 'privacy';

export function InfoPage({ page, isDemo }: { page: InfoTab; isDemo: boolean }) {
  return (
    <article className="info">
      {page === 'help' && <Help isDemo={isDemo} />}
      {page === 'terms' && <Terms />}
      {page === 'privacy' && <Privacy />}
    </article>
  );
}

function Help({ isDemo }: { isDemo: boolean }) {
  return (
    <>
      <h2>Help and questions</h2>

      <h3>New to Fearless Room?</h3>
      <p>
        Click <strong>New here?</strong>, the question mark at the bottom of the menu. A one-minute tour opens each page,
        lights up its main part and explains it. Use Next and Back, or the arrow keys, and press Esc to stop at any
        time. Anywhere in the app, click a tile, step or count to see what it means.
      </p>

      <h3>Plan a series</h3>
      <ol>
        <li>Choose your team and the opponent at the top of any planning page.</li>
        <li>Read how the opponent drafts in <a href="#tendencies">Opponent tendencies</a>.</li>
        <li>Open the <a href="#planner">Draft room</a> and set which side drafts first in Series options.</li>
        <li>Type a champion, press Enter to choose it, then hold Enter (or hold the button) until the ring fills to lock it. A quick press never locks.</li>
        <li>Did a team miss a ban? Click No ban and hold to skip that step. Undo brings it back.</li>
        <li>After 20 steps, say who won. The 10 picks lock for the rest of the series and the next game opens.</li>
        <li>Print the <a href="#brief">Pre-match brief</a> for your players.</li>
        <li>In Series options, use Save file to keep the series or send it to another coach, who can open it with Open file.</li>
        <li>Preparing for several opponents? Your last 5 series stay under Recent series on the Home page. Click one to open it again.</li>
      </ol>

      <h3>How do I practise against a team?</h3>
      <p>
        In the Draft room, choose Practice against (team), or open Series options and choose Practice draft. The computer then bans and picks for
        the opponent, based on their past drafts, and you draft for your team. Champions lock after each game as usual. Undo
        goes back to your own last step. Stop practice gives you both sides again.
      </p>

      <h3>How does it guess the opponent's next ban or pick?</h3>
      <p>
        It counts how often they took a champion at this part of the draft when they could, and what all teams do in recent
        games. In our test on real pro drafts, the real pick was one of the three guesses in 35 of 100 cases, and the real ban
        in 38 of 100. Use it to prepare for likely choices, not as a fact.
      </p>

      <h3>What does the ban score mean?</h3>
      <p>
        A higher score means the opponent picks the champion often when they can, wins with it, and has few other options in
        that role. Open "How these scores are worked out" on the Ban suggestions page to see each part. Use the score to compare
        champions, not as a chance of winning.
      </p>

      <h3>What does Win chance mean?</h3>
      <p>
        A rough guess at your team's chance to win this game, shown in the draft banner. It uses two things: each team's
        strength from its past wins and losses (stronger when it beat strong teams), and the side, because blue wins a little
        more often. It cannot see players' form, new patches or your game plan. {winChanceTestSentence()}
      </p>

      <h3>What does "Limited evidence" mean?</h3>
      <p>
        The champion was available to that team in fewer than 5 games of the sample. Picked in 3 of 3 games looks strong, but 3
        games say little. Treat it as a hint.
      </p>

      <h3>How does the opponent's draft change during a series?</h3>
      <p>
        Compare their most common picks and bans in Games 1, 2 and 3 to 5. Patch and side filters apply. Each column uses
        their last games of that stage, so it can reach further back than the numbers above it; each column shows its dates
        and patches. Small samples are only hints.
      </p>

      <h3>What does Mirror show?</h3>
      <p>
        Mirror checks whether your picks were in the top five predictions from your earlier games. It needs at least 10
        earlier games for each draft, and a predictable pick is not necessarily a bad one.
      </p>

      <h3>What does "Use now or save" mean?</h3>
      <p>
        A pick can be used only once in a series. When your team has few comfort picks (picked 2 or more times) left in a role, the draft room says which
        one to play now and which one to keep. It does not save a champion the opponent also plays, and it saves nothing in
        the last game or when one more loss ends the series. It is a simple rule based on past picks and wins, and real
        teams do not clearly follow it, so the coach decides.
      </p>

      <h3>Why can't I change the side or who drafts first?</h3>
      <p>Both are fixed after the first ban. Use Undo, or Restart game in Series options, then change them.</p>

      <h3>Why does it say the data is not recent, old or thin?</h3>
      <p>
        "Not recent" means the team's newest game is more than two months older than the newest game in the data, so it
        names both patches. "Old" means half a year or more, and those teams are listed under Older data only in the team
        menus. "Thin" means fewer than 20 games. The numbers are still correct, but they may not describe the team today.
      </p>

      <h3>What does "Line-up change" mean?</h3>
      <p>
        The five players of the team's last game played less than half of the chosen games together. The note names the new
        players. Some picks in the numbers may belong to a player who is no longer in the team, so choose fewer games or
        check with your own notes.
      </p>

      <h3>How do you know each champion's role?</h3>
      <p>
        The data does not name roles, so we work them out. Every team has one player in each role, so for each line-up the app
        looks for the split that fits its five players and champions best. A champion played in two roles shows the one it is
        played in most.
      </p>

      <h3>What does "What really happened" show?</h3>
      <p>
        The example series stops before Game 4. This button shows the picks and bans of the game that was really played, next
        to the five ban ideas the app gives before it. It is one game, not a test. The test on many games is on the Home page.
      </p>

      <h3>Are these real teams?</h3>
      <p>
        {isDemo
          ? "Not here. Fearless Room is built and tested on pro match data from January 2025 to October 2026 (LCK, LEC, LTA and LCS), collected by GRID (grid.gg). That data can't be published, so this version uses made-up teams. With the data loaded, the app shows real pro games."
          : 'Yes. This copy has GRID match data loaded, so please do not publish it.'}
      </p>

      <h3>How do I use real GRID data, or newer games?</h3>
      <p>
        <b>The quick way:</b> open Match data (in the top bar of any planning page, or Load real data in the demo) and
        click <b>Load from the official GRID repository</b>. That downloads League of Legends data from the Cloud9 x
        JetBrains hackathon: 745 series from January 2025 to October 2026, about 356 MB. It takes 2 to 3 minutes to
        download from GitHub to your browser on a fast connection. It is kept in this browser, so it loads only once.
      </p>
      <p>
        <b>From a link:</b> paste a link in <b>Or load from a link</b> in Match data. It accepts a GitHub repository or a
        folder with <code>series.csv</code> and its <code>.jsonl.zst</code> files, such as a copy of the official starter.
        You can also use a direct https link to <code>series.csv</code> or <code>stats.json</code>. Load
        stays off until the link has that form, and nothing changes unless a real series list or stats file is found there.
        The repository or site must be public.
      </p>
      <p>
        <b>With your own copy:</b>
      </p>
      <ol>
        <li>
          <b>Get the data.</b> League of Legends match data comes from <a href="https://grid.gg">GRID</a>, the official
          esports data provider. Your organisation needs its own GRID data licence; Fearless Room does not supply data.
        </li>
        <li>
          <b>Prepare one folder.</b> It holds <code>series.csv</code>, with one row per series (series_id, event,
          scheduled_start, teams, file), and the <code>.jsonl.zst</code> event feed of each series named in it.
        </li>
        <li>
          <b>Load it.</b> Click Match data in the top bar of any planning page (in the demo, also Load real data on the home
          page). Drop the folder on the box, or click Choose folder. About 750 series take a minute. The files are read in
          your browser and never uploaded.
        </li>
        <li>
          <b>Keep it current.</b> After new matches, add their feeds and rows to <code>series.csv</code> and load the folder
          again. The new data replaces the old and stays in this browser until you click Remove loaded data.
        </li>
      </ol>
      <p>A stats.json file made by the project's build script can be loaded too: click Load a stats.json instead.</p>

      <h3>Something is wrong, or you have an idea</h3>
      <p>
        <a href={ISSUES}>Report it on GitHub</a>. Say what you did, what you expected and what happened. You need a free
        GitHub account, and reports are public, so leave out private team information.
      </p>
    </>
  );
}

function Terms() {
  return (
    <>
      <h2>Terms of use</h2>
      <p className="muted small">Last updated 22 December 2026</p>

      <h3>Using Fearless Room</h3>
      <p>Fearless Room is free and needs no account. It is a hackathon project, so it may change or stop at any time.</p>

      <h3>Suggestions are not promises</h3>
      <p>
        Suggestions come from past games. They can be wrong, and a suggested ban does not promise a win. Draft decisions are
        yours. The app is provided as it is, without any warranty.
      </p>

      <h3>Match data</h3>
      <p>
        Match data is provided by GRID and licensed for the hackathon only. Do not copy it from a version that has it loaded,
        publish it or sell it. The public demo has only made-up teams and does not host the data. If you load GRID data
        from the official hackathon repository, a link or your own files, it is read only in your browser. You are
        responsible for having the right to use it under the GRID data licence.
      </p>

      <h3>Code</h3>
      <p>
        The code is open source under the <a href="https://github.com/sabitX/Fearless-Room/blob/main/LICENSE">MIT licence</a>.
        That licence covers the code, not the match data.
      </p>

      <h3>Names and trademarks</h3>
      <p>
        League of Legends and its champion names belong to Riot Games, Inc. Team names belong to their owners. Fearless Room
        is an independent project and is not endorsed by Riot Games, GRID or any team.
      </p>
    </>
  );
}

function Privacy() {
  return (
    <>
      <h2>Privacy</h2>
      <p className="muted small">Last updated 25 December 2026</p>

      <h3>What we collect</h3>
      <p>Nothing. The app has no accounts, cookies, ads or visitor tracking. Your drafts and loaded data are not sent to anyone.</p>

      <h3>What stays in your browser</h3>
      <p>
        Your teams, drafts and ban order are saved in this browser, so a refresh does not lose them. Your last 5 series are
        kept the same way, under Recent series on the Home page; Forget removes one. They are not sent anywhere. Other people using the same browser can see them. Save file puts a copy of your series on your computer. It is shared only if you send it to someone.
      </p>
      <p>
        If you load data from your computer in Match data, your files are read in this browser and are not uploaded, even
        if your browser calls it uploading. The app keeps the games it reads (teams, picks, bans and results), plus where
        and when you loaded them, in this browser's storage.
      </p>
      <p>
        This browser also remembers whether you have seen the New here? tour, so it is offered only once. After you load
        data, this tab keeps a short message until it is shown.
      </p>

      <h3>How to delete it</h3>
      <p>
        New series starts an empty draft; the old series stays under Recent series on the Home page until you click Forget
        or a new series against the same team replaces it. Remove loaded data, in Match data, deletes the match data you loaded. To remove
        everything, clear this site's data in your browser settings.
      </p>

      <h3>Other services</h3>
      <p>
        When needed, the app loads its stats or demo data from this website. The public demo is hosted on GitHub Pages. Like
        any web host, GitHub may record visitor details such as IP addresses.
        See the{' '}
        <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>.
        Anything you post in a GitHub report is public. Load from the official GRID repository downloads the files from
        GitHub (raw.githubusercontent.com), so GitHub sees that request too, as with any download. Load from a link
        downloads from the site in the link, which sees the request in the same way; the link is kept in this browser to
        show where the data came from.
      </p>
    </>
  );
}
