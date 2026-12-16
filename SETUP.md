# Fight Night Referee: app setup

The app is a set of static files (an installable web app). It needs two free services:
**Firebase** to sync the crew's phones, and a **web host** for the files (GitHub Pages).

## 1. Firebase (about 10 minutes, once)

1. Go to https://console.firebase.google.com and sign in with a Google account.
2. **Create a project** (any name, e.g. `fight-night`). Google Analytics is not needed.
3. **Build → Firestore Database → Create database.** The wizard has four steps:
   1. Edition: **Standard edition** (the free tier; Enterprise needs billing).
   2. Database ID: leave `(default)`. Location: `me-west1 (Tel Aviv)` (it can't be changed later).
   3. Rules: **Start in production mode**.
   4. Scheduled backups: skip (they need the paid plan). Click **Create**.

   Then open the **Rules** tab → **Edit rules**, replace everything with the contents of
   `firestore.rules`, and click **Publish**.
4. **Build → Authentication → Get started**, then **Sign-in method → Anonymous**, switch **Enable** on, **Save**.
   Leave "Auto clean-up" off.
5. **Project settings (gear icon) → General → Your apps → the `</>` (Web) button.**
   Give it a nickname, leave "Firebase Hosting" unticked, click **Register app**.
6. Copy the `firebaseConfig = { ... }` object it shows and paste it into `config.js`:

   ```js
   window.FNR_FIREBASE = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };
   ```

   This config is meant to be public in web apps. What protects the data is the rules
   from step 3 plus the crew code, which never appears in the files.

## 2. Hosting

Put the contents of this folder on any static HTTPS host. GitHub Pages is free:
a repository with these files, then Settings → Pages → Deploy from branch → `main` / root.

## 3. First run

1. Open the site on your phone and tap **Start a new crew**. It creates Avsha, Kiko, Idan and Tal.
2. Tap **Invite** and send the link to the others.
3. Everyone opens the link, adds the app to the home screen
   (iPhone: Share → Add to Home Screen; Android: Install), picks their fighter and sets a 4-digit PIN.
   If the installed app asks for a crew code, it's shown on the Invite screen.

The same fighter on a second device (a new phone, or the PC that shows the arena): join the crew there, tap
**Who are you?**, pick the fighter and enter their PIN. The first device stays signed in.

A forgotten PIN: on a device that is still that fighter's, open their card, **Edit profile → Change PIN** (the old
one is not asked for). Nobody else can change it in the app. If no such device is left, whoever owns the Firebase
project opens **Firestore Database → `groups` → the crew's document → `players` → that fighter** and deletes the
field `pinHash`; the fighter then picks themself again and sets a new PIN.

Want to try it first? Tap **Try a practice night** (on the join screen, under "Who's playing tonight?",
in the menu (the ⋯ button), or in the Line-up sheet during a night). It copies the crew into a sandbox on that phone only: nothing is
sent to Firebase and nothing counts. You can tap for everyone there. **Exit practice** wipes it.

## How the app is laid out

Four tabs at the bottom:

- **Fight**: the two who fight, and under them the one thing this phone can do now. Every phone is in the same stage ("A fight, stage by
  stage" below), and what is asked always stands in the same two places. The screen stays on while this tab is open (with no night running,
  it may sleep again after ten minutes without a touch). The list button beside the line opens the **Line-up**: late arrivals, the order of
  those who wait, sitting out and coming back, removing a player, swapping corners, ending the night.
- **Crew**: everyone's fighter card, rating and rivalries.
- **Table**: the title belt, the all-time trophy, standings with ratings, head to head, records and past nights (with their recap picture).
  **Past nights** shows the final table and head to head of any finished night; **All time** has a graph.
- **Ringside**: open all week, and the place of the crew's films (trailers and recaps). Set the next date and say who's in, talk trash, call someone out for a grudge
  match (if accepted, it is the first fight of the next night), and predict the next night.

Everything on Table and Ringside is worked out from the match log, so nothing can be edited by hand:

- **Title belt**: it belongs to the champion of the last finished night and changes hands only when a night
  ends. A tie at the top goes to whoever won between the tied fighters that night, then to the current holder.
- **Past nights and the graph** (`renderPick()`, `renderTrend()`). A past night is ranked exactly as it was closed (`league()`), with the
  columns of the sign-off. The graph adds up each fighter's wins minus losses, night after night, from 0. The other two candidates were
  tried: wins alone only go up, and the rating is pulled back towards 1000 all the time, so after 50 nights it is a tangle. Every line has its
  fighter's name at its end; two fighters whose colours are hard to tell apart (the default green and teal) also get a different stroke. Tap
  the graph for one night and the way to its page, or a name to fade the others. Time runs left to right in Hebrew too.
- **All-time trophy**: whoever leads the all-time table holds it. It stands at their feet in 3D and shows as a
  small cup next to their name and on their crew photo.
- **Rating**: everyone starts at 1000; beating someone rated above you moves you more.
- **Shame gear**: whoever tops a night picks what last place wears until the next night ends.
- **Predictions**: 3 points for calling who tops the night, 2 for who gets perfected.

