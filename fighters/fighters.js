// 3D fighters, one entry per player. The key is the player's id (their name in lower case, e.g. "kiko").
//   glb    the rigged model (GLB), about 1.7 m tall, standing on the ground, facing forward
//   poster optional picture used wherever the app shows the player's photo
//   clips  optional: idle / win / lose, each either the name of a clip inside the model or a separate .glb file
//          (clips named idle, win and lose inside the model are found on their own)
//   turn   optional: degrees to rotate a model that does not face forward
// The belt and worn shame gear (fighters/gear) are fitted to each model's hips on their own.
// Example with separate files: kiko: { glb: 'fighters/kiko.glb', clips: { idle: 'fighters/kiko-idle.glb', win: 'fighters/kiko-win.glb', lose: 'fighters/kiko-lose.glb' } }
window.FNR_FIGHTERS = {
  avsha: { glb: 'fighters/avsha.glb' },
  kiko: { glb: 'fighters/kiko.glb' },
  idan: { glb: 'fighters/idan.glb' },
  tal: { glb: 'fighters/tal.glb' }
};
