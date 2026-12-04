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

- **Fight**: the match card. During a night it fits the screen without scrolling; press and hold a corner
  to declare the winner. **Line-up** adds late arrivals, removes players, swaps corners and ends the night.
- **Crew**: everyone's fighter card, rating and rivalries.
- **Table**: the title belt, standings with ratings, head to head, records and past nights (with their recap picture).
- **Ringside**: open all week. Set the next date and say who's in, talk trash, call someone out for a grudge
  match (if accepted, it is the first fight of the next night), and predict the next night.

Everything on Table and Ringside is worked out from the match log, so nothing can be edited by hand:

- **Title belt**: the first win ever takes it; after that, whoever beats the holder takes it.
- **Rating**: everyone starts at 1000; beating someone rated above you moves you more.
- **Shame gear**: whoever tops a night picks what last place wears until the next night ends.
- **Predictions**: 3 points for calling who tops the night, 2 for who gets perfected.

A night nobody ended closes itself after five quiet hours (it can be reopened from Ringside for 12 hours).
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

   Animations inside the model that are named `idle`, `win` and `lose` are picked up on their own. To use other
   names or separate files, add `clips: { idle: ..., win: ..., lose: ... }`: each entry is the name of an animation
   inside the model or a separate GLB that holds it. Without animations the fighter still breathes, hops on a win
   and falls on a loss.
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
stored as WebP, and the moves named `idle`, `win` and `lose`. That needs Node.js, and Python with Pillow.

```
blender --background --python tools/blender/mixamo_fighter.py -- rigged.glb kiko-raw.glb idle="offensive idle.fbx" win="taunt threatening.fbx" lose="fall sweep.fbx" --cut-win=0.3-3.6 --travel-lose=0.3 --side-lose=0 --land-lose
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
- `--shots=<prefix>` renders pictures of every move to judge it by before it goes into the app.

| Fighter | Stance | Win | Knockdown | Options |
|---|---|---|---|---|
| Avsha | Idle (a boxing stance) | Victory | Knocked Out | `--cut-win=1.0-4.4 --cut-lose=0.8-4.9 --travel-lose=0.2 --side-lose=0 --land-lose --retouch=0.104,0.012,1.372,0.035` |
| Kiko | Offensive Idle | Taunt (threatening) | Fall (sweep) | `--cut-win=0.3-3.6 --travel-lose=0.3 --side-lose=0 --land-lose` |
| Idan | Goalkeeper Idle | Cheering | Standing React Death Backward | `--cut-lose=0.7-3.6 --travel-lose=0.25 --side-lose=0 --land-lose` |
| Tal | Ginga Variation 1 | Celebrate (backflip) | Flying Back Death | `--travel-idle=0.3 --side-idle=0.35 --centre-idle --travel-lose=0 --side-lose=0 --land-lose` |

The Mixamo files themselves are not in this repository. `build-fighter.mjs` can also merge Meshy's own animation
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

## Updating the app later

Change the files, bump `VERSION` in `sw.js` (e.g. `fnr-v6`), and upload again.
Open phones show "A new version is ready" with a **Refresh** button; closed ones pick it up at the next launch.
The menu shows the version and has **Check for an update**.