### A fight, stage by stage (from version 5.6; nights with `v:7` from version 5.7)

`stageOf()` in `index.html` says which stage a night is in, and `fold1()` enforces it. Nothing moves on before a stage is over.

1. `fight`. Tap the winner: their half of the card, or the button under it (**I won** and **I lost** in one's own fight, names for everybody
   else). A popup on that phone only asks about perfect rounds, as stars under each fighter: two at most for the winner and one for the
   one who lost, because a match goes to the first with two rounds. Nothing is sent before its button is tapped.
2. `pend`. The same two stay on every phone, the winner lit and the other one faded, until the **other one of the two** agrees to the whole
   report, stars included. "I lost" waits for the winner in the same way. Somebody else's report waits for the loser. **No** opens what can
   be wrong: no perfect (the result stands without it), the other one won, or the match does not count (the last two go to a vote). Whoever
   reported it can take it back. After half a minute somebody who was not in the fight can answer. Two equal reports from the two
   fighters are an agreement.
   From 5.7 the one who answers can change the stars on the question itself. One star fewer against them: agreed without it (`np`). One more:
   the result stands, and the star is asked of the other one at once, in the middle of their screen (`askNow()`).
3. Agreed: the next fight is on at once and nobody has to tap for it. For as long as the knockout plays (`KO_MS`) every phone still shows the two of it,
   **K.O.** and who won (`ko`, only on the screen; nothing in the log waits for it). Until the next fight is reported the winner's phone has **Sit out**, at the
   bottom left where those who wait have theirs (`canRest()`); the crossed-out flame says that it ends the streak. The next one in line then takes
   that corner against the same opponent. It can be undone from the message at the bottom.

On a 5.6 night (`v:6`) there was a break instead (`brk`): the winner tapped **Stay on** (event `go`) or **Sit out** after every fight, and the next
fight came up only then. The app still plays such a night to its end.

`vote` (contested, "Who won?"), `roll` (somebody has to check in) and `wait` (a corner is empty) can come in between. After every change the
buttons take no tap for a moment (0.9 s after something another phone did, 0.35 s after a tap here; `zoneUntil`), so a tap that was meant for
what stood there before is lost and not misread. On the second fight night two phones reporting the same fight a second apart put the
second report on the next fight four times, and a perfect asked for while a win was waiting went to the match before it. Both are now checks in
`tools/check-rules.mjs`.

A phone whose app is older than the night (`v` above its `NIGHT_V`) shows only a button to refresh. Versions up to 5.5 do not know this and would
show a `v:6` or `v:7` night wrongly. 5.6 shows the button to refresh on a `v:7` night.

**Perfect rounds** normally come with the result. One that was forgotten is asked for on any match of tonight (the last result
on the Fight tab, or the star beside a result in the **Match log** on Ringside), or in the log of the **last finished night** (Table, Nights,
Log) until the next night starts. It counts as soon as the fighter it was scored against says yes; without them it takes **two others**, as
from 4.7 to 5.5. Saying "they had one against me", or giving back one's own, needs nobody else. A request on a finished night shows at
the top of Ringside and as news there. Two rejections out of three end it, and the fighter who asked can take it back.

On nights from before 5.6 (`v:5`) every request takes two approvals, as it did then.

**The owner's correction** (from 5.6.1). When a perfect went to the wrong match, the owner can have it put right on a night of any version: a
`perffix` event (`of`, `pf`, `lf`, `p`) in that night's log. The app has no button for it; it is written by hand, at the owner's word. It
takes nothing out of the log and adds no vote: the log says who corrected which match, and Ringside has it as news.

In the log these are three events: `perfask` (with the voters, the checked-in fighters other than the one asking),
`pvote` and `pcancel`; `fold()` works them out next to the contests. A perfect of the one who lost the match is asked for
with `lperfask`, an event of its own: a phone with an older version passes over it, where it would have given a
`perfask` to the winner. In a match of `fold()`, `pf` are the winner's perfect rounds and `lf` the loser's. The older `perf` event (the perfect set at once)
still counts on nights from before 4.7 (`v` below 5), but only when it was written before 4.7 came out
(`PERF_VOTES` in `fold1()`), so an older version of the app can no longer set a perfect at once. Nights from 4.7 on
carry `v:5`. Older nights than the last one cannot be changed from the app (`perfOpen()` in `index.html`).

A night nobody ended closes itself after five quiet hours (it can be reopened from Ringside for 12 hours). A night that was
opened again by mistake is closed by the fighter who opened it, alone, as long as nothing was played since (`s.re` in
`fold1()`, from version 5.3). It then ends at the time it had really ended.

### Sweeps, tags and profiles (from version 5.7)

**A sweep** is everybody who is in tonight beaten in one run of wins. The next one starts from nobody, so 11 wins in a row against three others are
3 sweeps. Somebody who sits out still has to be beaten, somebody who was removed from the night does not, and it takes at least two others. `fold1()`
counts them (`rec.sw`), on every night there ever was, and no rule depends on it. They stand under the broom in every table (tonight, past nights, all time,
the sign-off, the arena), on the profile, in the records and on the recap picture.

