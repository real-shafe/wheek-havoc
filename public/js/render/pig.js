// The model of Subject 007 and how it moves on the title screen and in third person.
import * as THREE from 'three';
import { rand, clamp, lerp, damp, smooth, wrapAngle } from '../math.js';
import { V3 } from '../vectors.js';
import { reducedMotion, isTouch } from '../device.js';
import { canvasTex, glowTex } from './textures.js';
import { tag007SilverTex } from './labels.js';
import { toyMat, metalToyMat, M, glowMat } from './materials.js';
import { geo, roundedPart, mesh, addMesh } from './meshes.js';
import { input } from '../input/state.js';
import { Paws } from './paws.js';
import { Title } from '../title/title-screen.js';
import { Game } from '../game/game.js';

/* Subject 007 — Clean Specimen 007: Glossy sculpted vinyl-toy guinea pig, completely neutral expression,
   no cape, no cartoon smile, no angry brows — just a neat stamped brushed-metal 007 ear clip & clinic ankle band. */
function makeCoat(rx, ry, rz, _count, pattern) {
  const skin = new THREE.SphereGeometry(1, 96, 64);
  const colors = [];
  const p = V3(),
    n = V3(),
    c = new THREE.Color();
  const ivory = new THREE.Color(0xfff1d4),
    ginger = new THREE.Color(0xed7c26),
    umber = new THREE.Color(0x553024);
  function sample(x, y, z) {
    const cheek = 1 - y * 0.13;
    p.set(x * rx * cheek, y * ry, z * rz * cheek);
    n.set(x / rx, (y + 0.13 * (1 - y * y)) / ry, z / rz).normalize();
    const ripple = Math.sin(y * 13 + z * 5) * 0.016 + Math.cos(x * 29 + y * 21) * 0.01;
    if (pattern === 'face') {
      const blaze = Math.abs(x + 0.045 + y * 0.08) - (0.135 + 0.28 * y * y - 0.08 * y);
      const patch = (x + 0.62) ** 2 + (y - 0.22) ** 2 + (z - 0.68) ** 2;
      c.copy(ginger).lerp(umber, smooth(clamp((0.48 - patch + ripple) * 12, 0, 1)));
      c.lerp(ivory, smooth(clamp((Math.max(-blaze, -y - 0.4) + ripple) * 14 + 0.5, 0, 1)));
    } else {
      c.copy(ginger).lerp(umber, smooth(clamp((-z - 0.58 + ripple) * 16, 0, 1)));
      c.lerp(ivory, smooth(clamp((0.26 - Math.abs(z + 0.11) + ripple) * 22, 0, 1)));
    }
    c.multiplyScalar(0.72 + 0.28 * smooth(clamp(y + 0.86, 0, 1)));
  }
  const v = skin.attributes.position;
  for (let i = 0; i < v.count; i++) {
    sample(v.getX(i), v.getY(i), v.getZ(i));
    v.setXYZ(i, p.x, p.y, p.z);
    skin.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    colors.push(c.r, c.g, c.b);
  }
  skin.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // Satin painted-vinyl toy coat with fine painted fur-stroke bump (no blinding wet-glaze glare on the rump!)
  const furStrokeBump = canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        const x = rand(0, w),
          y = rand(0, h),
          l = rand(6, 15);
        const v = 96 + Math.floor(rand(0, 68));
        g.strokeStyle = `rgb(${v},${v},${v})`;
        g.globalAlpha = 0.35;
        g.lineWidth = rand(0.9, 1.9);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + rand(-2, 2), y + l);
        g.stroke();
      }
      g.globalAlpha = 1;
    },
    { repeat: [3, 3], srgb: false },
  );
  const toyVinyl = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.0,
    clearcoat: 0.36,
    clearcoatRoughness: 0.3,
    sheen: 0.35,
    sheenRoughness: 0.6,
    bumpMap: furStrokeBump,
    bumpScale: 0.022,
    envMapIntensity: 0.85,
  });
  return mesh(skin, toyVinyl);
}

