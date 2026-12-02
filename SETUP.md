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
or under the line-up during a night). It copies the crew into a sandbox on that phone only: nothing is
sent to Firebase and nothing counts. You can tap for everyone there. **Exit practice** wipes it.

## Updating the app later

Change the files, bump `VERSION` in `sw.js` (e.g. `fnr-v2`), and upload again.
Phones pick up the new version the next time the app is opened.