**Tags** (`TAGS` in `index.html`). A yellow one is a record to take, a grey one is one to get rid of. Each is a number for every fighter; the first
place has it, with whoever is level, and nobody has it when all are level. The grey ones wear off: they look at the win rate, at the head to
head, or at the last `TAG_NIGHTS` (3) nights only. A tap on a tag opens a popup with everybody's number and the one it takes.

| Yellow | | Grey | |
|---|---|---|---|
| Tonight's champ, On fire | only while a night is on | Punching bag | lowest win rate, from 10 matches |
| Streak king | longest win streak, from 3 | Ice cold | longest losing streak, from 3, last 3 nights |
| Sweeper | most sweeps | Got perfected | most perfect rounds taken, last 3 nights |
| Perfectionist | most perfect rounds | Owned | furthest behind one opponent: 3 or more, from 5 meetings |
| Most nights won | | One-hit wonder | most losses right after a single win: 2 or more, last 3 nights |
| Streak breaker | most streaks of 3 or more ended | Chicken | most callouts ducked |
| Dragon slayer | most wins over whoever holds the trophy | | |
| Comeback kid | most wins right after 3 losses in a row or more | | |
| Fortune teller | most prediction points | | |

To add one: a line in `TAGS`, its name and one short line of text under `tg` in both languages.

**Round icons** lead to the fighter's profile everywhere (one click handler on `document`; `av()` marks them), except where the icon is part of a button that does
something else or stands in a form. A profile that was opened from another sheet closes back to it (`BACK`).

**The model on a profile** fills its frame: `measure()` in `fighter3d.js` takes the outline of the body over its idle move, and `fitSolo()` sets the camera to it.

### The arena screen (from version 4.5)

For a PC or a TV in the room: the night on a big screen, drawn with what a desktop graphics card can do. It only
shows. Results are still declared on the phones, and the night rules are untouched.

- **Opening it.** On a screen at least 900 pixels wide the menu has **Arena screen → Open**. Adding `?arena` to
  the address opens it directly, so it can be a bookmark: `https://avshan.github.io/fight-night/?arena`. The
  screen has to have joined the crew once, like a phone; it does not have to be anyone's phone. **Esc** closes it.
  The Close, Demo and Full screen buttons show when the mouse moves. The screen stays on while it is open.
- **A shortcut on the desktop.** `powershell -ExecutionPolicy Bypass -File tools\arena.ps1 -Install` makes a
  "Fight Night Arena" shortcut. Double-clicking it opens the arena full screen in a window of its own (Edge, or
  Chrome where there is no Edge, without the browser around it). **F11** leaves full screen, **Alt+F4** closes it.
  - As made above, it shows the copy of the app in this folder: it starts `tools/serve.py` if it is not running
    and stops it again when the window closes. Use this before a version is released.
  - Add `-Live` to make the shortcut open the published app instead. Use this on fight night.
  - The window keeps its own data (in `%LOCALAPPDATA%\FightNightArena`), apart from the everyday browser, so the
    crew code is asked for once, the first time, and once more after switching between the two kinds.
- **The layout** (from version 5.3: the numbers come first, the fight has a window of its own). Everything is measured in
  `em`, and 1em follows the window (`.arena` in `index.html`), so it fills a PC screen and a TV alike.
  - *Top left, the fight*: the ring, with the two names, tonight's records, streaks and the match number over it.
  - *Bottom left, this match* (`tapeHtml()`): it comes in row by row when a new pair steps in, and stays. Between the two
    tonight and all time, their perfects on each other, win % of all time, each one's nemesis (red when it is the other
    one), the chance to win by rating, and who won the last six meetings. The better number of a pair is bright. Its title
    says what is at stake, and after the result what it changed. After a night it is **The night in short**; with no night
    on, the crew's records.
  - *Top right, the table* (`arTableHtml()`): tonight's, or of all time when no night is on. A number that changes lights up.
  - *Bottom right, head to head* (`arH2hHtml()`): the row's fighter against the column's, all time large and tonight in
    yellow under it. The fight that is on has a yellow frame, and the one who leads a pair is bright.
  - *The strip below*: who is up next, and the last result.
  - With more than four fighters the two tables get smaller (`arSize()`).
- **The fight in it.** While a match is on the two spar:
  they move about and trade punches and kicks, which land, are blocked or are dodged, sometimes two or three in a
  row. It is only a show: what happens there is random and decides nothing. A result plays, from wherever they
  stand, as a close shot of the strike in slow motion, "K.O.", the fall, and then the winner from below with the
  wall behind them in their corner's colour. Taunts and the other pop-ups show as on the phones, and the announcer
  speaks if it is on. With no night running it shows the two who would open the next night and the all-time table.
  For 12 hours after a night ends it shows the champion and last place.
