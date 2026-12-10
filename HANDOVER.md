# Fight Night Referee: hand-over

Last updated: 2026-12-11, version 4.3 live, version 4.4 ready and waiting for the owner's go-ahead. Keep this file current: see "Keeping this file current" at the end.

Fight Night Referee is a winner-stays scoreboard for a weekly Tekken night with four friends: Avsha (the owner),
Kiko, Idan and Tal. It is an installable web app in English and Hebrew. The point is a count nobody can dispute
(the crew used to argue about the rotation and the score, sometimes on purpose), and something worth opening between
game nights: Ringside chat, callouts, predictions, the title belt, the all-time trophy, shame gear and 3D fighters.

`SETUP.md` explains how the app is built and run in detail. This file is the short version for picking the work up.

## Where everything is

| What | Where |
|---|---|
| Code | https://github.com/AvshaN/fight-night (public), branch `main` |
| Live app | https://avshan.github.io/fight-night/ (GitHub Pages, deploys from `main` root about a minute after a push) |
| Sync | Firebase project `fight-night-41a36` (free Spark plan: Firestore and anonymous sign-in). Rules: `firestore.rules` |
| Private sources | A separate folder kept **outside** this repository (portraits, Meshy and Mixamo files, the test crew code). See below |

The app files:

- `index.html`: the whole app (markup, styles, logic, English and Hebrew text in `STR`). Night rules live in `fold()`.
- `fighter3d.js`: the three.js stage (fighters, belt, shame gear, trophy, context-loss recovery).
- `recap.js`: the shareable recap picture of a night.
- `sw.js`: offline cache. `VERSION` must change on every release of app files.
- `config.js`: the Firebase web config (public by design; the crew code is what protects the data).
- `fighters/`: one GLB per fighter, `fighters.js` lists them; `fighters/gear/`: belt, skirt, trophy.
- `tools/`: dev server, checks, and the 3D build tools (Blender scripts, `build-fighter.mjs`).

## Setting up a new computer

1. Install **Git** and sign in to GitHub (Git Credential Manager asks the first time you push), then clone:
   `git clone https://github.com/AvshaN/fight-night.git`
2. Install **Python 3** (the dev server) and **Node.js LTS** (the checks and the 3D tools).
3. In the Claude desktop app, open the Code tab and choose the cloned folder. Claude reads `CLAUDE.md` from it on its
   own. A good first message: "Read HANDOVER.md and continue with the Fight Night app."
4. The preview runs from `.claude/launch.json` (`python tools/serve.py 8765`), or by hand: run
   `python tools/serve.py` and open http://localhost:8765/. The service worker is switched off there on purpose.
5. Copy the private folder somewhere **outside** the clone, for example next to it as `fight-night-private`.
6. Only for 3D work:
   - Blender 4.5 LTS.
   - `cd tools && npm install`.
   - `pip install pillow`.
   - The Meshy plugin in the Claude app. The first Meshy command asks for a device sign-in in the browser.
   - A Mixamo (Adobe) sign-in, to download new moves.
7. Firebase console: sign in at https://console.firebase.google.com with the Google account that owns the project.
   It is needed only to change `firestore.rules` or to look at the data.

## Current state

Version 4.3 (`fnr-v8`) is live. Version 4.4 (`fnr-v9` in `sw.js`, `APP_V='4.4'` in `index.html`) is on the branch
`v4.4-first-night-feedback` and is not on `main` yet: it goes out when the owner says so. When it does, put the
date in the table and change this paragraph.

| Version | Date | What changed |
|---|---|---|
| 4.4 | not out yet | After the first real night. The winner throws a punch or a kick, the loser goes down as it lands, then the winner celebrates. Fighting stances for Kiko and Idan. "This is me" is gone from other fighters' cards; the menu says whose phone it is, with a Change button. |
| 4.3 | 2026-12-08 | The screen stays on while the Fight tab is open. With no night running it sleeps after ten idle minutes. |
| 4.2.1 | 2026-12-05 | The tab bar stays on screen when a phone reports a taller page than it shows (`fitApp()`). |
| 4.2 | 2026-12-05 | Roll call. The loser confirms results. Two fighters must ask to end a night. Sign-off on every phone. One action bar on the Fight tab. Line-up reorder and sit-out. Belt passes only when a night ends. All-time trophy. 3D recovers after the phone sleeps. |
| 4.1 | 2026-12-04 | 3D fighters made from the crew's portraits, Meshy belt and pink skirt, 1P blue / 2P red. |
| 4.0 | 2026-12-04 | Four tabs, Ringside feed, title belt, ratings, callouts, predictions, shame gear, recap picture. |
| 3.x and older | 2026-12-02 | Scoreboard, Hebrew, installable app, Firebase sync, practice nights. |

