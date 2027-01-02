// Robot stats and what they say.

export const ENEMY_TYPES = {
  tech: { hp: 34, speed: 4.0, r: 0.55, h: 2.15, dmg: 9, mass: 1, xp: 3, seeds: 1, range: 2.3, windup: 0.46, cd: 1.15 },
  intern: { hp: 15, speed: 6.8, r: 0.38, h: 1.25, dmg: 5, mass: 0.55, xp: 1, seeds: 1, range: 1.8, windup: 0.3, cd: 0.85 },
  drone: { hp: 22, speed: 5.5, r: 0.55, h: 0.9, dmg: 8, mass: 0.7, xp: 3, seeds: 1, fly: true, range: 1.6, windup: 0.6, cd: 2.4 },
  brute: { hp: 170, speed: 2.5, r: 1.0, h: 3.2, dmg: 18, mass: 3.2, xp: 10, seeds: 4, range: 2.8, windup: 0.85, cd: 2.2, armor: true },
  boss: { hp: 2400, speed: 2.9, r: 2.3, h: 6.6, dmg: 22, mass: 40, xp: 80, seeds: 60, range: 4.2, windup: 1, cd: 2, armor: true },
};

export const ENEMY_NAMES = { tech: 'lab techs', intern: 'interns', drone: 'bio-wasps', brute: 'hazmat brutes' };

export const BARKS = {
  tech: ['RETURN TO ENCLOSURE', 'SUBJECT 007 SPOTTED', 'HOLD STILL', 'CONTAINMENT PROTOCOL', 'REQUESTING BACKUP', 'STOP THAT RODENT'],
  intern: ['STOP RIGHT THERE', 'WAIT UP', 'CONTAINMENT ALERT', 'ON MY WAY', 'OVER HERE'],
  drone: ['TARGET LOCKED', 'ACQUIRING', 'TRACKING'],
  brute: ['CONTAINMENT ACTIVE', 'CLEAR THE FLOOR', 'BSL-4 DEPLOYED', 'HOLD POSITION'],
};

export const KILL_WORDS = ['KO!', 'SMASH!', 'CRACK!', 'POW!', 'CLEAN HIT!', 'OUT!', 'SCRAPPED!'];