- **How it reacts to the night.** Everything here only shows what the results already say. The fire and the
  bruises show on the phones as well (see "Fire and bruises" under the 3D fighters).
  - *Fire.* A fighter with two wins in a row glows at the edges. From three they burn: flames climb them and their
    light falls on the ring. It grows with every win up to six. Beyond that the flames turn a little more yellow,
    never white: the fighter must still be seen.
  - *Bruises.* Every loss that night leaves a mark that stays: a red cheek, a black eye, a bloody nose, a cut
    beside the other eye and a graze on the cheekbone, a bruised jaw, the other eye and a split lip; bruises on
    the body as well. They show on bare skin only (hair, glasses, clothes and gloves stay clean), they stay on the
    same patch of skin however the fighter moves, and nothing is stuck on: no plaster and no bandage. Each fighter
    is always marked on the same side.
  - *What is at stake.* When two step in, the title over their numbers says it (a ribbon over the ring before 5.3): **For the lead** or **Tie-breaker** (they are
    level on wins and losses), **Nemesis** (the all-time record between them, from the card), **On fire** (three
    wins in a row or more), **Due a win** (three losses in a row or more), **Decider**, **Rematch**. After the
    result: **Streak broken**, **Nemesis beaten**, **At last** (a losing streak ended), **New leader**,
    **Revenge**, **One-way traffic**. On the podium a ribbon says how a tie at the top was decided.
  - *The table* marks fighters who are level on wins and losses with `=`.
  - *The crowd* is louder the more is at stake.
- **Demo.** With no night running, the **Demo** button plays a made-up night by itself: the crew's fighters fight,
  and every 9 to 16 seconds one of them wins. Nothing is saved or sent, and it stops when a real night starts, when
  the button is pressed again, or when the arena is closed.
- **The fight** (from version 5.0) is the crew's fighting game, not a scripted spar. While a match is on, two computer
  players of `game/engine.js` fight with everything the game has (combos, throws, counters, specials). Nobody can be
  knocked out and nothing is decided there. When the result comes in from the phones, the winner ends it with their
  super: its film (`game/cine/super_<winner>_<loser>.mp4`), the fall, the celebration. The film grows out of the fight: as
  the blow lands time slows, the room goes dark and the camera swings round to the place the film's first picture was
  taken from (`startCine()` in `engine.js`, `swing()` in `arena.js`), and its last picture is the game's own again. The big screen behind the ring
  shows the two fighters' home grounds (`game/stages/`). **Sound on** plays the fight's own sounds; it is off until
  asked for, because the room hears the real game.
- **The code.** `arena.js` builds the room, the lights, the crowd and the cameras, and runs the game's engine on the
  bodies that stand on the duel stage of `fighter3d.js` (`mount`, `meet()`, `act()`). That stage calls such a fighter
  "driven": the engine moves the body, the stage keeps the belt, the shame gear, the fire and the bruises on it.
  `decide()` is a result coming in, `show()` the film, `over()` the next pair. The words over the picture are
  `renderArena()` in `index.html`, and the demo is `startDemo()` there. `arena.js` and `game/` are loaded on demand and
  are not in the offline shell of `sw.js`; the worker keeps a copy once they have been opened. The
  people around the ring are 27 groups of seven (`game/crowd/people_1..3.webp`, 24 pictures each: watching, arms going up,
  cheering); `people()` decides for each group what it does.
- **The `game/` folder.** `engine.js` (fighters, moves, rules, computer players), `grapple.js` (the throws: a choreography
  for both bodies, with the limbs of the one thrown simulated), `fx.js` (the effects of the specials;
  not the app's own `fx.js`), `sound.js`, `moves.json` (when and where each strike lands), `fx/` (fire, explosion, smoke
  and dust pictures), `cine/` (twelve films, about 1 MB each), `sfx/`, `stages/`, `crowd/`. The engine is shared with the
  phone game the owner is trying out, which is not in this repository.
  - The scoreboard sends two numbers with each fighter (`heat`, the wins in a row, and `hurt`, the losses tonight,
    in `spec3d()`), and `stakes(k)` for the fight that is on. `fx.js` turns the two numbers into the fire and the
    bruises, for the arena and for the phones (`wearFx()`, called for each fighter in every picture): the fighter
    gets a copy of their material that is extended for it (`dress()`; `undress()` gives the model its own back),
    and the marks are listed in `MARKS` (face) and `SCUFFS` (body) at the top of the file. They need no painted
    textures and fit any fighter built on the same rig. The arena adds the firelight itself (`wear()` in
    `arena.js`).
  - A mark belongs to the model as it was made (its rest pose), not to where a bone is at the moment: the shader
    looks at each point's place before any move bends it, so a mark cannot slide. A face mark is a direction from
    the middle of the face, which `dress()` measures from the tip of the nose (the top of the hair is no measure:
    it is different on everyone). A body mark is a small ball at a place along a bone.
  - Marks show on bare skin only. `skinOf()` reads the colour of the fighter's skin from the cheeks and the nose
    in their own texture, decides for every point of the mesh whether it has that colour, and smooths that over
    the surface (the `fxBareAt` attribute), so that a light strand of hair or a tan sleeve is not skin. A body
    mark that lands on cloth is not shown at all.
  - What is at stake and what a result changed are `taleBefore()` and `taleAfter()` in `index.html`; their texts are the `tale…` strings.