export function buildPig() {
  const g = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group();
  g.add(body);
  body.add(head);
  const cream = toyMat(0xffeec8, { roughness: 0.26, clearcoat: 0.88 });
  const honey = toyMat(0xe07426, { roughness: 0.26, clearcoat: 0.88 });
  const pink = toyMat(0xffae96, { roughness: 0.22, clearcoat: 0.94, bumpScale: 0.008 });
  const noseM = toyMat(0xe87b78, { roughness: 0.16, clearcoat: 1.0, bumpMap: null });
  const espresso = toyMat(0x361f26, { roughness: 0.26, clearcoat: 0.85 });
  const black = new THREE.MeshPhysicalMaterial({
    color: 0x0e0c1c,
    roughness: 0.04,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  const gleam = glowMat(0xfffffb, 1.15);
  const ball = new THREE.SphereGeometry(1, 36, 24);
  const oval = (parent, mat, x, y, z, w, h, d) => addMesh(parent, ball, mat, w, h, d, x, y, z);
  const tube = (parent, mat, radius, points) => {
    const curve = new THREE.CatmullRomCurve3(points.map((a) => V3(...a)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 8, false), mat);
    parent.add(m);
    return m;
  };
  // Smooth rounded miniature vinyl-toy body & head
  const flank = makeCoat(0.84, 0.74, 1.06, 0, 'body');
  flank.position.set(0, 0.86, -0.27);
  body.add(flank);
  head.position.set(0, 1.15, 0.48);
  head.add(makeCoat(0.87, 0.76, 0.79, 0, 'face'));
  const eyes = [],
    ears = [],
    frontPaws = [],
    backPaws = [];
  for (const s of [-1, 1]) {
    for (const front of [true, false]) {
      const x = s * (front ? 0.405 : 0.53),
        z = front ? 0.74 : -0.77;
      const pawGrp = new THREE.Group();
      pawGrp.position.set(x, 0.34, z);
      body.add(pawGrp);
      oval(pawGrp, front ? cream : honey, 0, -0.075, 0, 0.213, 0.29, 0.216);
      oval(pawGrp, pink, 0, -0.24, 0.053, 0.189, 0.106, 0.225);
      for (let j = -1; j <= 1; j++) oval(pawGrp, pink, j * 0.103, -0.255, 0.21 - Math.abs(j) * 0.022, 0.077, 0.08, 0.118);
      if (front && s === -1) addMesh(pawGrp, geo.cyl, M.white, 0.224, 0.095, 0.224, 0, -0.13, 0);
      if (front) frontPaws.push(pawGrp);
      else backPaws.push(pawGrp);
    }
    const ear = new THREE.Group();
    ear.position.set(s * 0.716, 0.465, -0.082);
    ear.rotation.set(-0.22, s * 0.42, -s * 0.6);
    head.add(ear);
    ears.push(ear);
    oval(ear, s > 0 ? honey : espresso, 0, 0, 0, 0.245, 0.274, 0.116);
    oval(ear, pink, 0, 0.01, 0.049, 0.212, 0.23, 0.108);
    oval(ear, noseM, 0, 0, 0.091, 0.165, 0.174, 0.074);

    // Classic deadpan glossy obsidian guinea pig bead eyes (no angry eyebrows!)
    const eye = new THREE.Group();
    eye.position.set(s * 0.455, 0.085, 0.64);
    eye.rotation.y = s * 0.52;
    head.add(eye);
    eyes.push(eye);
    oval(eye, espresso, 0, 0, 0, 0.17, 0.188, 0.106);
    oval(eye, black, 0, 0.008, 0.022, 0.152, 0.17, 0.118);
    oval(eye, gleam, -0.042, 0.068, 0.128, 0.04, 0.042, 0.016);
    oval(eye, gleam, 0.05, 0.012, 0.136, 0.015, 0.016, 0.008);

    // Soft rounded cheeks, dimples & smooth curved whiskers
    oval(head, cream, s * 0.185, -0.215, 0.688, 0.282, 0.208, 0.202);
    for (const [x, y, z] of [
      [0.264, -0.195, 0.88],
      [0.302, -0.248, 0.87],
      [0.342, -0.19, 0.856],
    ]) {
      oval(head, espresso, s * x, y, z, 0.01, 0.01, 0.006);
    }
    for (let i = 0; i < 3; i++) {
      const y = -0.14 - i * 0.064;
      tube(head, cream, 0.006, [
        [s * 0.345, y, 0.856],
        [s * 0.58, y + 0.044 - i * 0.038, 0.92],
        [s * (1.04 - i * 0.08), y + 0.055 - i * 0.095, 0.86],
      ]);
    }
    // Natural neutral guinea pig inverted-Y lip cleft (no cartoon smile, no scowl!)
    tube(head, espresso, 0.011, [
      [0, -0.256, 0.862],
      [s * 0.068, -0.282, 0.854],
    ]);
  }
  tube(head, espresso, 0.011, [
    [0, -0.175, 0.892],
    [0, -0.258, 0.862],
  ]);
  oval(head, noseM, 0, -0.132, 0.872, 0.124, 0.08, 0.082);
  for (const s of [-1, 1]) oval(head, espresso, s * 0.052, -0.148, 0.944, 0.02, 0.012, 0.008).rotation.z = s * 0.45;

  // Neat stamped brushed-metal lab ear clip ("007") on left ear
  const earTag = new THREE.Group();
  earTag.position.set(-0.18, -0.04, 0.08);
  earTag.rotation.set(0.18, -0.48, 0.28);
  addMesh(
    earTag,
    roundedPart,
    metalToyMat(0xffffff, { map: tag007SilverTex, metalness: 0.5, roughness: 0.25 }),
    0.26,
    0.13,
    0.026,
    0,
    0,
    0,
  );
  addMesh(earTag, geo.cyl, M.chrome, 0.028, 0.07, 0.028, 0.085, 0.02, -0.015).rotation.x = Math.PI / 2;
  ears[0].add(earTag);

  const shadow = new THREE.Mesh(
    geo.plane,
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0x03091c, transparent: true, depthWrite: false, opacity: 0.98 }),
  );
  shadow.scale.set(3.3, 4.4, 1);
  shadow.position.y = 0.014;
  shadow.rotation.x = -Math.PI / 2;
  g.add(shadow);
  g.userData = {
    body,
    head,
    eyes,
    ears,
    frontPaws,
    backPaws,
    shadow,
    drift: V3(),
    runT: 0,
    poke: { t: 0, dur: 0.72, dirX: 0, dirZ: 0, jumpH: 0.24, zone: 'side', sx0: 0, sz0: 0, gx: 0, gz: 0, scootX: 0, scootZ: 0, holdT: 0 },
  };
  return g;
}

