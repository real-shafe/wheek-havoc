// The page and the modules have to agree with each other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { REVISION } from 'three';

const PUBLIC = new URL('../../public/', import.meta.url);
const html = readFileSync(new URL('index.html', PUBLIC), 'utf8');
const scripts = readdirSync(new URL('js/', PUBLIC), { recursive: true }).filter((file) => file.endsWith('.js'));

test('the page loads the version of three.js that the tests use', () => {
  const versions = [...html.matchAll(/\/npm\/three@0\.(\d+)\.\d+\//g)].map((match) => match[1]);
  assert.deepEqual(versions, [REVISION, REVISION]);
});

test('every element the code looks up is on the page', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const file of scripts) {
    const code = readFileSync(new URL(`js/${file}`, PUBLIC), 'utf8');
    for (const [, id] of code.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.has(id), `${file} looks for #${id}`);
  }
});