- **The arena's fighters.** The arena loads `fighters/hq/<name>.glb` (`hq` in `fighters.js`), 1.8 to 2.3 MB each, with
  2048-pixel textures and every clip the game uses. A phone loads them only when somebody plays the game. `tools/game-fighters.ps1` builds both kinds
  from the private folder (Blender, then `build-fighter.mjs`) and holds the recipe: which Mixamo move is which clip. It
  writes `game/moves.json` itself; the HIT line of a phone fighter's strike goes into `fighters.js` by hand.
- **The locked files.** What shows the crew's faces (`fighters/*.glb`, `fighters/hq/*.glb`, `game/cine/*`, `game/faces/*`) is in git only as
  `<file>.bin`, encrypted with AES-256-GCM; `.gitignore` keeps the files themselves out. `node tools/lock.mjs` makes the
  `.bin` files after any change. Its key is `look-key.txt` in the private folder: never commit it, print it or put it in a
  chat. `vault.js` fetches and opens the files in the browser. A device keeps the key in its storage (`fnr.look`); it gets
  it from the crew's data (`groups/<crew code>/keys/look`) or from an address that ends in `#look=<key>`, and a device that
  was given the key that way hands it to the crew. Without the key the app shows photos or initials. On the PC that has
  the plain files, the test server uses those when there is no key. To change the key, delete `look-key.txt`, run the tool
  again, release, and open the new address once.
- **Testing.** In a practice night in the preview at desktop size (1600 × 1000). A hidden preview pane runs a page
  at about one frame a second, so timed sequences are checked by stepping the clock by hand.

### The game in the app (from version 5.1)

`openPlay()` in `index.html` puts an empty element over the app and hands it to `createGame()` in `game/play.js`, which is
loaded only then. `closePlay()` throws everything away again (the 3D context, the sounds, the listeners); the 3D stage of
the match card is dropped meanwhile, so a phone never draws both.

- **The front end** (`play.js`) has the menus, the buttons, the camera, the sound and the films; the fight is `engine.js`,
  the same as in the arena. Its markup and styles are in a shadow tree, apart from the app's. All its words are `gm…` in
  `STR`, in both languages. Calls during a fight (ROUND 1, K.O.) and the names of moves stay in English.
- **Sideways.** The game is always wider than high. On Android it goes full screen and turns the screen itself. An iPhone does
  not let a page do that: while the window is upright the picture is turned a quarter (`layout()`, class `turned`), the pad
  reads the thumb turned as well, and the notch margins move along.
- **No zoom** (from version 5.2.1). An iPhone zooms a page for a pinch or a double tap whatever the page asks for, and two thumbs
  that play do both. So the game cancels the touches themselves (`theirs()` in `play.js`: all but buttons and lists that scroll)
  and the iPhone's own `gesture…` events, and while it is open the viewport tag allows no zoom, which also undoes an earlier one.
  If a page is zoomed all the same, `layout()` makes the picture smaller by as much and moves it to the part that shows
  (`visualViewport`). Measure the screen there only with `visualViewport`: `innerWidth` is not the same thing on every phone.
- **The night comes first.** `callPlay()` tells the game when this phone's fighter is up or has something to answer. The fight
  is paused and a bar offers **Go to the night** or **Keep playing**. It only speaks up when that changes.
