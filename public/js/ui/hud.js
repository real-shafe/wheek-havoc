// The HUD. refresh() draws the current state; the other methods show one-off messages.
import { wrapAngle, fmtTime } from '../math.js';
import { _v1 } from '../vectors.js';
import { isTouch } from '../device.js';
import { SAVE, persist } from '../save.js';
import { HALF, SECTORS } from '../config/arena.js';
import { WAVES } from '../config/waves.js';
import { VIALS } from '../config/upgrades.js';
import { $ } from './dom.js';
import { camera } from '../render/scene.js';
import { Player } from '../player/player.js';
import { punchTargets } from '../player/attacks.js';
import { Game } from '../game/game.js';

export const Hud = {
  shown: {}, // what each part last showed, so the page is only touched when something changes
  hints: [],
  hintT: 0,
  hintShowing: false,
  seenHints: new Set(),
  hurtArc: 0,

  show() {
    $('hud').classList.remove('hidden');
    if (isTouch) $('touch').classList.remove('hidden');
  },
  hide() {
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
  },
  showBoss(on) {
    $('bossUi').classList.toggle('hidden', !on);
  },
  // Where to go next, with an arrow to the exit. null hides it.
  objective(text) {
    $('objective').classList.toggle('hidden', !text);
    if (text) $('objTxt').textContent = text;
  },
  // Covers the screen between two sectors.
  curtain(closed) {
    if (closed) $('fade').classList.remove('intro');
    $('fade').classList.toggle('on', closed);
  },
  cameraMode(third) {
    $('camLbl').textContent = third ? '3RD DIORAMA' : '1ST PERSON';
  },
  // Starts a CSS animation again from the beginning.
  replay(id, name) {
    const el = $(id);
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  },
  hitmark(crit) {
    const h = $('hitmark');
    h.className = 'hitmark';
    void h.offsetWidth;
    h.className = 'hitmark on' + (crit ? ' crit' : '');
  },
  announce(t1, t2, color = '#fff3d6', dur = 2.4) {
    $('a1').textContent = t1;
    $('a2').textContent = t2 || '';
    $('announce').style.setProperty('--ac', color);
    $('announce').style.setProperty('--ad', dur + 's');
    this.replay('announce', 'on');
  },
  shout(t) {
    $('shout').textContent = t;
    this.replay('shout', 'on');
  },
  hint(text, dur, key) {
    if (key && (this.seenHints.has(key) || (SAVE.hints || []).includes(key))) return;
    if (key) {
      this.seenHints.add(key);
      SAVE.hints = [...(SAVE.hints || []), key];
      persist();
    }
    this.hints.push({ text, dur });
  },
  hurtFrom(from) {
    const dts = _v1.copy(from).negate();
    const th = Math.atan2(-dts.x, -dts.z),
      rel = wrapAngle(th - Player.yaw);
    const el = $('hurt' + (this.hurtArc = ((this.hurtArc || 0) + 1) % 3));
    el.style.transform = `rotate(${-rel}rad)`;
    el.style.transition = 'none';
    el.style.opacity = 1;
    void el.offsetWidth;
    el.style.transition = 'opacity .8s ease .15s';
    el.style.opacity = 0;
  },
  buildPips() {
    $('pips').innerHTML = Array.from({ length: Player.dashMax }, () => '<div class="pip"><i></i></div>').join('');
    this.shown.pips = Player.dashMax;
  },
  // Only signal attacks from outside the view, or help locate the last few robots.
  updateBearings() {
    const arrows = $('bearing').children,
      targets = [];
    const live = Game.enemies.filter((e) => !e.dead && !e.removed);
    const locate = !Game.queue.length && live.length <= 3 && Game.phase === 'fight';
    const limit = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    for (const e of live) {
      const danger = ['windup', 'dive', 'charge'].includes(e.state) && e.stun <= 0;
      if (!danger && !locate) continue;
      const dx = e.pos.x - Player.pos.x,
        dz = e.pos.z - Player.pos.z;
      const angle = wrapAngle(Math.atan2(dx, -dz) + Player.yaw);
      if (Math.abs(angle) > limit) targets.push({ angle, danger, d: dx * dx + dz * dz });
    }
    targets.sort((a, b) => Number(b.danger) - Number(a.danger) || a.d - b.d);
    for (let i = 0; i < arrows.length; i++) {
      const t = targets[i],
        el = arrows[i];
      el.hidden = !t;
      if (t) {
        el.classList.toggle('danger', t.danger);
        el.style.transform = 'rotate(' + t.angle + 'rad)';
      }
    }
  },
  refresh(force = false) {
    if ($('hud').classList.contains('hidden')) return;
    const P = Player,
      h = this.shown;
    const set = (k, v, fn) => {
      if (force || h[k] !== v) {
        h[k] = v;
        fn(v);
      }
    };
    set('hp', Math.ceil(P.hp) + '/' + P.maxHp, () => {
      const k = Math.max(0, P.hp / P.maxHp);
      $('hpFill').style.transform = `scaleX(${k})`;
      $('hpGhost').style.transform = `scaleX(${k})`;
      $('hpTxt').textContent = `${Math.ceil(Math.max(0, P.hp))} / ${P.maxHp}`;
    });
    set('xp', Math.round((Game.xp / Game.xpNext) * 100), (v) => ($('xpFill').style.transform = `scaleX(${v / 100})`));
    set('lvl', Game.level, (v) => ($('lvl').textContent = v));
    set('pend', Game.pending, (v) => ($('pending').textContent = v ? `+${v} MUTATION${v > 1 ? 'S' : ''} AFTER THIS WAVE` : ''));
    const S = SECTORS[Game.sector];
    set('sec', Game.sector, () => ($('sectorName').textContent = `SECTOR 0${Game.sector + 1} · ${S.name}`));
    const waveTxt =
      Game.sector === 3
        ? 'BOSS FIGHT'
        : Game.phase === 'breach_rattle'
          ? 'DOOR BREACH!'
          : Game.phase === 'exit' || Game.phase === 'pre_breach'
            ? 'SECTOR CLEAR'
            : `WAVE ${Game.wave + 1} / ${WAVES[Game.sector].length}`;
    set('wave', waveTxt, (v) => ($('waveTxt').textContent = v));
    const left = Game.phase === 'fight' ? Game.queue.length + Game.enemies.filter((e) => !e.dead).length : 0;
    set('left', left, (v) => ($('leftTxt').textContent = v ? `${v} ROBOT${v > 1 ? 'S' : ''} LEFT` : ''));
    set('seeds', Game.runSeeds, (v) => ($('seedHud').innerHTML = `${v}<small>SEEDS</small>`));
    set('clock', Math.floor(Game.time), () => ($('clock').textContent = fmtTime(Game.time)));
    if (h.pips !== P.dashMax) this.buildPips();
    const pips = $('pips').children;
    for (let i = 0; i < pips.length; i++) {
      const f = i < P.dashCharges ? 1 : i === P.dashCharges ? P.dashRecharge / P.dashTime : 0;
      pips[i].firstChild.style.height = f * 100 + '%';
    }
    const wr = $('wheekRing'),
      wp = 1 - Math.max(0, P.wheekCd) / P.wheekMax;
    wr.style.setProperty('--p', wp.toFixed(3));
    wr.classList.toggle('ready', wp >= 1);
    // vial chips
    const active = Object.keys(P.vials).filter((k) => P.vials[k] > 0);
    set('vk', active.join(','), () => {
      $('vialList').innerHTML = active
        .map(
          (k) =>
            `<div class="vchip" style="--vc:${VIALS[k].css}" data-k="${k}"><span class="vdot"></span><b>${VIALS[k].name}</b><span class="vt"><i></i></span></div>`,
        )
        .join('');
    });
    for (const el of $('vialList').children) {
      const k = el.dataset.k;
      const max = VIALS[k].dur * (1 + 0.4 * (P.mut.addict || 0));
      el.querySelector('i').style.transform = `scaleX(${Math.max(0, P.vials[k] / max)})`;
    }
    // boss
    if (Game.boss) {
      const k = Math.max(0, Game.boss.hp / Game.boss.maxHp);
      $('bossFill').style.transform = `scaleX(${k})`;
      $('bossGhost').style.transform = `scaleX(${k})`;
    }
    // combo
    const showCombo = Game.combo >= 3;
    set('cshow', showCombo, (v) => $('combo').classList.toggle('hidden', !v));
    if (showCombo) {
      set('cn', Game.combo, (v) => ($('comboN').textContent = '×' + v));
      const col =
        Game.combo >= 50
          ? '#ff4fa3'
          : Game.combo >= 35
            ? '#ff8a1f'
            : Game.combo >= 20
              ? '#8dff4a'
              : Game.combo >= 10
                ? '#ffd23f'
                : '#fff3d6';
      set('cc', col, (v) => $('combo').style.setProperty('--cc', v));
      $('comboBar').style.transform = `scaleX(${Math.max(0, Game.comboT / 2.6)})`;
    }
    // objective arrow toward the exit
    if (Game.phase === 'exit' || Game.phase === 'pre_breach') {
      const th = Math.atan2(-(0 - P.pos.x), -(-HALF - P.pos.z)),
        rel = wrapAngle(th - P.yaw);
      $('objArrow').style.transform = `rotate(${-rel}rad)`;
    }
    this.updateBearings();
    if (isTouch) {
      set('dashCount', P.dashCharges, (n) => {
        $('tDash').classList.toggle('spent', !n);
        $('tDash').textContent = n ? 'DASH ×' + n : 'DASH';
      });
      set('shoutCd', Math.max(0, Math.ceil(P.wheekCd)), (n) => {
        $('tWheek').classList.toggle('spent', n > 0);
        $('tWheek').textContent = n ? n + 's' : 'WHEEK';
      });
      set('inAir', !P.onGround, (v) => $('tFlop').classList.toggle('armed', v));
    }
    // crosshair spread
    const ready = P.vials.laser <= 0 && punchTargets().length > 0;
    set('inReach', ready, (v) => $('cross').classList.toggle('in-reach', v));
    const spread = P.punchCd > 0 ? 1.25 : ready ? 0.78 : 1;
    if (h.spread !== spread) {
      h.spread = spread;
      $('cross').style.transform = `scale(${spread})`;
    }
    // hints
    if (this.hintT <= 0 && this.hints.length) {
      const q = this.hints.shift();
      $('hint').textContent = q.text;
      $('hint').style.opacity = 1;
      this.hintT = q.dur;
      this.hintShowing = true;
    } else if (this.hintT <= 0 && this.hintShowing) {
      $('hint').style.opacity = 0;
      this.hintShowing = false;
    }
    if (!this.hintShowing && $('hint').style.opacity !== '0') $('hint').style.opacity = 0;
  },
};
