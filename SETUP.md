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

Want to try it first? Tap **Try a practice night** (on the join screen, under "Who's playing tonight?",
in the menu (the ⋯ button), or in the Line-up sheet during a night). It copies the crew into a sandbox on that phone only: nothing is
sent to Firebase and nothing counts. You can tap for everyone there. **Exit practice** wipes it.

## How the app is laid out

Four tabs at the bottom:

- **Fight**: the match card with one action bar under it. The bar always shows the one thing this phone can do
  now: check in, **I won** / **I lost** when it is your fight, **Who won?** when you are watching, confirm a loss,
  vote. Tap a corner for that fighter's card. The screen stays on while this tab is open (with no night running,
  it may sleep again after ten minutes without a touch). **Line-up** adds late arrivals, reorders the waiting line, sits a
  player out and brings them back, removes players, swaps corners and ends the night.
- **Crew**: everyone's fighter card, rating and rivalries.
- **Table**: the title belt, the all-time trophy, standings with ratings, head to head, records and past nights (with their recap picture).
- **Ringside**: open all week. Set the next date and say who's in, talk trash, call someone out for a grudge
  match (if accepted, it is the first fight of the next night), and predict the next night.

Everything on Table and Ringside is worked out from the match log, so nothing can be edited by hand:

- **Title belt**: it belongs to the champion of the last finished night and changes hands only when a night
  ends. A tie at the top goes to whoever won between the tied fighters that night, then to the current holder.
- **All-time trophy**: whoever leads the all-time table holds it. It stands at their feet in 3D and shows as a
  small cup next to their name and on their crew photo.
- **Rating**: everyone starts at 1000; beating someone rated above you moves you more.
- **Shame gear**: whoever tops a night picks what last place wears until the next night ends.
- **Predictions**: 3 points for calling who tops the night, 2 for who gets perfected.

A night nobody ended closes itself after five quiet hours (it can be reopened from Ringside for 12 hours).

### How a night runs (from version 4.2)

- **Roll call.** Whoever starts the night is in. Every other fighter taps **I'm in** on their own phone (or
  **Not tonight**, which takes them off the line-up). No result can be recorded for a fighter who has not checked
  in. If someone in a corner is not there, anyone can sit them out.
- **Results need the loser.** **I lost** from the loser's own phone counts at once. Any other report waits, and the
  two fighters stay on screen, until the loser taps **Yes, I lost** or **No, that's wrong** (which opens a jury
  vote). Whoever reported it can take it back. If the loser's phone is dead, another checked-in fighter (not the
  winner) can confirm after 30 seconds.
- **Ending takes two.** Two checked-in fighters have to ask (one is enough while nothing was played, or when only
  one fighter is checked in). A new result or **Keep playing** cancels the request.
- **Sign-off.** When the night ends, every phone shows the final score: champion, belt, trophy, table and last
  place. The champion picks the shame gear there, and the sign-off comes up once more on every phone when they do.
- **Sitting out.** A fighter who sits out keeps their place in the night and is skipped; **Back in** puts them at
  the end of the line.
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

Change the files, bump `VERSION` in `sw.js` (now `fnr-v9`, so the next one is `fnr-v10`) and `APP_V` in `index.html`, and upload again.
Open phones show "A new version is ready" with a **Refresh** button; closed ones pick it up at the next launch.
The menu shows the version and has **Check for an update**.