- **Two phones** (from version 5.2, `game/net.js`).
  - *Finding each other.* **Look for a fight** writes an invitation to `groups/<crew code>/duels`; every other phone of the crew
    shows a bar. It is renewed every 40 seconds while its phone waits and counts as gone after two and a half minutes.
    Whoever takes it first gets it (a transaction). The two exchange their addresses through that document, which is then
    deleted. From there on they talk directly (WebRTC). Google's and Cloudflare's public STUN servers tell each phone its own
    address; there is no relay (TURN) server, so two strict mobile networks may not reach each other. The same Wi-Fi does.
  - *The same fight twice.* Both phones run `engine.js` themselves and exchange only button presses. A press takes effect 2 to 10
    sixtieths of a second later on both (`lag`, measured all the time), and a step is taken only when both presses for it are
    there. So the engine must come out the same on both: in it, never use `Math.random`, the clock or anything that depends on
    how often a picture is drawn; round what is read off a pose (`fix()`). Random numbers come from `rand()`, whose seed both share.
  - *Staying the same.* Every 20 steps both compare one number for the whole fight (`engine.sum()`). If it ever differs, the one
    who invited sends the whole fight (`save()`, `load()`) and the other carries on from that.
  - *Versions.* `NET` in `net.js` goes up whenever the fight or the messages change, so that an old app cannot join a new one.
  - *Testing.* In a practice night on localhost two windows can play each other (they share the invitations through the
    browser's storage). For the real database use a separate test crew.
- **Back.** The phone's back button pauses a fight, and leaves the game the second time. iPhones have no such button, and
  there no history entry is made, so that a thumb at the edge cannot swipe the game away.
- **What a phone downloads** for a first fight is about 9 MB (two fighters, one stage, effects, sounds, films of the
  pair), kept by the service worker after that. Each new opponent adds about 4 MB.
- **On the device:** the level and the sound are remembered (`fnr.play.level`, `fnr.play.sound`).
- **Testing.** `?play` opens it at once. On localhost `window.__play` is the running game: `__play.game.hold = true` stops the
  clock, `__play.engine.sim(n)` runs n sixtieths of a second, `__play.shot()` draws, `__play.game.dummy = 'stand'` gives an
  opponent who does nothing.

### The crew's films (from version 5.5)

The trailer before a fight night and the recap after it. They stand on Ringside (**Films**), each is news in the feed when it comes out,
and a past night's page in the Table tab has buttons for its own. `films/films.js` is the list, with a note on every field.

- **Adding one.** Put `<night>-recap.mp4` and its still `<night>-recap.webp` (640 × 360) into `films/` in the private folder, run
  `node tools/lock.mjs`, add the entry to `films/films.js` with the size the tool prints, raise the versions and release. The private
  folder has a script that makes both files from a finished film (`recap/README.md`).
- **Only for the crew.** Both files are locked (`vault.js`, "The locked files" above). A phone without the crew's key does not show the
  shelf at all. The list itself is readable: dates and lengths, no names.
- **Watching.** A film is fetched whole, opened in memory and let go of when it is closed. `sw.js` keeps the stills for offline use, but
  never a film.
- **Room.** Keep a film at 720 high and around 15 MB. GitHub Pages allows about 1 GB for the whole site: at about 25 MB a night that
  is some 40 nights, and then the oldest films have to go from `films/`.

### How a night runs (from version 4.2)

- **Roll call.** Whoever starts the night is in. Every other fighter taps **I'm in** on their own phone (or
  **Not tonight**, which takes them off the line-up). No result can be recorded for a fighter who has not checked
  in. If someone in a corner is not there, anyone can sit them out.
- **Both fighters agree on a result** (nights from 5.6; see "A fight, stage by stage"). On older nights **I lost** from the loser's own phone
  counted at once and any other report waited for the loser.
- **Ending takes two.** Two checked-in fighters have to ask (one is enough while nothing was played, when only
  one fighter is checked in, or for the one who opened a finished night again and nothing was played since). A new result or **Keep playing** cancels the request.
- **Sign-off.** When the night ends, every phone shows the final score: champion, belt, trophy, table and last
  place. The champion picks the shame gear there, and the sign-off comes up once more on every phone when they do.
- **Sitting out.** A fighter who sits out keeps their place in the night and is skipped; **Back in** puts them at
  the end of the line. The winner has **Sit out** on their phone until the next fight is reported, and it ends a streak.
- A night keeps the rules of the app version that started it, so everyone should be on the same version before a
  night starts. Practice mode and a phone without Firebase check everyone in and let one phone tap for all.
- If the 3D fighters turn into white boxes after the phone slept, the app rebuilds the picture by itself. The menu
  also has **Reload the app**, and turning 3D off and on does the same.
Ringside activity is stored next to the nights, under `groups/<crew code>/feed/<year>`; the rules above already cover it.

## 3D fighters (optional)

A player with a 3D model stands in their corner of the match card, wears the belt and the shame gear,
and reacts to wins and losses. Players without a model keep their photo.

1. Put the model in the `fighters` folder as a **GLB** file: a rigged character, standing on the ground,
   facing forward. Keep it small for phones (about 1–3 MB).
2. Add a line for the player in `fighters/fighters.js`. The key is the player's id: their name in lower case.

   ```js
   window.FNR_FIGHTERS = {
     kiko: { glb: 'fighters/kiko.glb' }
   };
   ```

   Animations inside the model that are named `idle`, `win`, `lose` and `strike` are picked up on their own. To use
   other names or separate files, add `clips: { idle: ..., win: ..., lose: ... }`: each entry is the name of an
   animation inside the model or a separate GLB that holds it. Without animations the fighter still breathes, hops
   on a win and falls on a loss.

   A fighter with a `strike` (a punch or a kick) throws it when they win, the loser goes down as it lands, and the
   win move follows. For that, `fighters.js` also says when and where the strike lands: `hit` (seconds into the
   move), `reach` and `side` (metres in front of the fighter and to their left). `mixamo_fighter.py` prints the three
   numbers on its `HIT` line. A winner without a strike just celebrates while the loser falls, as before 4.4.
3. Bump `VERSION` in `sw.js` and upload. The 3D library (three.js) is loaded from a CDN the first time it is
   needed and kept for offline use. Anyone can switch 3D off for their phone in the menu.

### Fire and bruises (from version 4.5)

