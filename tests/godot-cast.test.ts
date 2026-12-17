import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {CARDS} from '../lib/data/cards';
import {ENEMIES} from '../lib/data/enemies';
import {characterPassives} from '../lib/data/passives';
import {GODOT_CAST,GODOT_ENEMIES,FIGHTER_BODIES,castCoverage,readyCastBodies} from '../lib/godot-cast';
import {GODOT_CHARACTER_FIGHTERS,godotPacksForFighter} from '../lib/godot-battle';

test('all25 cards have explicit separate bodies and every passive is inventoried',()=>{
 assert.equal(Object.keys(GODOT_CAST).length,25);
 for(const card of CARDS){const row=castCoverage(card.name);assert.ok(row);assert.equal(new Set(row!.bodies).size,row!.bodies.length);assert.equal(row!.passives.length,characterPassives(card.name).length);}
 assert.deepEqual(GODOT_CAST['Il Trio Tarallo'],['michele','antonio','marco']);
 assert.deepEqual(GODOT_CAST['Ugo e Cesarini'],['ugo','cesarini']);
});
test('ready-body coverage never treats a proposed master as a finished animation set',()=>{
 for(const name of ['Michele Castaldo','Ugo e Cesarini','Ugo Verola','Umberto Cesarini','Michele e Ugo','Michele e Cesarini'])assert.ok(readyCastBodies(name),name);
 for(const name of ['Antonio Marino','Bruno Silvati','Il Trio Tarallo','Unknown'])assert.equal(readyCastBodies(name),null);
 for(const body of Object.values(FIGHTER_BODIES))if(body.status==='ready')assert.ok(existsSync(body.atlas!));
});
test('all8 current enemies have honest sprite readiness and no invented passives',()=>{
 assert.equal(Object.keys(GODOT_ENEMIES).length,ENEMIES.length);
 for(const e of ENEMIES)assert.ok(GODOT_ENEMIES[e.nome]);
 assert.equal(GODOT_ENEMIES['Pinguino (Posa Akainu)'].status,'missing-variant');
});
test('Ugo readiness separates stat values and text cues from authored passive body motion',()=>{
 const passives=castCoverage('Ugo e Cesarini')!.passives;
 assert.equal(passives.find(p=>p.id==='fortuna')!.bodyMotion,'not-required-stat-only');
 assert.notEqual(passives.find(p=>p.id==='volonta-ludopatica')!.bodyMotion,'existing');
 assert.equal(passives.find(p=>p.id==='ultima-puntata')!.godotPresentation,'coin-label-only');
});
test('Sprint 1 Godot roster aligns with GODOT_CAST bodies and modular pack recipes',()=>{
 const bespokeDuos = new Set(['Ugo e Cesarini', 'Michele e Bruno']);
 for (const name of GODOT_CHARACTER_FIGHTERS) {
  const bodies = GODOT_CAST[name];
  assert.ok(bodies, `${name} must exist in GODOT_CAST`);
  assert.equal(bodies.includes('stepan'), false, `${name} must not require unready stepan body in Sprint 1`);
  const packs = godotPacksForFighter(name);
  assert.ok(packs.length >= 1, `${name} must declare at least one pack`);
  if (!bespokeDuos.has(name)) {
   assert.equal(packs.length, bodies.length, `${name} modular composition packs must match body count`);
  }
 }
});
