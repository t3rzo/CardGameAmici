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
  assert.equal(characterPassives("Michele e Ugo").length, 0);
});
test("Ultima mostra requisiti e costo esatto letale, rimane utilizzabile se pronta", () => {
  const state = { ...seed(), luck: 60, negatives: 2, failedSlots: 1 };
  const html = renderToStaticMarkup(
    React.createElement(UgoHUD, {
      state,
      maxHp: 150,
      hp: 60,
      disabled: false,
      onUltima: () => {},
    }),
  );
  assert.match(html, /Fortuna/);
  assert.match(html, /60%/);
  assert.match(html, /Dadi negativi/);
  assert.match(html, /Slot senza corrispondenze/);
  assert.match(html, /60 HP/);
  assert.match(html, /letale/);
  assert.doesNotMatch(html, /<button[^>]*disabled/);
});
test("stato usato e Rapidità bloccano altro uso, countdown indica turni non azioni", () => {
  const state = { ...seed(), used: true, deathAt: 3, jackpotUntil: 2 };
  const html = renderToStaticMarkup(
    React.createElement(UgoHUD, {
      state,
      maxHp: 100,
      hp: 100,
      disabled: false,
      onUltima: () => {},
    }),
  );
  assert.match(html, /ESAURITO/);
  assert.match(html, /2 turni/);
  assert.match(html, /<button[^>]*disabled/);
  assert.match(
    renderToStaticMarkup(React.createElement(UgoCardBadges, { state })),
    /0\/2/,
  );
});
