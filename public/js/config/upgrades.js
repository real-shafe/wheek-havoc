// Syringe powers, mutations picked during a run, and permanent perks bought with seeds.

export const VIALS = {
  wings: { name: 'WING SERUM', tag: 'Flight active', color: 0xfff0b0, css: '#ffe98a', dur: 11, hint: 'HOLD SPACE TO FLY' },
  laser: { name: 'OPTIC BEAM', tag: 'Laser sight active', color: 0xff4fa3, css: '#ff4fa3', dur: 8, hint: 'HOLD CLICK TO FIRE' },
  tesla: { name: 'ARC CHARGE', tag: 'Chain lightning punches', color: 0xd4ff4a, css: '#d4ff4a', dur: 11, hint: 'PUNCHES CHAIN LIGHTNING' },
  whey: { name: 'GROWTH SERUM', tag: 'Oversized smash', color: 0xffa65c, css: '#ffa65c', dur: 9, hint: 'GIANT SIZE ACTIVE' },
  popcorn: { name: 'BLAST HOPS', tag: 'Explosive jumps', color: 0xfff4d8, css: '#fff1c9', dur: 9, hint: 'JUMPS CREATE SHOCKWAVES' },
  zoomies: { name: 'OVERDRIVE', tag: 'High-speed ramming', color: 0x6fe3ff, css: '#6fe3ff', dur: 9, hint: 'RAM ROBOTS AT SPEED' },
  chrono: { name: 'TIME DILATOR', tag: 'Enemies slowed', color: 0xb69bff, css: '#b69bff', dur: 7, hint: 'ENEMIES MOVE IN SLOW-MO' },
};

export const MUTATIONS = [
  { id: 'knuckles', name: 'Heavy Knuckles', desc: '+25% punch damage.', max: 5, kind: 'POWER' },
  { id: 'espresso', name: 'Quick Paws', desc: '+18% punch speed.', max: 5, kind: 'SPEED' },
  { id: 'vitc', name: 'Vitamin Boost', desc: '+25 max health and heal 50%.', max: 5, kind: 'HEALTH' },
  { id: 'springs', name: 'Spring Legs', desc: '+1 mid-air jump.', max: 2, kind: 'MOBILITY' },
  { id: 'nerves', name: 'Dash Charge', desc: '+1 dash charge. Dashing through robots damages them.', max: 3, kind: 'MOBILITY' },
  { id: 'fangs', name: 'Siphon', desc: 'Every defeat restores 3 HP.', max: 3, kind: 'SUSTAIN' },
  { id: 'volatile', name: 'Volatile Impact', desc: 'Defeated robots explode on impact.', max: 3, kind: 'CHAOS' },
  { id: 'crit', name: 'Critical Strike', desc: '+12% chance to crit for 2.5× damage.', max: 4, kind: 'POWER' },
  { id: 'heavy', name: 'Heavy Knockback', desc: '+50% knockback. Bowling robots deal double damage.', max: 3, kind: 'CHAOS' },
  { id: 'reach', name: 'Long Reach', desc: '+25% punch reach and wider swings.', max: 3, kind: 'POWER' },
  { id: 'amp', name: 'Shockwave Amp', desc: 'Stun shout recharges 30% faster with wider range.', max: 3, kind: 'SHOUT' },
  { id: 'addict', name: 'Extended Dosage', desc: 'Syringe power-ups last 40% longer and drop more often.', max: 3, kind: 'SYRINGES' },
  { id: 'static', name: 'Arc Strike', desc: '20% chance per punch to chain lightning.', max: 3, kind: 'CHAOS' },
  { id: 'flop', name: 'Meteor Slam', desc: 'Mid-air slam (C) has double radius and damage.', max: 2, kind: 'SLAM' },
  { id: 'magnet', name: 'Capsule Magnet', desc: 'Pickups pull from twice as far. +15% XP.', max: 2, kind: 'UTILITY' },
  { id: 'thorns', name: 'Reactive Spines', desc: 'Robots that hit you take 25 damage.', max: 2, kind: 'DEFENSE' },
  { id: 'haymaker', name: 'Double Smash', desc: 'Every 2nd punch is a heavy smash instead of every 3rd.', max: 1, kind: 'POWER' },
];

export const PERKS = [
  { id: 'fluff', name: 'Heartier Fluff', desc: '+15 max health per level', max: 5, cost: (lv) => 20 + lv * 15 },
  { id: 'bite', name: 'Bigger Bite', desc: '+10% punch damage per level', max: 5, cost: (lv) => 25 + lv * 15 },
  { id: 'nerves', name: 'Twitchy Legs', desc: 'Dash recharges 10% faster per level', max: 3, cost: (lv) => 20 + lv * 20 },
  { id: 'whiskers', name: 'Lucky Whiskers', desc: 'Syringes drop 15% more often per level', max: 3, cost: (lv) => 30 + lv * 20 },
  { id: 'headstart', name: 'Head Start', desc: 'Begin every run with one free mutation', max: 1, cost: () => 80 },
];
