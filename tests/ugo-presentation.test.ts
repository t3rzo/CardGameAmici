import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import UgoHUD, { UgoCardBadges } from "../components/UgoPassivesHUD";
import { createUgoPassives } from "../lib/game/ugo-cesarini-passives";
import { characterPassives } from "../lib/data/passives";
(globalThis as typeof globalThis & { React: typeof React }).React = React;
const seed = () => ({ ...createUgoPassives("Ugo e Cesarini")!, turn: 1 });
test("schede condivise contengono Fortuna, dado, dominio,slot e Ultima con regole esatte", () => {
  const items = characterPassives("Ugo e Cesarini");
  assert.equal(items.length, 5);
  const copy = items
    .map(
      (x) =>
        x.name + " " + x.effect + " " + x.conditions + " " + x.limits.join(" "),
    )
    .join(" ");
  for (const text of [
    "Fortuna",
    "Volontà Ludopatica",
    "Scommettitore nato",
    "Sindrome del giocatore sfrenato",
    "Ultima puntata",
    "24%",
    "50%",
    "40%",
    "80%",
    "0/2",
  ])
    assert.ok(copy.includes(text), text);
  assert.ok(characterPassives("Michele e Ugo").every(passive=>!['volonta-farmer','ultima-puntata'].includes(passive.id)));
});
test("Ultima automatica mostra requisiti e attende HP sufficienti senza pulsanti", () => {
  const state = { ...seed(), luck: 60, negatives: 2, failedSlots: 1 };
  const html = renderToStaticMarkup(
    React.createElement(UgoHUD, {
      state,
      maxHp: 150,
      hp: 60,
      stats: {attack:50,defense:20,health:150,speed:40},enemyHp:100,enemyDefense:20,
    }),
  );
  assert.match(html, /Fortuna/);
  assert.match(html, /60%/);
  assert.match(html, /Dadi negativi/);
  assert.match(html, /Slot senza corrispondenze/);
  assert.match(html, /60 HP/);
  assert.match(html, /letale/);
  assert.doesNotMatch(html, /<button/);
  assert.match(html, /HP insufficienti/);
});
test("Ultima esaurita resta senza pulsanti, countdown indica turni non azioni", () => {
  const state = { ...seed(), used: true, deathAt: 3, jackpotUntil: 2 };
  const html = renderToStaticMarkup(
    React.createElement(UgoHUD, {
      state,
      maxHp: 100,
      hp: 100,
      stats: {attack:50,defense:20,health:100,speed:40},enemyHp:100,enemyDefense:20,
    }),
  );
  assert.match(html, /ESAURITO/);
  assert.match(html, /2 turni/);
  assert.doesNotMatch(html, /<button/);
  assert.match(
    renderToStaticMarkup(React.createElement(UgoCardBadges, { state })),
    /0\/2/,
  );
});

test('finisher HUD uses the same target window as main combat and explains the remaining risk',()=>{
 const state={...seed(),luck:60,negatives:2,failedSlots:1,attackBonus:24};
 const props={state,maxHp:300,hp:200,stats:{health:300,attack:50,defense:20,speed:40},enemyDefense:20};
 const far=renderToStaticMarkup(React.createElement(UgoHUD,{...props,enemyHp:181}));
 assert.match(far,/181 \/ 180 HP nemici/);assert.match(far,/In attesa della finestra finale/);
 const near=renderToStaticMarkup(React.createElement(UgoHUD,{...props,enemyHp:180}));
 assert.match(near,/Automatica al prossimo attacco/);assert.match(near,/Non garantisce la vittoria/);
 assert.doesNotMatch(near,/<button/);
});
