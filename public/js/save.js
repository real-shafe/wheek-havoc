// Saved progress and settings, kept in localStorage.
import { reducedMotion } from './device.js';

const KEY = 'wheek-havoc-3d-v1'; // the game's first name. Changing it would lose everyone's progress.

const defaults = () => ({
  seeds: 0,
  runs: 0,
  wins: 0,
  bestSector: 0,
  bestKills: 0,
  perks: { fluff: 0, bite: 0, nerves: 0, whiskers: 0, headstart: 0 },
  settings: { sens: 1, fov: 84, vol: 0.8, music: 0.55, shake: reducedMotion.matches ? 0.35 : 1, quality: 'auto', invertY: false },
});

// Saves from older versions lack the newer fields, so fill those in.
export function mergeSave(saved) {
  const base = defaults();
  return { ...base, ...saved, perks: { ...base.perks, ...saved?.perks }, settings: { ...base.settings, ...saved?.settings } };
}

function load() {
  try {
    return mergeSave(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return defaults();
  } // storage blocked or unreadable: play without it
}

export const SAVE = load();

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(SAVE));
  } catch {
    /* storage blocked or full */
  }
}