## Not confirmed yet

The first real night has been played. The owner, on 2026-12-11: "the app was a success (at least for most)".
Which of the items below held on the night has not been said yet, so they stay here until it is.

These were checked in the preview and with `tools/check-rules.mjs`, but not yet on real phones:

- The 4.4 strikes on a real phone: that the punch or kick, the knockdown and the win move run smoothly one after
  the other, also on the older phones. In the preview each strike was checked from both corners.
- A real night under the 4.2 rules: own-phone check-in, loser-only confirmation, a witness confirming after
  30 seconds, two-phone end votes, the sign-off appearing on every phone.
- The 4.2.1 tab bar fix. The cause was never reproduced. If the tab bar vanishes again, ask the owner for a screenshot
  and the phone model.
- The 4.3 keep-awake on a real screen. iPhones need iOS 18.4 or later in the home-screen app (Safari works from 16.4).

Ask the owner how the last fight night went, and move each item out of this list once it is confirmed.

## Decisions the crew relies on

Do not change these without asking the owner:

- **Joining a night.** A fighter entered by someone else must approve taking part: each fighter checks in from their
  own phone, and no result is recorded for someone who has not checked in. The owner's words: "I don't want them to
  start nights just to see what happens."
- **Results.** The line does not move until the loser approves the loss. "I lost" from the loser's own phone counts
  at once. Any other report waits for the loser, or goes to a jury vote if the loser disputes it.
- **Ending a night.** Ending needs two checked-in fighters ("2 at least"). Every phone then shows a sign-off with the
  final score, and the champion picks the shame gear for last place there.
- **Fight screen.** It must make it obvious where to declare a win or a loss, while keeping the surrounding information
  one tap away.
- **Title belt and trophy.** The belt belongs to the winner of the last finished night and passes only when a night
  ends, never per fight. The all-time trophy goes to the leader of the all-time table.
- **Corner colours.** 1P (left, `#c1`) is blue and 2P (right, `#c2`) is red, everywhere the two corners appear.
- **Old nights.** Nights started before 4.2 (`v` below 4) keep the old rules; new rules only apply to `v:4` nights.
- **3D fighters.**
  - Moves come from Mixamo, not Meshy's animation library. The Meshy moves bent the back and left open, flat hands
    that looked like six fingers.
  - Before showing a fighter, check the hands (about 12% of body height) and the fingers.
  - Stances are fighting stances. The crew rejected the two football stances of 4.3: Kiko's "feet crooked
    inwards" (he asked for "a more fighter oriented one"), and Idan's, which he called "a hunchback".
  - A result is a strike: "punch/kick animations that trigger when clicking the 'I win/lose' buttons, in sync with
    the knocked to the ground animation". The owner chose the moves: Avsha a hook, Kiko a roundhouse kick, Idan a
    side kick, Tal a capoeira kick.
- **Whose phone.** Once every fighter has their own profile, the cards of the other fighters do not offer "This is
  me" any more ("which isn't necessary now that each have his correct profile"). Changing whose phone it is lives
  in the menu.
- **Asked for, not decided yet** (first night): Tal wants the Tekken character each fighter played to be logged
  (they play on random). The owner fears one more thing to tap: "they needed many reminders after each match to
  click win/lose". The owner would also like something that shows off the new, powerful PC. Proposals were made
  on 2026-12-11; nothing is agreed.
- **Props.** Worn and standing props (belt, shame gear, trophy) are real Meshy models fitted to the body, not shapes
  drawn in code. The owner likes showpiece props big and dramatic.
- **Paid work.** Every paid Meshy run needs the owner's explicit yes in chat, after being told the price:
  - a new body is about 49 credits;
  - a prop is about 39 credits.

  The balance was 2,894 credits on 2026-12-04.

## How a change goes out

1. Make the change. For app files, bump `VERSION` in `sw.js` and `APP_V` in `index.html`.
2. Run `node tools/check-strings.mjs` and `node tools/check-rules.mjs`.
3. Test in the preview at phone size, in a **practice night** (menu → Try a practice night). Practice never touches the
   crew's real results. Check Hebrew too when text changed.
4. Ask the owner before pushing: a push to `main` reaches the crew's phones within minutes.
5. After the push, confirm the live `sw.js` shows the new `VERSION`.
6. Update this file (current state, release table, open items) in the same commit or right after.

## Keeping this file current

- After every release, update "Current state" and the version table.
- When the owner makes a new decision about how the app should work, add it to "Decisions the crew relies on" in
  their own words.
- When something in "Not confirmed yet" is confirmed on real phones, remove it. When a release adds something that
  could not be tested in the preview, add it.
- Keep private things out: crew codes, portraits, email addresses and Meshy or Mixamo source files belong in the
  private folder, never in this public repository.
