# Fight Night Referee: hand-over

Last updated: 2026-12-31, version 5.7.4 live (5.7.4: the fourth night's recap in Films; 5.7: no tap between fights;
4.7: a perfect needs two approvals; 4.6 made perfects easier to enter, 4.5 brought the arena screen, and fire and
bruises on the phones). Keep this file current: see "Keeping this file current" at the end.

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
- `fx.js`: fire for a winning streak and bruises for losses, drawn on the fighters. The phones and the arena
  both use it; it loads with `fighter3d.js`.
- `arena.js`: the arena screen for a PC or TV (ring, crowd, lights, cameras). It wraps the stage of `fighter3d.js`, runs
  the fight of `game/` on it, and is loaded only when that screen is opened.
- `game/`: the crew's fighting game: engine, effects, films of the supers, sounds, stages. The arena plays it by itself
  (`SETUP.md`, "The arena screen"), and `play.js` lets a phone play it ("The game in the app").
- `game/net.js`: the line between two phones that fight each other.
- `vault.js`: opens the locked files (the fighters and the films) with the crew's key.
- `films/`: the crew's films, locked, and `films.js`, the list the app shows.
- `recap.js`: the shareable recap picture of a night.
- `sw.js`: offline cache. `VERSION` must change on every release of app files.
- `config.js`: the Firebase web config (public by design; the crew code is what protects the data).
- `fighters/`: one GLB per fighter, `fighters.js` lists them; `fighters/gear/`: belt, skirt, trophy;
  `fighters/hq/`: the fighters for the arena and the game (sharper, with the game's moves). A phone loads them only when
  somebody plays.
- `tools/`: dev server, checks, the 3D build tools (Blender scripts, `build-fighter.mjs`, `game-fighters.ps1`), and
  `arena.ps1`, which opens the arena screen in its own window on a PC (the desktop shortcut runs it).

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
8. Only on the PC that shows the arena screen: `powershell -ExecutionPolicy Bypass -File tools\arena.ps1 -Install`
   puts a "Fight Night Arena" shortcut on the desktop (see `SETUP.md`, "The arena screen").

## Current state

Version 5.7.4 (`fnr-v26`, `APP_V='5.7.4'`) is live: pushed to `main` on 2026-12-31 after the owner said "Add it to Films" and then "Yes" to the push. It only adds the recap of the fourth
night (Tuesday 2026-12-29) to Films: 110 seconds, 18.8 MB locked. Its still is the handshake of Avsha and Kiko. Checked in the preview at 375 × 812 in a
practice night, in English and Hebrew: it stands first on the shelf with its still and **New**, it is news in the feed, it opens, plays to the end and
closes. The locked files open to the same bytes as the plain ones. Night rules did not change.

Version 5.7.3 (`fnr-v25`, `APP_V='5.7.3'`) was pushed to `main` on 2026-12-27 after the owner said "Add and release it". It only adds the trailer
of the fourth night (Tuesday 2026-12-29) to Films: 61 seconds, 11.0 MB locked. Its still is the four of them leaping at the belt. Night rules did not change.

Version 5.7.2 (`fnr-v24`, `APP_V='5.7.2'`) was pushed to `main` on 2026-12-23 after the owner said "Yes, add it to Films and release it". It only adds
the recap of the third night (2026-12-22) to Films: 76 seconds, 18.6 MB locked. Its still is all of them with the belt in the air. Night rules did not change.

Version 5.7.1 (`fnr-v23`, `APP_V='5.7.1'`) was pushed to `main` on 2026-12-21 after the owner said "Push it". It only adds the trailer
of the third night (2026-12-22) to Films, after the owner said "Add it to Films": version 2 of that trailer, 74 seconds, 16.5 MB locked. Its
still is the pink panda beside Tal. Checked in the preview at 375 × 812 in a practice night: it stands first on the shelf with its still and
**New**, it is news in the feed, it opens, plays and closes. The locked files open to the same bytes as the plain ones. Night rules did not change.

Version 5.7 (`fnr-v22`, `APP_V='5.7'`, new nights `v:7`) is live: pushed to `main` on 2026-12-16 after the owner said "Yes, release it". It is what the owner asked for on
2026-12-16 after the first look at 5.6 (see `SETUP.md`, "A fight, stage by stage" and "Sweeps, tags and profiles"):

- no tap between two fights: the knockout shows for three seconds and the next fight comes up by itself. **Sit out** stays on the winner's phone until that
  fight is reported;
- sweeps in every table;
- a popup behind every tag, with new good ones and bad ones that can be got rid of;
- the round icons lead to the profiles, and the 3D model fills the top of the profile;
- no brown anywhere in the app or the arena screen. Left as they are: the stage pictures and the light in them (the fighting game's rooftop and basement).

Version 5.6.1 (`fnr-v21`) was pushed to `main` on 2026-12-16 after the owner said "Yes, release it". It only adds the owner's correction of a
perfect on a finished night (see `SETUP.md`, "The owner's correction"). The owner asked for three perfects of the second night that had gone to
the wrong match to be put right "without waiting for their approval". The script that writes them is in the private folder.

Version 5.6 (`fnr-v20`, new nights `v:6`) was pushed to `main` on 2026-12-16 after the owner said "Yes release it". On the second night a perfect that was entered while a win was still waiting went to the match before it. It brings (see `SETUP.md`, "A fight, stage by stage"):

- one report for the win and its perfects, with a popup that asks for them, and both fighters have to agree to it;
- nothing moves on before a match is settled, and the next two come up only once the winner has chosen to stay on;
- **Sit out** for the winner, also during a streak (it ends the streak);
- at most two perfect rounds for the winner and one for the one who lost;
- the fighters on the card are buttons again, the card takes less room, and the buttons stay in one place;
- much less text in the whole app.

Before the first night with it everybody has to open the app and tap **Refresh**: a phone on 5.5 would show a 5.6 or 5.7 night wrongly. A phone on 5.6 shows only the button to refresh on a 5.7 night.

Version 5.5 (`fnr-v19`) was pushed to `main` on 2026-12-16 after the owner said "Yes, release it". It brings
(see `SETUP.md`, "The crew's films"):

- **Films** on Ringside: the trailer before a fight night and the recap after it, locked like the fighters, so only phones with the crew's key
  see them; a new one is also news in the feed and on the Ringside dot;
- on a past night's page in the Table tab, buttons for that night's films;
- a fix: the news cards of the feed (fight nights, and now films) had taken on the look of the app's big buttons since the league came,
  because both were called `big`. On a dark phone that was dark text on a dark card. They are called `hl` now.

Version 5.4 (`fnr-v18`) was pushed to `main` on 2026-12-16 after the owner said "yes, release it".
It changes the **Table** tab only (see `SETUP.md`, "Past nights and the graph"):

- **Past nights**, beside Tonight and All time: pick any finished night and see its final table, its head to head and its wall of shame;
- a graph under the all-time table: each fighter's wins minus losses, added up night after night;
- when a night ends, a phone that was showing **Tonight** stays with that night instead of jumping to All time.

The night rules, the order of the tables and what is stored are unchanged.

Version 5.3 (`fnr-v17`) was pushed to `main` on 2026-12-16 after the owner said "Yes, release it". It was built
after the second fight night and brings:

- the arena screen rebuilt around the numbers: a large table, a head-to-head table, and a panel with everything between the two who
  fight, with the fight itself in a smaller window (see `SETUP.md`, "The arena screen");
- a perfect for the one who lost the match (0 to 2 rounds), asked for and approved like the winner's;
- **Yes, I lost** on the same side as **I lost**;
- a night that was opened again by mistake is closed by the one who opened it, alone, while nothing was played since;
- in `sw.js`: opening another file of the site by hand no longer puts that file in the place of the app.

Both were then used on the crew's real phones (2026-12-16): the night opened again by mistake closed by itself at its real end, and a
perfect of the one who lost the match was asked for and approved. Nothing was written into the crew's data from here.

Version 5.2.1 (`fnr-v16` in `sw.js`, `APP_V='5.2.1'` in `index.html`) was pushed to `main` on 2026-12-15 after the owner
said "Yes, release it". The owner had reported that the game zooms in on Idan's and Tal's iPhones, while Kiko's Samsung is fine. Two thumbs
that tap fast are a pinch or a double tap to an iPhone. The game now takes those touches away from the phone, and its picture
fits the screen even when the page is zoomed (see `SETUP.md`, "No zoom"). The fight itself is unchanged, so 5.2 and 5.2.1 can
play each other.

Version 5.2 (`fnr-v15`, `APP_V='5.2'`) was pushed to `main` on 2026-12-15 after the owner said
"Yes, release it". Two of the crew fight each other, each on their own phone: **A friend** in the game, **Look for a fight**, and a
bar on everybody else's phone with **Take it**. The phones talk to each other directly; the crew's data only introduces them
(see `SETUP.md`, "Two phones"). Nothing in it counts for the night or the table.

Version 5.1 (`fnr-v14`, `APP_V='5.1'`) was pushed to `main` on 2026-12-15 after the owner said
"Yes, release it". It brings the fighting game into the app: one phone against the computer (`game/play.js`; see `SETUP.md`, "The
game in the app"). Nothing in it counts for the night or the table. The ways in: a box on the Fight and Ringside screens
between nights, a button in the line while waiting on a night, the menu, and `?play` in the address.

Version 5.0 (`fnr-v13`, `APP_V='5.0'`) was pushed to `main` on 2026-12-15 after the owner
said "Yes, release it". It brings:

- the fighters in the look of the crew's trailer (new Meshy bodies; the phone files are a little smaller than before);
- each fighter's home ground behind them on the match card, in their corner's colour;
- an arena that plays the crew's fighting game while a match is on, and ends a match with a film of the winner's super;
- a **Sound on** button on the arena screen;
- a small fight club instead of the stadium: 189 people around the ring, and the sound of a room that size.

**The crew's faces stay private.** The repository and GitHub Pages are public, so the new fighters and the films go in
only locked (`*.glb.bin`, `game/cine/*.bin`; see `SETUP.md`, "The locked files"). The key is in the owner's private folder
(`look-key.txt`) and reaches the crew's phones through the crew's own data:

1. After a change to a fighter or a film, run `node tools/lock.mjs`, commit the `.bin` files, and check that no plain `.glb`
   or film is staged.
2. Once after the 5.0 release the owner opens the app once with `#look=<the key>` at the end of its address, on a device that has
   joined the crew. That device hands the key to the crew's data, and the other phones pick it up by themselves.
3. Until then the phones show the photos instead of the fighters.

The old fighters (versions 4.x) were public and remain in the repository's history.

Version 4.7 (`fnr-v12` in `sw.js`, `APP_V='4.7'` in `index.html`, new nights `v:5`) was pushed to `main` on
2026-12-12 after the owner said "Yes, release it". After entering their perfect over Tal, the owner asked whether that option is now visible to
everyone (it was, on every phone, and it had been under Details before 4.6 too) and decided that a perfect needs two
other fighters to approve it. In 4.7 tapping a perfect asks for it; see `SETUP.md`, "Perfect rounds". The owner's
perfect on the first night was entered before that and stays.

Version 4.6 (`fnr-v11`, `APP_V='4.6'`) was pushed to `main` on 2026-12-12 after the owner said "Yes, release it".
It is about perfect rounds: the owner said on 2026-12-12 that on the first night Tal tapped "I lost" before a
perfect could be entered, and the app moved on to the next match. Before 4.6 a perfect could only be set under
**Details** on the last result, and only until the next result. In 4.6:

- the perfect buttons stay in view under the last result (one tap);
- the match log on Ringside has **Perfect** beside every result of tonight;
- the log of the last finished night has the same, until the next night starts. That is how the owner's perfect
  over Tal on the first night gets in: the owner enters it on their own phone (Table, Nights, Log of that night,
  Perfect beside the match). It was not written into the crew's data from here.

Version 4.5 (`fnr-v10`, `APP_V='4.5'`) was merged into `main` and pushed on 2026-12-12, after the owner said "Yes, release it". The arena's models in `fighters/hq/` (about 8 MB) are
public with it. It adds the arena screen (see `SETUP.md`, "The arena screen"). On the phones it changes four
things:

- a 3D fighter glows and burns on a winning streak and is bruised by the night's losses (see `SETUP.md`, "Fire
  and bruises");
- Avsha, Kiko and Idan have Tal's darker skin tone;
- under the hood, a strike and the knockdown it causes are timed by the stage's own clock instead of the wall clock;
- **Reset PIN** is gone from the other fighters' cards, and the screen that asks for a fighter's PIN now says that
  entering it signs this device in as well (see "PINs and devices" under the decisions below).

The owner saw the first build run on the PC on 2026-12-11 ("it looks smooth") and asked for more, which was then
built the same day:

- the two fighters spar while a match is on (seven more strikes each, and hit, block and dodge moves from Mixamo);
- a crowd of standing, moving figures instead of the first, simpler one;
- a **Demo** button on the arena screen, to see results without phones;
- a desktop shortcut that opens the arena screen in its own window (`tools/arena.ps1`);
- the fighters step with their feet (four Mixamo step moves each) instead of sliding over the floor;
- the arena reacts to the night: a fighter on a winning streak glows and burns, losses leave bruises that stay for
  the night, a ribbon says what is at stake before a fight and what happened after it, and the table marks
  fighters who are level.

On 2026-12-12 the owner looked at that and spoke about the bruises and the skin tone only (their words are under
"The arena screen" and "3D fighters" below). Changed after that, and released **without the owner having seen
it run** (of the fire and the bruises on the phones the owner saw three still pictures from the preview):

- no bandage and no plaster; the bruises stay on the same patch of skin and show on bare skin only;
- Avsha, Kiko and Idan have Tal's darker skin tone, in the phone models as well (`tools/skin-tone.py`);
- the fire of a long streak stays orange (after six wins it used to turn the fighter almost white);
- the fire and the bruises on the phones (the owner, 2026-12-12: "yes, do it"): on the match card, on a
  fighter's own card and on the sign-off's podium.

At the release the "Fight Night Arena" shortcut on the owner's PC was made again with `-Live`, so it opens the
published app and no longer the copy in this folder. The local branch `v4.5-arena-screen` is merged and was
never pushed.

| Version | Date | What changed |
|---|---|---|
| 5.7.2 | 2026-12-23 | The recap of the third night in Films. |
| 5.7.4 | 2026-12-31 | The recap of the fourth night in Films. |
| 5.7.3 | 2026-12-27 | The trailer of the fourth night in Films. |
| 5.7.1 | 2026-12-21 | The trailer of the third night in Films. |
| 5.7 | 2026-12-16 | No tap between fights; the winner can sit out until the next one is reported. Sweeps. Tags explain themselves, with new good and bad ones. Round icons lead to profiles. No brown. |
| 5.6.1 | 2026-12-16 | The owner can have a perfect on a finished night corrected; the log and the news say so. |
| 5.6 | 2026-12-16 | One report for a win and its perfects, agreed to by both fighters. Nothing moves on before a match is settled. The winner can sit out. The fighters are buttons again. Much less text. |
| 5.5 | 2026-12-16 | The crew's films (trailers and recaps) in the app, locked. The news cards on Ringside can be read on dark phones again. |
| 5.4 | 2026-12-16 | The Table tab: the final table and head to head of any past night, and a graph of wins minus losses over time. |
| 5.3 | 2026-12-16 | The arena screen is about the numbers: large tables, head to head, and the two who fight compared. Perfects for the one who lost the match. "Yes, I lost" stands where "I lost" stood. Whoever opens a finished night again by mistake can close it alone. |
| 5.2.1 | 2026-12-15 | The game no longer zooms in on iPhones. |
| 5.2 | 2026-12-15 | Fights between two phones. |
| 5.1 | 2026-12-15 | The fighting game, playable in the app against the computer. |
| 5.0 | 2026-12-15 | New fighters in the trailer's look, home grounds on the match card, and an arena that plays the fighting game in a small fight club, with a film of the winner's super as the ending. What shows the crew's faces is public only locked. |
| 4.7 | 2026-12-12 | A perfect is a request: it counts once two other fighters approve it (all of them when fewer are in), voted like a contested result. Requests on a finished night show at the top of Ringside. New nights carry `v:5`; a perfect set at once by an older version counts on no night. |
| 4.6 | 2026-12-12 | Perfects: one tap under the last result, **Perfect** beside every result in tonight's match log, and in the last finished night's log until the next night starts (for a perfect nobody had time to enter). |
| 4.5 | 2026-12-12 | The arena screen for a PC or TV: a ring, a crowd, the fighters sparring while a match is on, ribbons for what is at stake, a demo, and a desktop shortcut. On the phones: a 3D fighter burns on a winning streak and is bruised by the night's losses; Avsha, Kiko and Idan have Tal's darker skin tone; **Reset PIN** is gone from other fighters' cards, and a fighter's PIN signs a second device in. |
| 4.4 | 2026-12-11 | After the first real night. The winner throws a punch or a kick, the loser goes down as it lands, then the winner celebrates. Fighting stances for Kiko and Idan. "This is me" is gone from other fighters' cards; the menu says whose phone it is, with a Change button. |
| 4.3 | 2026-12-08 | The screen stays on while the Fight tab is open. With no night running it sleeps after ten idle minutes. |
| 4.2.1 | 2026-12-05 | The tab bar stays on screen when a phone reports a taller page than it shows (`fitApp()`). |
| 4.2 | 2026-12-05 | Roll call. The loser confirms results. Two fighters must ask to end a night. Sign-off on every phone. One action bar on the Fight tab. Line-up reorder and sit-out. Belt passes only when a night ends. All-time trophy. 3D recovers after the phone sleeps. |
| 4.1 | 2026-12-04 | 3D fighters made from the crew's portraits, Meshy belt and pink skirt, 1P blue / 2P red. |
| 4.0 | 2026-12-04 | Four tabs, Ringside feed, title belt, ratings, callouts, predictions, shame gear, recap picture. |
| 3.x and older | 2026-12-02 | Scoreboard, Hebrew, installable app, Firebase sync, practice nights. |

## Not confirmed yet

- The fourth night's recap on real phones: the longest and largest film yet (110 seconds, 18.8 MB). Its music was only measured here, not listened to.
- The fourth night's trailer on real phones (11.0 MB). Its final sound was only measured here; the owner chose its strike sound from a sample.
- The third night's films on real phones: the largest yet (recap 18.6 MB, trailer 16.5 MB), so they take longest to load on a slow connection. The sound of
  both was only measured here, not listened to.
- 5.7 on real phones, and a real night through it. Checked the same way as 5.6 below: a whole night on four separate phones in both languages, a 5.6 night that is still
  on, the practice night, every round icon, five screen sizes, the arena. The two real nights replay exactly as before, and the owner's 11 wins in a row are 3 sweeps.
- 5.6 on real phones, and a real night through it. Checked with four separate phones in headless Chrome against a stand-in for Firebase on
  the PC (with delays of 40 to 160 ms), at 320 × 568 to 812 × 375, in English and Hebrew, light and dark: both faults of night two, both fighters reporting at once,
  votes, sitting out, coming back, ending the night, a perfect afterwards. The two real nights replay exactly as before.
- The 5.5 films on real phones: the player and its full screen on an iPhone and an Android, the sound, and how long a film takes on mobile
  data. Checked in headless Chrome at 375 × 812 and on its side, English and Hebrew, light and dark: loading, a lost connection, offline,
  closing by button, back and Escape, and that a film is neither kept in memory nor in the offline copy.
- The 5.4 Table tab on real phones: the list of nights as an iPhone and an Android open it, and a finger on the graph (sideways reads it, up and
  down scrolls the page). Checked at 375 × 812 and 320 × 640 with touches imitated, in English and Hebrew, light and dark, with none, one, two,
  six, 50 and 61 made-up nights and with eight fighters. The two real nights, replayed by their winners outside the repository, gave the
  same tables and head to head as the owner's notes, and Tonight and All time came out identical to 5.3.
- The 5.3 arena on the owner's own screen, read from the sofa, and through a real night. Checked in headless Chrome with made-up
  nights at 1024 × 768 to 2560 × 1440 and ultra-wide, in English and Hebrew, with four and six fighters: 60 pictures a second at
  1920 × 1200.
- The 5.0 arena at full speed on the real screen. Checked in the preview with a hand-stepped clock: a demo night of seven
  matches, every change of fighters, a film at each result, the belt, the skirt, the bruises and the fire on the new
  bodies. A picture took 2.7 ms at 1440 × 810 on the owner's PC. Nobody has heard its sounds, and a night with real phones
  has not been played on it.
- The 5.0 fighters on real phones (frame rate, and the bruises and the fire on them). Checked at 375 × 812.

The first real night has been played. The owner, on 2026-12-11: "the app was a success (at least for most)".
Which of the items below held on the night has not been said yet, so they stay here until it is.

These were checked in the preview and with `tools/check-rules.mjs`, but not yet on real phones:

- The 4.4 strikes on a real phone: that the punch or kick, the knockdown and the win move run smoothly one after
  the other, also on the older phones. In the preview each strike was checked from both corners.
- A real night under the 4.2 rules: own-phone check-in, loser-only confirmation, a witness confirming after
  30 seconds, two-phone end votes, the sign-off appearing on every phone.
- The 4.2.1 tab bar fix. The cause was never reproduced. If the tab bar vanishes again, ask the owner for a screenshot
  and the phone model.
- The 5.2.1 zoom fix on Idan's and Tal's iPhones. Checked in Chrome at phone size with real touches: 5.2 zooms five times when
  two thumbs spread, 5.2.1 does not. No iPhone was at hand.
- The 5.2 fights between two real phones: how quickly presses answer on the home Wi-Fi, an iPhone against an Android, and
  whether two phones reach each other when one is on mobile data (there is no relay server, so some networks will refuse).
  Checked with two windows and two separate browser profiles on one PC, also with delay and lost packets added.
- The 5.1 game on real phones: how it plays and how smooth it is, the sounds, the picture turned for an iPhone whose screen
  does not rotate, full screen and sideways on Android, and the back button. Checked in the preview at phone sizes, in
  English and Hebrew, upright and sideways, and during a practice night.
- The 5.0 key on the crew's own phones: that all of them show the new fighters. The hand-over itself works: on 2026-12-15 a
  browser that joined a test crew on the real database received the key by itself.
- The 5.0 arena at full speed on the real screen, a real night through it, and its sounds by ear. Checked frame by frame in
  the preview with the demo.
- The 4.7 perfect votes on real phones: each fighter seeing **Approve** and **Reject** only for themselves, the
  voters' phones buzzing, and a request on a finished night reaching the others through Ringside. Checked in a
  practice night (one phone voting for everyone) and with `tools/check-rules.mjs`.
- The 4.6 perfects on the real crew: that the first night is still the last finished one (so its log offers
  **Perfect**), and that the owner's perfect over Tal shows on the Table (Perf column, Nights, records), on Tal's
  and the owner's cards, and on Ringside. Checked in a practice night only.
- The 4.3 keep-awake on a real screen. iPhones need iOS 18.4 or later in the home-screen app (Safari works from 16.4).

- The 4.5 arena screen in real time on the PC. The owner saw the first build and said "it looks smooth". Since
  then the room, the crowd and the fight have been rebuilt (5.0), and nobody has watched that at full
  speed: the preview pane was hidden, which runs a page at about one frame a second, so every part was checked
  frame by frame with a hand-stepped clock. One measurement was taken with the pane showing, at 1600 × 1000 while
  two fighters sparred: 60 frames a second over four seconds, no frame longer than 18 ms. Still to see on the real
  screen (1920 × 1200, full screen): that it stays smooth, how the sparring reads at full speed (strikes landing, the hit, block and dodge moves, three in a row), Full screen,
  and a whole night through it with real phones reporting.
- The stepping. Measured in the preview with a hand-stepped clock: while a step plays, the planted foot moves at
  about 0.15 m/s (it slid at about 0.5 m/s before), and the two stay within about 0.9 m of the middle of the ring.
  One thing is left: Tal's capoeira stance stands far from the boxing moves, so when a move starts from his
  stance his feet sweep for about a tenth of a second. The other three do not show it. A wider fix would be a
  second, boxing-like stance for Tal in the arena; the owner has not been asked.
- The arena's reactions (fire, bruises, ribbons, tie marks). Played in a practice night in the preview: a
  16-match night with a six-win streak, streaks broken, a losing streak ended, a nemesis met and beaten, two
  fighters level at the top, and the tie-break ribbon on the podium; in English, and one ribbon in Hebrew. Nobody
  has watched it on the real screen, and the look of the fire and the bruises is the owner's to judge.
- The bruises as redone on 2026-12-12. Checked in the preview on all four fighters, standing with nine losses and
  moving in the ring with two to six, frame by frame: the marks sit on the eyes, cheeks, nose, lip and jaw and are
  in the same place in every frame; none on hair, glasses or clothes; body bruises only where the body is bare
  (Avsha's chest and arms, Kiko's and Tal's forearms; Idan is covered, so he has them on the face only). A frame
  of the whole arena took 1.9 ms with the marks and 1.8 ms without. Nobody has watched it at full speed.
- The fire and the bruises on the phones. Checked in the preview at 375 × 812 in a practice night, by enlarging
  the picture around each fighter: a glow at two wins, fire at three that grows to six, in the blue corner and in
  the red one; marks on the faces and on Avsha's bare chest; the same on a fighter's card and on the podium;
  nobody marked outside a night. Also checked there: with less motion asked for (the setting was imitated) a
  card showed the glow and the marks and no flames, and with a shader broken on purpose the fighters showed plain
  and nothing else failed. **Not checked on a real phone**: whether every phone's graphics chip takes the
  material, how the fire looks on a real screen, and what it costs in frame rate and battery on the older
  phones. On this PC a picture of the arena took 1.9 ms, which says nothing about a phone. If a phone shows
  plain fighters where others burn, its console has a line starting "fighter3d: a shader was refused".
- The skin tone. Avsha, Kiko and Idan now measure the same as Tal on the cheeks and nose (about rgb 161, 125, 107;
  they were about 188, 149, 130), in the phone models and the arena models. Looked at in the arena and on the
  Fight tab at phone size. Whether it is the tone the owner meant is theirs to say. The phone models as they were
  are in the commits up to 4.4; the arena models of 4.5 are in the commits up to 4.7.
- PINs. A practice night has no PINs, so two things were checked by reading the code, not by tapping: that a
  second device becomes a fighter by entering that fighter's PIN, and that no card offers to reset one. Check
  both on the real crew (the owner's phone and the PC) or on the test crew.
- The Demo button: in the preview it started, played a knockout by itself, moved to the next match, stopped, and
  saved nothing. The owner has not used it.
- The desktop shortcut: the launcher was run on a spare port (its own window opened, it started the local server
  and stopped it again when the window closed). The owner has not double-clicked the shortcut yet, and the
  window has not been seen full screen. Since the release it opens the published app (`-Live`): that kind was
  not run here, and its first start asks for the crew code (the window keeps its own data).

Ask the owner how the last fight night went, and move each item out of this list once it is confirmed.

## Decisions the crew relies on

Do not change these without asking the owner:

- **Joining a night.** A fighter entered by someone else must approve taking part: each fighter checks in from their
  own phone, and no result is recorded for someone who has not checked in. The owner's words: "I don't want them to
  start nights just to see what happens."
- **Results** (2026-12-16, for 5.6): "nothing advances until each match is settled, no next in line fighters showing up before a lost is approved or
  anything else that might cause confusion and miss clicks", and "Clicking on I lost no longer progresses to the next match but needs the
  winner's approval as well". So both fighters agree on every result. If they do not, the others vote.
- **The popup** (2026-12-16): "what about a popup when clicking on I won/lost asking if perfect and how many".
- **Sitting out during a streak** (2026-12-16): "I understand it will break the streak but the option should be presented and left for the
  consideration of the winner". After seeing it: "the sit out option shouldn't be an additional click, sitting out might happen once a night"; it is there
  "as soon as his win is settled until the next i win/lost is clicked", and "the next in line is replacing him against his would be opponent".
- **Sweeps** (2026-12-16): "the number of times a player managed to win against all other players playing that night in a row. for example, my 11 win streak is 3 full
  swipes". In every table, by night and all time.
- **Tags** (2026-12-16): a popup "with a very short description if needed and the score to beat", and "negative ones as well so you're encouraged to set personal
  goals in order to get rid of them".
- **Colour** (2026-12-16): "refrain from using any shade of brown in our projects unless necessary".
- **Round icons** (2026-12-16) lead to the profile "wherever possible".
- **Text** (2026-12-16, "a rule in all my projects"): "don't use text where visual ques can do it just as well or better". Before adding a
  line of text, see whether position, colour, an icon or the control itself already says it.
- **The films** (2026-12-16): "always use video gen, never the game's 3d models", for every trailer and recap after the second night's.
  On 2026-12-19, for the third night's trailer: "don't use fast low quality renders", "seamless transitions between scenes for video and audio, no sudden
  music cuts". How that is done is in the private folder, in the skill `skills/fight-night-video/` (`recap/README.md` says how to link it on a new computer).
  On 2026-12-23, after the third night's recap: next time "fast low quality scenes for testing and reiterating before the full quality render". So the owner sees and
  approves quick test scenes first, the invented characters above all, and only the finished film is rendered in full quality.
  On 2026-12-26, about the hits in the fourth night's trailer: "use the full strikes and file it for future videos". The same day the owner asked for a
  "fight night video" skill, so that what was learned is "documented in a clear, easy to access way", and for a checker of picture and sound: "skill then
  checker". Both are in the private folder; every film goes through the checker before the owner gets it.
  On 2026-12-30, about the fights in the fourth night's recap: "let's set it as our new standard and we'll continue improving from here".
- **Ending a night.** Ending needs two checked-in fighters ("2 at least"). One exception from 5.3: the owner opened a finished night
  again by mistake after the others had left (2026-12-16, "please end the night"), so whoever opens one again can close it
  alone while nothing was played since. Every phone then shows a sign-off with the
  final score, and the champion picks the shame gear for last place there.
- **Fight screen.** It must make it obvious where to declare a win or a loss, while keeping the surrounding information
  one tap away.
- **Title belt and trophy.** The belt belongs to the winner of the last finished night and passes only when a night
  ends, never per fight. The all-time trophy goes to the leader of the all-time table.
- **Corner colours.** 1P (left, `#c1`) is blue and 2P (right, `#c2`) is red, everywhere the two corners appear.
- **The crew's films** (2026-12-16): the owner said the trailer and the recap "might evolve to a permanent thing as a series" and said yes to a
  place in the app where only the crew can watch them.
- **Past nights and the graph** (2026-12-16): "there's no way to see head to head results of each fight night after ending the night, only all
  time. a graph over time maybe as well, both in the table tab, clean and easy to read". Built as 5.4. What the graph shows (wins minus losses)
  was chosen here, not by the owner.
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
  - Skin tone (2026-12-12): "make the skin tone of all models except Tal's darker like Tal's (none of us has light
    skin)". Tal's tone is the measure, on the phones and in the arena ("also the darker skin tone in case it's
    limited to the arena"). A fighter that is rebuilt or added gets it with `tools/skin-tone.py`.
- **Perfects** (2026-12-12): "in one of the matches against Tal, one round was a perfect. Tal clicked "I lost"
  first and I didn't see an option to enter that perfect round as the app progressed to the next match". Asked
  whether to make perfects one tap on the last result and possible from the match log, the owner said "yes, build
  both and I'd like the app and leaderboard to mention my one perfect over Tal in the first night". A perfect can
  also go on the last finished night until the next one starts; older nights stay as they were.
  Then: "I don't want them to start marking perfects, from now on clicking on perfect requires 2 other players to
  approve, like when voting to change a match's result". With fewer than two other fighters in, all of them approve.
  On 2026-12-16: "on the last match idan defeated tal but tal won the 2nd round perfect, there was no option to register a perfect
  for the overall loser, only the winner". From 5.3 both can have one, with the same approvals.
  From 5.6 (2026-12-16: "we need a better, clearer system to register the wins/loses and perfects", and "the perfect counter shows 3 although
  impossible") a perfect comes with the result and counts when the other fighter agrees to that. Asked for later, the one it was scored against
  is enough, or two others. Two at most for the winner, one for the one who lost.
- **Where "I lost" stands** (2026-12-16, the crew): "the button "i lost" is on the right side but the request to confirm switches to
  the left which is confusing". Both stand on the same side.
- **Whose phone.** Once every fighter has their own profile, the cards of the other fighters do not offer "This is
  me" any more ("which isn't necessary now that each have his correct profile"). Changing whose phone it is lives
  in the menu.
- **Asked for, not decided yet** (first night): Tal wants the Tekken character each fighter played to be logged
  (they play on random). The owner fears one more thing to tap: "they needed many reminders after each match to
  click win/lose". Proposals were made on 2026-12-11; nothing is agreed.
- **The PC.** The owner wants something that shows off the new, powerful PC ("I'd love to find a way to flex that
  in this app"). Four ideas were offered on 2026-12-11: an arena screen, a ring announcer, an automatic referee,
  and rendered extras for the phones. Asked whether the PC is in the room on fight night with its own screen free,
  the owner said "Yes, it is", and the arena screen was built as version 4.5. It only shows: results stay on the
  phones. The owner has not said anything about the other three ideas.
- **The arena screen** (the owner, 2026-12-11, after seeing the first build):
  - "the models should fight/tussle between themselves during a match until a winner is set. seeing them standing
    almost still isn't too impressive". So they spar while a match is on. The sparring decides nothing: who lands
    what is random, and the result still comes only from the phones.
  - "I saw reactions to hits in mixamo, maybe we can use them so one hits the other reacts", and "add more
    punch/kick animations to spice it up". The one struck answers with a Mixamo move, and each fighter has eight
    strikes there.
  - "the crowd is too simple" (about the first crowd, made of plain shapes). It is now standing figures that move.
  - "it looks smooth but I don't have a way to see anything but the idle animations". Hence the Demo button.
  - "can you create a web app I can use on this computer, so I can quickly bring it up in the desktop without
    extra steps". Hence the desktop shortcut.
  - "the animations and rythm are good but the models seem to float on the ring without moving their legs". So
    they move by stepping: every move across the floor is a Mixamo step whose feet stay planted.
  - "the arena screen should react to how the fight night is going in creative ways, maybe a fiery glow on the
    model that intensifies when winning matches in a streak, banners when a winning streak is stopped or a losing
    streak ends, visible bruises on the models as the night progresses especially noticeable on the ones who lost
    most, tie breakers, nemesis, any other ideas you might have". What was built from that:
    - fire: a glow from two wins in a row, flames and firelight from three, growing until six, and orange all
      the way (the fighter must still be seen);
    - bruises: one more mark for every loss that night (cheek, black eye, nose, cut and graze, jaw, second eye
      and lip), and bruises on the body where it is bare;
    - ribbons before a fight (for the lead, tie-breaker, nemesis, on fire, due a win, decider, rematch) and after
      it (streak broken, nemesis beaten, at last, new leader, revenge, one-way traffic), and on the podium how a
      tie at the top was decided;
    - the hall is louder the more is at stake.

    All of it only shows what the results already say. The night rules and the table order are untouched, and the
    corners keep their colours.
  - On 2026-12-12, about the bruises:
    - "please remove the head bandage, it looks like a stripe of white paint on their heads". The bandage is gone,
      and the plaster with it, for the same reason. Nothing is stuck on a fighter: the marks are bruises and blood.
    - "the bruises seem to move around the models body" and "bruises also appear on cloths and hair". A mark is
      tied to the skin itself and shows on bare skin only.
  - "do any of these changes can be implemented in the app as well? new animations, the fiery glow etc"
    (2026-12-12). The answer given: the fire and the bruises can go to the phones as they are (the phone models
    have the same body, and nothing more is downloaded); sparring needs the fifteen extra moves, about 0.35 MB
    more for each fighter, and the sparring code. The fire and the bruises were recommended first, and the owner
    said "yes, do it": they are on the phones from 4.5. Sparring on the phones and the ribbons there were not
    asked for and are not built.
  - On 2026-12-16, after a night with it: "the tables should be larger, especially the numbers, reduce the models size if needed, coz we
    need another table of wins/loses of each player vs each other player, as in the app, also when a match begins, another table shows
    of the opponents tonight's stats vs each other, all time stats and any other data worthy to present, nemesis, perfects", and
    "basically the arena screen appeal will be more about clear and well presented data and less about the models fighting although
    i'd like to keep that". That is the 5.3 layout.
- **The fighting game** (the owner, 2026-12-15): "I want to implement the new models in the app and arena screen, and
  whatever else is importable and can improve the existing, new animations, new backgrounds, the arena screen can actually
  "play" the game instead of the current more limited setup". That is 5.0. The result still comes only from the phones.
  The playable game itself ran on the owner's PC only.
  - "let's add the playable game inside the app" (2026-12-15). That is 5.1.
  - "let's add playing against each other from two phones" (2026-12-15). That is 5.2.
  - After seeing it (2026-12-15): "the grabs are still clunky, the bodies are too rigid of both the grabber and the
    grabee". The throws are now `game/grapple.js`: planted feet, hands that really hold, a body with weight.
  - "the super isn't flowing smoothly to the video like a continuation of the fight". The films now begin with the
    game's own picture of the blow and end with its picture of the fighter on the floor.
  - "the crowd is too much, please change it from a stadium crowd to a couple of hundreds at most".
  - On the new look being public: the crew "are fine with it but does it have to be public?" It does not: the files are
    locked, as above.
- **PINs and devices** (the owner, 2026-12-11):
  - "I see an option to change another player's pin code when viewing their profile which shouldn't be allowed".
    Nobody can change or reset another fighter's PIN in the app. A fighter changes their own (their card, Edit
    profile, Change PIN; the old one is not asked for on a device that is already theirs). A PIN that is forgotten
    on every device is cleared by the owner in the Firebase console (see `SETUP.md`, "First run"). The owner has
    not said whether they want a way inside the app for that.
  - "I want to login to the pc app as myself but I'm logged in on another device. I'd like to login in both". A
    fighter can be on any number of devices: each one asks for that fighter's PIN once, and none signs the others
    out.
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
   crew's real results. Check Hebrew too when text changed. The arena screen is tested at desktop size
   (1600 × 1000), also in a practice night.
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
