// The crew's films: the trailer before a fight night and the recap after it. The app shows them on Ringside, and the ones of a night on
// that night's page in the Table tab. Both the film (720 high, mp4) and its still (640 x 360, webp) show the crew's faces, so they are here only
// locked (<id>.mp4.bin, <id>.webp.bin). The readable ones are in the owner's private folder, films/<id>.mp4 and .webp; `node tools/lock.mjs`
// locks them from there and prints the size to write below.
//   id     the name of both files, <night>-trailer or <night>-recap
//   night  the date of the fight night the film belongs to
//   secs   how long it is
//   size   bytes of the locked film (for "8 of 15 MB" while it loads)
//   out    when the crew got it: that is its place in the Ringside feed
window.FNR_FILMS = [
  { id: '2026-12-29-recap', kind: 'recap', night: '2026-12-29', secs: 110, size: 18818671, out: '2026-12-31T10:15:00Z' },
  { id: '2026-12-29-trailer', kind: 'trailer', night: '2026-12-29', secs: 61, size: 10971815, out: '2026-12-26T22:42:00Z' },
  { id: '2026-12-22-recap', kind: 'recap', night: '2026-12-22', secs: 76, size: 18588710, out: '2026-12-23T20:46:00Z' },
  { id: '2026-12-22-trailer', kind: 'trailer', night: '2026-12-22', secs: 74, size: 16527151, out: '2026-12-21T08:00:00Z' },
  { id: '2026-12-15-recap', kind: 'recap', night: '2026-12-15', secs: 68, size: 15385172, out: '2026-12-16T10:48:00Z' },
  { id: '2026-12-15-trailer', kind: 'trailer', night: '2026-12-15', secs: 47, size: 8628918, out: '2026-12-16T10:47:00Z' }
];