export function animatePig(pig, dt, t) {
  const { body, head, eyes, ears, frontPaws, backPaws, shadow, poke } = pig.userData;
  const hop = Math.sin(clamp(((t % 7) - 5.9) / 0.46, 0, 1) * Math.PI);
  let sx = 1,
    sy = 1 + Math.sin(t * 3) * 0.011,
    sz = 1;
  let bx = 0,
    by = hop * 0.24,
    bz = 0,
    brx = 0,
    bry = 0,
    brz = hop * 0.08;
  let hrx = -0.026 + Math.sin(t * 1.8) * 0.024,
    hry = 0.11 + Math.sin(t * 0.81) * 0.05,
    hrz = 0.03 * Math.sin(t * 1.4);
  let pokeBlink = 1,
    earKick = 0,
    panDip = 0,
    pawTuck = 0;

  if (poke) {
    if (poke.t > 0) {
      poke.t = Math.max(0, poke.t - dt);
      const u = 1 - poke.t / poke.dur; // 0 -> 1 over ~0.72s
      // Natural beat to register the touch (0..0.11), gentle hop moving away (0.11..0.64), soft settle (0.64..1)
      const pre = Math.sin(clamp((u - 0.04) / 0.14, 0, 1) * Math.PI);
      const airT = clamp((u - 0.12) / 0.5, 0, 1);
      const air = Math.sin(airT * Math.PI);
      const land = Math.sin(clamp((u - 0.6) / 0.24, 0, 1) * Math.PI);
      const settle = Math.sin(clamp((u - 0.6) / 0.4, 0, 1) * Math.PI * 1.8) * Math.exp(-Math.max(0, u - 0.6) * 6.5);
      // Smoothly move to his new "scooted away" spot on the scale pan while airborne
      const moveK = smooth(airT);
      poke.scootX = lerp(poke.sx0, poke.gx, moveK);
      poke.scootZ = lerp(poke.sz0, poke.gz, moveK);

      const duck = poke.zone === 'top' ? 1 : 0;
      const shimmy = Math.sin(airT * Math.PI * 2.0) * air * (duck ? 0.35 : 0.75);
      by += -0.04 * pre + poke.jumpH * Math.pow(air, 0.9) - 0.06 * duck * pre;
      sx += (0.06 + 0.05 * duck) * pre - 0.055 * air + 0.07 * land - 0.02 * settle;
      sy += -(0.08 + 0.06 * duck) * pre + 0.085 * air - 0.085 * land + 0.03 * settle;
      sz += 0.05 * pre - 0.04 * air + 0.05 * land;

      // Tilt & turn subtly AWAY from the poke direction
      brz += -poke.dirX * 0.15 * air + 0.07 * shimmy;
      bry += poke.dirX * 0.14 * air;
      brx += (poke.dirZ * 0.11 - 0.06) * air + 0.045 * land;
      hry += poke.dirX * 0.12 * air;
      hrx += (poke.zone === 'front' ? -0.14 : poke.zone === 'top' ? 0.12 : -0.07) * air + 0.04 * land;
      hrz += -poke.dirX * 0.08 * air + 0.06 * shimmy;
      pawTuck = air * (duck ? 0.45 : 0.85);
      if (u > 0.03 && u < 0.24) pokeBlink = 0.06 + Math.abs((u - 0.135) / 0.105) * 0.94;
      earKick = -(duck ? 0.42 : 0.24) * (air + pre * 0.6) + Math.sin(u * 32) * 0.11 * air;
      panDip = -0.022 * pre - 0.038 * land + 0.012 * settle;
    } else if (poke.holdT > 0) {
      poke.holdT = Math.max(0, poke.holdT - dt);
    } else {
      // Lazily drift back toward the center of the scale pan after a pause
      poke.scootX = damp(poke.scootX, 0, 1.35, dt);
      poke.scootZ = damp(poke.scootZ, 0, 1.35, dt);
    }
    bx += poke.scootX;
    bz += poke.scootZ;
    // Slight residual body turn away while holding his shifted spot
    bry += poke.scootX * 0.28;
  }
  if (Title.chamber && Title.chamber.userData.panGroup) {
    Title.chamber.userData.panGroup.position.y = panDip;
  }

  body.scale.set(sx, sy, sz);
  body.position.set(bx, by, bz);
  body.rotation.set(brx, bry, brz);
  shadow.position.set(bx, 0.014, bz);
  frontPaws.forEach((p, i) => {
    p.rotation.set(pawTuck * 0.55, 0, (i === 0 ? -1 : 1) * pawTuck * 0.14);
    p.position.z = 0.74 - pawTuck * 0.05;
  });
  backPaws.forEach((p, i) => {
    p.rotation.set(-pawTuck * (poke && poke.zone === 'back' ? 0.9 : 0.6), 0, (i === 0 ? -1 : 1) * pawTuck * 0.12);
  });
  shadow.material.opacity = clamp(0.98 - Math.max(0, by) * 1.15, 0.28, 0.98);
  head.rotation.set(hrx, hry, hrz);
  if (input.cursorIn && !isTouch && !reducedMotion.matches && Game.state === 'title') {
    const drift = pig.userData.drift;
    drift.x = damp(drift.x, (input.cursorX - 0.58) * 0.29, 5, dt);
    drift.y = damp(drift.y, (input.cursorY - 0.45) * 0.19, 5, dt);
    head.rotation.y += drift.x;
    head.rotation.x += drift.y;
  }
  const blink = Math.min(pokeBlink, Math.max(0.04, Math.min(1, Math.abs(((t + 0.44) % 4.35) - 3.2) * 11)));
  eyes.forEach((eye) => (eye.scale.y = blink));
  ears.forEach(
    (ear, i) => (ear.rotation.x = -0.22 + earKick + Math.sin(t * 18 + i) * 0.17 * Math.pow(Math.max(0, Math.cos(t * 2 + i)), 6)),
  );
}

