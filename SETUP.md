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
     kiko: { glb: 'fighters/kiko.glb', clips: { idle: 'fighters/kiko-idle.glb', win: 'fighters/kiko-win.glb', lose: 'fighters/kiko-lose.glb' } }
   };
   ```

   `clips` is optional: each entry is the name of an animation inside the model or a separate GLB that holds it.
   Without clips the fighter still breathes, hops on a win and falls on a loss.
3. Bump `VERSION` in `sw.js` and upload. The 3D library (three.js) is loaded from a CDN the first time it is
   needed and kept for offline use. Anyone can switch 3D off for their phone in the menu.

## Updating the app later

Change the files, bump `VERSION` in `sw.js` (e.g. `fnr-v5`), and upload again.
Open phones show "A new version is ready" with a **Refresh** button; closed ones pick it up at the next launch.
The menu shows the version and has **Check for an update**.
