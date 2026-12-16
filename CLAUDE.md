# Working on Fight Night Referee

Read `HANDOVER.md` first: where things are, the current version, what is not confirmed yet, and the decisions the crew
relies on. `SETUP.md` has the details (Firebase, night rules, how the 3D fighters and props were built).

## Rules

- This repository is public and GitHub Pages serves every file in it. Never commit:
  - crew codes, email addresses or anything else private;
  - the crew's portraits;
  - Meshy or Mixamo source files.

  Those live in the owner's private folder outside the repository. `.gitignore` blocks `private/` and zip files.
- The fighters, the films of the supers and the crew's own films (`films/`) show the crew's faces. They are committed only locked: run
  `node tools/lock.mjs` after changing one and commit the `.bin` files, never the plain `.glb`, `.mp4` or `.m4a` (see
  `SETUP.md`, "The locked files"). Never print, commit or paste the key. `git checkout` of a version before 5.0 writes
  its old fighters over the plain files on this PC.
- Pushing to `main` publishes to the crew's phones. Ask the owner before every push, and say what goes out.
- Every change to app files bumps `VERSION` in `sw.js` (`fnr-vN`) and `APP_V` in `index.html` in the same commit.
- Test in a practice night in the preview at phone size (375 × 812), never on the real crew's data. A separate test
  crew on the real Firebase project is fine for checking sync; the owner has its code.
- Before a release run both checks from the repository root and fix what they report:
  - `node tools/check-strings.mjs`: English and Hebrew text.
  - `node tools/check-rules.mjs`: the night rules in `fold()`.

  When a change touches `fold()` or adds an event, add a case to `check-rules.mjs`.
- Night rules only change for new nights. A night carries `v`, and older nights must replay as they were played.
- No text where a visual cue does it as well or better (the owner's rule): position, colour, an icon or the control itself come first. Every
  icon without a label gets an `aria-label`.
- No brown, in any shade, unless it cannot be avoided (the owner's rule). See-through yellow or orange over a dark background turns brown too: use
  grey, green or solid yellow instead. Scenery in the stage pictures is the exception.
- 1P (left) is blue and 2P (right) is red everywhere.
- Every paid Meshy run needs the owner's explicit yes in chat for that run, after telling them the price. Do not retry
  a submission that was refused. Pipe Meshy JSON through `python tools/scrub-json.py` so signed URLs and tokens
  never get printed.
- Character moves come from Mixamo (FBX without skin), put on the Meshy rig with `tools/blender/mixamo_fighter.py`.
  Look at the `--shots` pictures of every move, close up (hands, fingers, back), before showing a fighter.
- Windows:
  - Blender cannot open files whose full path is over 260 characters; copy models to a short path first.
  - Very long shell commands are refused; save long scripts to a file and run the file.

## Keep the hand-over current

After every release, or when the owner decides something about how the app should behave, update `HANDOVER.md` in
the same commit or the next one:

- the current version;
- the release table;
- "Not confirmed yet";
- "Decisions the crew relies on" (in the owner's words).

The next session, on whichever computer, starts from that file.