A 3D fighter shows what the night has done to them, wherever they stand: on the match card, on their own card
(tonight's state), on the sign-off's podium (as the night left them) and on the arena screen.

- **Fire.** Two wins in a row: the fighter's edges glow. Three or more: they burn, more with every win up to six.
- **Bruises.** One more mark for every loss that night, on bare skin only. On the match card a fighter is about
  230 pixels tall, so the marks are small there; the body bruises of a bare chest show best.
- Outside a night nobody is marked, and a new night starts everyone clean.
- A phone that asks for less motion gets the glow and the marks, still, and no flames.

The code is `fx.js`, which `fighter3d.js` loads (it is in the offline shell of `sw.js`). The arena and the phones
share the marks and the glow. Two things differ, because the arena has bloom and a dark hall and a phone has
neither, and the page's blue or red shows through the phone's picture:

- the phone's glowing edge is wider and a little weaker (`GLOW`, `RIM` at the top of `fighter3d.js`);
- the phone's flames are a soft haze of fire with small sparks rising from it, laid over the picture instead of
  added to it (`FLAMES` there, and the two halves of the flames' shader in `fx.js`). The arena's firelight on
  the ring is the arena's alone.

If a phone's graphics chip refuses the extended material, the stage notices (`onShaderError`), gives every
fighter their plain material back and leaves the effect off: fighters then look as they did before 4.5. To see
that happen, put a mistake in one of the shader texts in `fx.js` and reload: the console names the refusal and
the fighters are plain.

### How the fighters were made

Each fighter started as a portrait and went through [Meshy](https://www.meshy.ai): a full-body A-pose reference
picture, a textured model, a mesh reduction to 20,000 triangles and rigging at 1.7 m. Meshy's rig has no fingers
and the stances in its animation library sat badly on these bodies (a bent back, open paddle hands), so the moves
come from [Mixamo](https://www.mixamo.com) instead: any animation there, downloaded as **FBX, without skin**.

`tools/blender/mixamo_fighter.py` puts Mixamo moves on a Meshy body. It runs in Blender 4.5 without a window. On
the way it shrinks oversized hands, adds finger bones so that a fist can close, and removes scraps of mesh hidden
inside the body. `tools/build-fighter.mjs` then packs the result into one file of about 1 MB: smaller textures
stored as WebP, and the moves named `idle`, `win`, `lose` and `strike`. That needs Node.js, and Python with Pillow.

```
blender --background --python tools/blender/mixamo_fighter.py -- rigged.glb kiko-raw.glb idle="mma idle.fbx" win="taunt threatening.fbx" lose="fall sweep.fbx" strike="mma kick roundhouse.fbx" --cut-win=0.3-3.6 --cut-lose=0.5-2.5 --travel-lose=0.3 --side-lose=0 --land-lose --cut-strike=0.2-1.45
cd tools
npm install
node build-fighter.mjs ../kiko-raw.glb ../fighters/kiko.glb tmp
```

**Skin tone.** The owner asked for Avsha, Kiko and Idan to have Tal's darker tone ("none of us has light skin").
`tools/skin-tone.py` does that in the colour texture inside a model file: it finds the bare skin the way the arena
does for its bruises, and brings only that to the tone of the model named with `--like`. Eyes, brows, hair and
clothes keep their colour. Run it on every phone model that is rebuilt (the fighters of 5.0 had it set on the
body itself, before their moves). It needs Python with Pillow and numpy. Running it again changes nothing, and `--dry` only
measures.

```
python -I tools/skin-tone.py fighters/kiko.glb --like fighters/hq/tal.glb
```

All the options are described at the top of `mixamo_fighter.py`. The ones that matter in the app:

- A win or a loss is on screen for 3.2 seconds. `--cut-NAME=a-b` keeps seconds a to b of a move, so that the part
  worth seeing fits.
- A corner is about 1.6 m wide. `--travel-NAME` and `--side-NAME` keep a share of a move's travel across the
  floor, `--land-NAME` ends a knockdown with the body lying across the fighter's own spot, and `--centre-NAME`
  does the same for a stance that sways.
- A strike is cut so that it lands a little over half a second in and is over in about 1.3 seconds: the loser's
  knockdown starts as it lands, and the win move follows. A strike should end where it began (the `HIT` line says
  how far off it ends). A knockdown that starts with the fighter standing still is cut too (Kiko's, by half a
  second), so that the fall follows the strike at once.
- `--shots=<prefix>` renders pictures of every move to judge it by before it goes into the app.

| Fighter | Stance | Win | Knockdown | Strike | Options |
|---|---|---|---|---|---|
| Avsha | Idle (a boxing stance) | Victory | Knocked Out | Hook Punch | `--cut-win=1.0-4.4 --cut-lose=0.8-4.9 --travel-lose=0.2 --side-lose=0 --land-lose --retouch=0.104,0.012,1.372,0.035 --cut-strike=0.65-1.85` |
| Kiko | MMA Idle | Taunt (threatening) | Fall (sweep) | MMA Kick (roundhouse) | `--cut-win=0.3-3.6 --cut-lose=0.5-2.5 --travel-lose=0.3 --side-lose=0 --land-lose --cut-strike=0.2-1.45` |
| Idan | Bouncing Fight Idle | Cheering | Standing React Death Backward | Side Kick | `--cut-lose=0.7-3.6 --travel-lose=0.25 --side-lose=0 --land-lose --cut-strike=0.15-1.45` |
| Tal | Ginga Variation 1 | Celebrate (backflip) | Flying Back Death | Martelo 2 | `--travel-idle=0.3 --side-idle=0.35 --centre-idle --travel-lose=0 --side-lose=0 --land-lose` |

Until 4.4 Kiko stood in Offensive Idle and Idan in Goalkeeper Idle, two football stances. After the first night
Kiko asked for a stance that looks like a fighter's (his feet turned inwards), and Idan called his a hunchback.

The Mixamo files themselves are not in this repository; they are in the owner's private folder (`mixamo/`), with
the Meshy rigs (`meshy/`), so a fighter can be rebuilt without downloading anything. `build-fighter.mjs` can also merge Meshy's own animation
files into a Meshy rig (see the top of that file); that route costs about 58 credits a fighter.

### The belt and worn shame gear

The title belt and the shame gear that goes around the waist (today: the pink skirt) are 3D props that every
fighter can wear. The stage measures each fighter's hips when the model loads and stretches the prop to fit, then
keeps it on the hips through every move. Nothing has to be set per fighter.

- The props live in `fighters/gear`, one GLB each, and are listed in `WORN` at the top of `fighter3d.js`: the file,
  how high above the hip joint it sits (`up`), how tall a slice of the body is measured for it (`band`) and how
  much air to leave (`pad`). Until the belt's file has loaded, a plain strap drawn in code stands in for it.
- Shame gear that is not in `WORN` stays a picture above the fighter's head.
- A prop is a hollow loop cut to one pattern: the hole is one unit across, upright, with the front facing
  forward. `tools/blender/worn_prop.py` does that to any model of a belt or a skirt: it stands the model up,
  finds the hole, measures its rim, thins the mesh and paints the full model's colour, shine and relief onto the
  thin one. `--shots=<prefix>` renders pictures to check it by.

Both props came from [Meshy](https://www.meshy.ai): a reference picture of the object alone, closed into a loop
and seen slightly from above so that the hole shows (9 credits), then a textured model from that picture
(30 credits). The model Meshy returns is far too heavy for a phone (the belt had 850,000 triangles, the skirt
6.3 million), which is what the tool thins. It has two ways of doing that and picks one by the prop's shape:

- a belt keeps its own mesh, thinned (`--wrap=thin`);
- a skirt is thin cloth in many folds, which a thinning shreds, so it gets a clean skin laid over its top and
  underside instead (`--wrap=shell`). `--spread=0.6` then makes it stand out and hang only 60% as far: at full
  size Meshy's tutu was 1.4 m across on the broadest fighter. The skirt takes about five minutes and 8 GB of
  memory.

```
blender --background --python tools/blender/worn_prop.py -- belt-model.glb belt-raw.glb --faces=6000 --shots=check
blender --background --python tools/blender/worn_prop.py -- skirt-model.glb skirt-raw.glb --faces=9000 --spread=0.6 --shots=check
cd tools
node build-fighter.mjs ../belt-raw.glb ../fighters/gear/belt.glb tmp --tex=512
node build-fighter.mjs ../skirt-raw.glb ../fighters/gear/skirt.glb tmp --tex=512
```

To add a new worn item, give it a name and a picture in `GEAR` and a label in both languages in `index.html`, and
a line in `WORN`.

### The all-time trophy

`fighters/gear/trophy.glb` is a gold cup with a fist bursting out of it and an "ALL TIME CHAMPION" plaque. It is
not worn: the stage stands it on the floor next to whoever leads the all-time table (`CUP` in `fighter3d.js` holds
its height, 0.8 of a fighter's body). It came from Meshy the same way as the belt: a picture first (9 credits),
then a textured model from the picture (30 credits), 39 credits a try.

`worn_prop.py --stand` prepares a standing prop: it stands the model up on its foot, makes it one unit tall, turns
its front forward and thins it. Blender cannot open a file whose full path is longer than 260 characters, and
Meshy's download folders are long: copy the model to a short path first.

```
blender --background --python tools/blender/worn_prop.py -- trophy-model.glb trophy-raw.glb --stand --faces=7000 --tex=2048 --shots=check
cd tools
node build-fighter.mjs ../trophy-raw.glb ../fighters/gear/trophy.glb tmp --tex=1024
```

## Updating the app later

To try a change, run `python tools/serve.py` and open http://localhost:8765/ (the service worker is off there),
then run `node tools/check-strings.mjs` and `node tools/check-rules.mjs`. `HANDOVER.md` has the whole checklist.

Change the files, bump `VERSION` in `sw.js` (now `fnr-v10`, so the next one is `fnr-v11`) and `APP_V` in `index.html`, and upload again.
Open phones show "A new version is ready" with a **Refresh** button; closed ones pick it up at the next launch.
The menu shows the version and has **Check for an update**.
