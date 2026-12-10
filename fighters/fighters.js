// 3D fighters, one entry per player. The key is the player's id (their name in lower case, e.g. "kiko").
//   glb    the rigged model (GLB), about 1.7 m tall, standing on the ground, facing forward
//   poster optional picture used wherever the app shows the player's photo
//   clips  optional: idle / win / lose / strike, each either the name of a clip inside the model or a separate .glb file
//          (clips named idle, win, lose and strike inside the model are found on their own)
//   turn   optional: degrees to rotate a model that does not face forward
//   hit    for a model with a strike (the winner's punch or kick): seconds into the strike at which it lands.
//          The loser's knockdown starts at that moment.
//   reach, side  where the strike lands, in metres in front of the fighter and to the fighter's own left (negative: right).
//          The winner steps and turns so that it lands on the loser.
//          tools/blender/mixamo_fighter.py prints the three numbers (HIT ...) when it builds a fighter.
// The belt and worn shame gear (fighters/gear) are fitted to each model's hips on their own.
// Example with separate files: kiko: { glb: 'fighters/kiko.glb', clips: { idle: 'fighters/kiko-idle.glb', win: 'fighters/kiko-win.glb', lose: 'fighters/kiko-lose.glb' } }
window.FNR_FIGHTERS = {
  avsha: { glb: 'fighters/avsha.glb', hit: 0.57, reach: 0.87, side: -0.28 },
  kiko: { glb: 'fighters/kiko.glb', hit: 0.57, reach: 1.11, side: 0.31 },
  idan: { glb: 'fighters/idan.glb', hit: 0.53, reach: 1.33, side: -0.04 },
  tal: { glb: 'fighters/tal.glb', hit: 0.60, reach: 1.36, side: 0.18 }
};
