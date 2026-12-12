// 3D fighters, one entry per player. The key is the player's id (their name in lower case, e.g. "kiko").
//   glb    the rigged model (GLB), about 1.7 m tall, standing on the ground, facing forward
//   hq     optional: the same model with sharper textures, for the arena screen (a big screen). Phones never load it.
//   poster optional picture used wherever the app shows the player's photo
//   clips  optional: idle / win / lose / strike, each either the name of a clip inside the model or a separate .glb file
//          (clips named idle, win, lose and strike inside the model are found on their own)
//   turn   optional: degrees to rotate a model that does not face forward
//   hit    for a model with a strike (the winner's punch or kick): seconds into the strike at which it lands.
//          The loser's knockdown starts at that moment.
//   reach, side  where the strike lands, in metres in front of the fighter and to the fighter's own left (negative: right).
//          The winner steps and turns so that it lands on the loser.
//          tools/blender/mixamo_fighter.py prints the three numbers (HIT ...) when it builds a fighter.
//   up     how high the strike lands, in metres above the floor (the tool prints it too). The arena screen uses it:
//          a low one is taken on the body, a high one on the head.
//   spar   for the arena screen, where the two fighters trade punches and kicks while a match is on: the same four
//          numbers for each of the clips named spar1, spar2, ... inside the hq model (the phone models have none).
//          The hq models also carry what a fighter answers a strike with: clips named hurt.., block.. and dodge...
// The belt and worn shame gear (fighters/gear) are fitted to each model's hips on their own.
// Example with separate files: kiko: { glb: 'fighters/kiko.glb', clips: { idle: 'fighters/kiko-idle.glb', win: 'fighters/kiko-win.glb', lose: 'fighters/kiko-lose.glb' } }
window.FNR_FIGHTERS = {
  avsha: { glb: 'fighters/avsha.glb', hq: 'fighters/hq/avsha.glb', hit: 0.57, reach: 0.87, side: -0.28, up: 1.24,
    spar: {
      spar1: { hit: 0.57, reach: 0.86, side: 0, up: 1.21 },   // jab
      spar2: { hit: 0.53, reach: 0.91, side: -0.07, up: 1.26 },   // cross
      spar3: { hit: 0.47, reach: 0.73, side: 0.06, up: 1.19 },   // uppercut
      spar4: { hit: 0.53, reach: 1.29, side: 0.12, up: 1.34 },   // high kick
      spar5: { hit: 0.53, reach: 1.33, side: -0.04, up: 1.15 },   // side kick
      spar6: { hit: 0.6, reach: 1, side: -0.12, up: 0.6 },   // low kick
      spar7: { hit: 0.63, reach: 0.93, side: 0.03, up: 1.42 }    // spinning back kick
    } },
  kiko: { glb: 'fighters/kiko.glb', hq: 'fighters/hq/kiko.glb', hit: 0.57, reach: 1.11, side: 0.31, up: 1.35,
    spar: {
      spar1: { hit: 0.57, reach: 0.82, side: -0.01, up: 1.22 },   // jab
      spar2: { hit: 0.53, reach: 0.89, side: -0.06, up: 1.28 },   // cross
      spar3: { hit: 0.47, reach: 0.69, side: 0.06, up: 1.18 },   // uppercut
      spar4: { hit: 0.53, reach: 0.85, side: -0.28, up: 1.26 },   // hook
      spar5: { hit: 0.53, reach: 1.23, side: 0.11, up: 1.3 },   // high kick
      spar6: { hit: 0.57, reach: 0.9, side: -0.17, up: 0.61 },   // low kick
      spar7: { hit: 0.57, reach: 0.76, side: -0.05, up: 0.83 }    // thrust kick
    } },
  idan: { glb: 'fighters/idan.glb', hq: 'fighters/hq/idan.glb', hit: 0.53, reach: 1.33, side: -0.04, up: 1.16,
    spar: {
      spar1: { hit: 0.57, reach: 0.87, side: -0.02, up: 1.23 },   // jab
      spar2: { hit: 0.53, reach: 0.96, side: -0.05, up: 1.29 },   // cross
      spar3: { hit: 0.53, reach: 0.91, side: -0.29, up: 1.26 },   // hook
      spar4: { hit: 0.47, reach: 0.74, side: 0.05, up: 1.21 },   // uppercut
      spar5: { hit: 0.57, reach: 1.16, side: 0.32, up: 1.41 },   // roundhouse
      spar6: { hit: 0.6, reach: 1, side: -0.12, up: 0.6 },   // low kick
      spar7: { hit: 0.63, reach: 0.93, side: 0.02, up: 1.43 }    // spinning back kick
    } },
  tal: { glb: 'fighters/tal.glb', hq: 'fighters/hq/tal.glb', hit: 0.6, reach: 1.36, side: 0.18, up: 1.39,
    spar: {
      spar1: { hit: 0.57, reach: 0.82, side: 0, up: 1.21 },   // jab
      spar2: { hit: 0.47, reach: 0.68, side: 0.05, up: 1.19 },   // uppercut
      spar3: { hit: 0.57, reach: 1.26, side: 0, up: 1.29 },   // high kick
      spar4: { hit: 0.53, reach: 1.13, side: -0.01, up: 1.43 },   // roundhouse
      spar5: { hit: 0.67, reach: 1.3, side: 0.07, up: 1.24 },   // bencao
      spar6: { hit: 0.57, reach: 0.92, side: -0.16, up: 0.61 },   // low kick
      spar7: { hit: 0.63, reach: 0.91, side: 0.05, up: 1.41 }    // spinning back kick
    } }
};
