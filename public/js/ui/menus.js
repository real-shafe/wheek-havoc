// Buttons on the title, pause and end screens, the genetic bank and the settings.
import { SAVE, persist } from '../save.js';
import { PERKS } from '../config/upgrades.js';
import { $ } from './dom.js';
import { Quality } from '../render/quality.js';
import { Sound } from '../audio/sound.js';
import { CameraRig } from '../render/camera-rig.js';
import { Title } from '../title/title-screen.js';
import { Game } from '../game/game.js';
import { resumeGame } from './pause.js';

// menus
const onClick = (id, fn) => {
  const el = $(id);
  el.addEventListener('click', (e) => {
    Sound.init();
    Sound.uiClick();
    fn(e);
  });
  el.addEventListener('mouseenter', () => Sound.uiHover());
};

let shopFrom = 'title',
  setFrom = 'title';

export function initMenus() {
  onClick('startBtn', () => Game.startRun());
  onClick('camBtn', () => CameraRig.toggle());
  onClick('shopBtn', () => openShop('title'));
  onClick('helpBtn', () => {
    $('title').classList.add('hidden');
    $('guide').classList.remove('hidden');
    $('guideBack').focus();
  });
  onClick('guideBack', () => {
    $('guide').classList.add('hidden');
    $('title').classList.remove('hidden');
    $('helpBtn').focus();
  });
  onClick('setBtn', () => openSettings('title'));
  onClick('resumeBtn', () => resumeGame());
  onClick('pSetBtn', () => openSettings('pause'));
  onClick('quitBtn', () => {
    $('pause').classList.add('hidden');
    Game.endRun(false);
  });
  onClick('againBtn', () => {
    $('end').classList.add('hidden');
    Title.show();
    Game.startRun();
  });
  onClick('endShopBtn', () => openShop('end'));
  onClick('endTitleBtn', () => {
    $('end').classList.add('hidden');
    Title.show();
  });
  onClick('shopBack', () => {
    $('shop').classList.add('hidden');
    if (shopFrom === 'title') {
      $('title').classList.remove('hidden');
      Title.renderStats();
    } else $('end').classList.remove('hidden');
  });
  onClick('setBack', () => {
    $('settingsPanel').classList.add('hidden');
    persist();
    if (setFrom === 'title') $('title').classList.remove('hidden');
    else $('pause').classList.remove('hidden');
  });
}

function openShop(from) {
  shopFrom = from;
  $('title').classList.add('hidden');
  $('end').classList.add('hidden');
  $('shop').classList.remove('hidden');
  renderShop();
}

function renderShop() {
  $('bankSeeds').textContent = `${SAVE.seeds} SEEDS IN THE BANK`;
  $('perkList').innerHTML = PERKS.map((p) => {
    const lv = SAVE.perks[p.id] || 0,
      maxed = lv >= p.max,
      cost = p.cost(lv);
    return `<button class="perk" data-p="${p.id}" ${maxed || SAVE.seeds < cost ? 'disabled' : ''}><b>${p.name}<span class="lv">${lv} / ${p.max}</span></b><small>${p.desc}</small><span class="cost">${maxed ? 'MAXED' : cost + ' ❋'}</span></button>`;
  }).join('');
  $('perkList')
    .querySelectorAll('.perk')
    .forEach((b) =>
      b.addEventListener('click', () => {
        const p = PERKS.find((x) => x.id === b.dataset.p),
          lv = SAVE.perks[p.id] || 0,
          cost = p.cost(lv);
        if (lv >= p.max || SAVE.seeds < cost) return;
        SAVE.seeds -= cost;
        SAVE.perks[p.id] = lv + 1;
        persist();
        Sound.levelUp();
        renderShop();
      }),
    );
}

function openSettings(from) {
  setFrom = from;
  $('title').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('settingsPanel').classList.remove('hidden');
  const S = SAVE.settings;
  const bind = (id, key, fmt, apply) => {
    const el = $(id),
      out = $('o' + id.slice(1));
    el.value = S[key];
    if (out) out.textContent = fmt(S[key]);
    el.oninput = () => {
      S[key] = +el.value;
      if (out) out.textContent = fmt(S[key]);
      apply && apply(S[key]);
    };
  };
  bind('sSens', 'sens', (v) => v.toFixed(2) + '×');
  bind('sFov', 'fov', (v) => v + '°');
  bind(
    'sVol',
    'vol',
    (v) => Math.round(v * 100) + '%',
    (v) => Sound.setVolume(v),
  );
  bind(
    'sMusic',
    'music',
    (v) => Math.round(v * 100) + '%',
    (v) => Sound.setMusic(v),
  );
  bind('sShake', 'shake', (v) => Math.round(v * 100) + '%');
  $('sQual').value = S.quality;
  $('sQual').onchange = () => {
    S.quality = $('sQual').value;
    Quality.level = 2;
    Quality.pr = Math.min(devicePixelRatio || 1, 1.5);
    Quality.apply();
  };
  $('sInv').checked = !!S.invertY;
  $('sInv').onchange = () => {
    S.invertY = $('sInv').checked;
  };
}