export function animatePigPlay(pig, dt, t, P) {
  const { body, head, eyes, ears, frontPaws, backPaws, shadow } = pig.userData;
  const hsp = Math.hypot(P.vel.x, P.vel.z);
  const runNorm = P.onGround ? Math.min(1, hsp / 8.5) : 0;
  pig.userData.runT += dt * (4 + runNorm * 14);
  const rt = pig.userData.runT;
  // Miniature toy scale in gameplay (+ grows huge on Growth Serum!)
  const sc = 0.56 * (1 + P.giant * 1.35);
  pig.scale.setScalar(sc);
  pig.position.set(P.pos.x, P.pos.y, P.pos.z);

  // Smooth movement-aligned body facing so Subject 007 actually scurries & turns into strafes instead of sliding stiffly!
  const aimYaw = P.yaw + Math.PI;
  const attacking = Paws.punch[0].t >= 0 || Paws.punch[1].t >= 0 || P.laserFiring || Paws.wheekT >= 0;
  let wantYaw = aimYaw;
  if (!attacking && hsp > 1.2) {
    wantYaw = Math.atan2(P.vel.x, P.vel.z);
  }
  if (pig.userData.faceYaw === undefined) pig.userData.faceYaw = aimYaw;
  const yawDiff = wrapAngle(wantYaw - pig.userData.faceYaw);
  pig.userData.faceYaw = wrapAngle(pig.userData.faceYaw + yawDiff * Math.min(1, (attacking ? 18 : 10) * dt));
  pig.rotation.y = pig.userData.faceYaw;
  shadow.visible = false;

  // Plump potato bounce, gentle turn banking, jump tuck, belly-flop pancake, dash stretch
  let sx = 1,
    sy = 1 + Math.sin(t * 3.5) * 0.015,
    sz = 1,
    by = Math.abs(Math.sin(rt)) * 0.14 * runNorm,
    bRotX = 0,
    bRotY = 0;
  let bRotZ = Math.sin(rt) * 0.07 * runNorm + clamp(yawDiff * 0.18, -0.22, 0.22);
  if (!P.onGround) {
    by = 0.08;
    bRotX = clamp(-P.vel.y * 0.03, -0.35, 0.35);
  }
  if (P.flopping) {
    sx = 1.28;
    sy = 0.62;
    sz = 1.24;
    bRotX = 0.12;
  }
  if (P.dashing > 0) {
    sx = 0.86;
    sy = 0.86;
    sz = 1.28;
  }
  if (Paws.wheekT >= 0) {
    const k = Math.sin(Math.min(1, Paws.wheekT / 0.5) * Math.PI);
    bRotX -= 0.25 * k;
    by += 0.12 * k;
  }

  // Scurrying legs (higher kick so rear paws read clearly when running!)
  const legSw = runNorm * 0.78;
  backPaws[0].rotation.x = Math.sin(rt) * legSw;
  backPaws[1].rotation.x = -Math.sin(rt) * legSw;
  const pawMap = [frontPaws[0], frontPaws[1]];
  for (let i = 0; i < 2; i++) {
    const fp = pawMap[i],
      pp = Paws.punch[i];
    let prx = -Math.sin(rt + i * Math.PI) * legSw,
      pz = 0.74;
    if (pp.t >= 0) {
      const u = pp.t / pp.dur;
      const strike = Math.sin(clamp(u / 0.45, 0, 1) * Math.PI);
      prx = -1.65 * strike;
      pz = 0.74 + 0.52 * strike;
      bRotY += (i === 0 ? -1 : 1) * (pp.heavy ? 0 : 0.35 * strike);
      bRotX -= 0.18 * strike;
    }
    fp.rotation.x = prx;
    fp.position.z = pz;
  }
  body.scale.set(sx, sy, sz);
  body.position.set(0, by, 0);
  body.rotation.set(bRotX, bRotY, bRotZ);
  // Head looks gently toward the aim direction so you see its cute profile/ears while scurrying!
  const headLookY = clamp(wrapAngle(aimYaw - pig.userData.faceYaw) * 0.55, -0.55, 0.55);
  head.rotation.set(clamp(-P.pitch * 0.42, -0.35, 0.35), headLookY + Math.sin(rt) * 0.04 * runNorm, 0);
  const blink = Math.max(0.04, Math.min(1, Math.abs(((t + 0.44) % 4.35) - 3.2) * 11));
  eyes.forEach((eye) => (eye.scale.y = blink));
  ears.forEach((ear, i) => (ear.rotation.x = -0.22 + (Paws.wheekT >= 0 ? Math.sin(t * 48 + i) * 0.28 : Math.sin(rt + i) * 0.18 * runNorm)));
}
