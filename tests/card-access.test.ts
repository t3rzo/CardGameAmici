import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARDS, findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES } from '../lib/data/zones';
import { DEFAULT_SAVE } from '../lib/types';
import { defaultSave } from '../lib/save';
import { getEquipmentOwnership } from '../lib/game/equipment-ownership';
import { saveView } from '../lib/game/state';

// Keep the actual access decisions and rendered controls; replace only the
// provider boundary and Next's router/layout, which need a mounted app.
let components: { Detail: ComponentType<Record<string, unknown>>; Collection: ComponentType<Record<string, unknown>>; Battle: ComponentType<Record<string, unknown>>; Scouting: ComponentType<Record<string, unknown>>; setGame(value: unknown): void };
before(async () => {
  const result = await build({
    stdin: { contents: `export {default as Detail} from './components/CardDetail';export {default as Collection} from './components/CollectionView';export {default as Battle} from './components/Battle';export {default as Scouting} from './components/BattleScouting';export {setGame} from 'test-game';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
    loader: { '.css': 'empty' },
    plugins: [{ name: 'access-boundaries', setup(builder) {
      builder.onLoad({ filter: /[\\/]components[\\/]GameProvider\.tsx$/ }, () => ({ contents: `export {useGame} from 'test-game'`, loader: 'ts' }));
      builder.onResolve({ filter: /^test-game$/ }, () => ({ path: 'game', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'let game;export function setGame(value){game=value}export function useGame(){return game}', loader: 'js' }));
      builder.onLoad({ filter: /[\\/]components[\\/]redesign[\\/]CatalogFrame\.tsx$/ }, () => ({ contents: 'export default function Frame({children}){return children}', loader: 'js' }));
      builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'router', namespace: 'router' }));
      builder.onLoad({ filter: /.*/, namespace: 'router' }, () => ({ contents: 'export function useRouter(){return {push(){throw Error("Unexpected navigation during render")}}}', loader: 'js' }));
    } }],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  components = module.exports as typeof components;
});

function render(screen: 'Detail' | 'Battle', props = {}, collection: Record<string, unknown> = {}, ready = true) {
  components.setGame({ ready, collection, save: DEFAULT_SAVE, equipmentOwnership: { stock: [], assignments: [] } });
  return renderToStaticMarkup(createElement(components[screen], screen === 'Detail' ? { card: findCard('Michele Castaldo'), onCyber() {}, ...props } : props));
}

test('B4 carte: il dettaglio consultabile non offre aggiunte gratuite e disabilita Combatti senza possesso', () => {
  const html = render('Detail');
  assert.match(html, /Michele Castaldo/);
  assert.doesNotMatch(html, /Aggiungi alla Collezione/);
  assert.match(html, /<button[^>]*class="rs-action"[^>]*disabled=""[^>]*><span>[^]*?Combatti con Michele Castaldo/);
  assert.match(html, /href="\/summon"/);
});

test('B4 carte: una carta già posseduta conserva il comando Combatti attivo', () => {
  const html = render('Detail', {}, { 'Michele Castaldo': { level: 7, xp: 25, collectedAt: 1000 } });
  assert.match(html, /<button[^>]*class="rs-action"(?![^>]*disabled)[^>]*>/);
  assert.match(html, /Nella Collezione/);
});

test('B4 carte: URL diretto con carta non posseduta o default non sbloccato è bloccato', () => {
  for (const props of [{ cardName: 'Michele Castaldo' }, {}, { cardName: '  MICHELE CASTALDO  ' }, { cardName: 'Marco Manna', zoneId: 'torre' }]) {
    const html = render('Battle', props);
    assert.match(html, /Nessun Amico nel tuo salvataggio/);
    assert.match(html, /href="\/summon"/);
    assert.doesNotMatch(html, /Preparazione del combattimento|Zona bloccata/);
  }
});

test('B4 carte: nome inesistente non ripiega su una carta posseduta', () => {
  assert.match(render('Battle', { cardName: 'Carta inesistente' }, { 'Michele Castaldo': {} }), /Carta non disponibile/);
});

test('B4 carte: possesso canonico accettato e controllo zone conservato, soltanto dopo ready', () => {
  const collection = { 'Michele Castaldo': {} };
  assert.match(render('Battle', { cardName: 'michele castaldo' }, collection), /Preparazione del combattimento/);
  assert.match(render('Battle', { cardName: 'Michele Castaldo', zoneId: 'torre' }, collection), /Zona bloccata/);
  assert.match(render('Battle', {}, {}, false), /Preparazione del combattimento/);
});

test('equipaggiamento: il dettaglio mostra HP effettivi, vita base e bonus critico, poi torna alla base', () => {
  const save = defaultSave(1000);
  const card = { ...findCard('Michele Castaldo')!, stats: { attack: 20, health: 30, defense: 10, speed: 15 } };
  save.collection[card.name] = { collectedAt: 1, level: 1, xp: 0 };
  save.inventory.items = ['Sudario del Vuoto', 'Glitch Blade'];
  save.equipment[card.name] = { armor: 'Sudario del Vuoto', weapon: 'Glitch Blade' };
  const detail = () => {
    components.setGame({ ready: true, collection: save.collection, save: saveView(save), equipmentOwnership: getEquipmentOwnership(save) });
    return renderToStaticMarkup(createElement(components.Detail, { card, onCyber() {} }));
  };
  const html = detail();
  assert.match(html, /HP effettivi<\/span><strong>210<\/strong>/);
  assert.match(html, /Vita base: 30/);
  assert.match(html, /Critico: /);
  save.equipment = {};
  const removed = detail();
  assert.match(removed, /HP effettivi<\/span><strong>150<\/strong>/);
  assert.match(removed, /Attacco<\/span><strong>20<\/strong>/);
});

test('Prestigio cosmetico e copie: CardDetail e CollectionView espongono copie, grado e potenziamento Polvere', () => {
  const card = findCard('Michele Castaldo')!;
  components.setGame({
    ready: true,
    saving: true,
    collection: { [card.name]: { level: 4, xp: 10, collectedAt: 1000 } },
    cardMeta: { [card.name]: { copies: 3, prestige: 2 } },
    resonanceDust: 120,
    save: DEFAULT_SAVE,
    equipmentOwnership: { stock: [], assignments: [] },
    upgradePrestige: () => true,
    notify: () => {},
  });
  const detailHtml = renderToStaticMarkup(createElement(components.Detail, { card, onCyber() {} }));
  assert.match(detailHtml, /data-prestige="2"/);
  assert.match(detailHtml, /×3 copie/);
  assert.match(detailHtml, /Potenzia a Prestigio 3 · 100 Polvere/);
  assert.match(detailHtml, /<button[^>]*class="rs-prestige-upgrade"(?![^>]*disabled)/);

  const collectionHtml = renderToStaticMarkup(createElement(components.Collection, {}));
  assert.match(collectionHtml, /120<\/strong> Polvere di Risonanza/);
  assert.match(collectionHtml, /data-prestige="2"/);
  assert.match(collectionHtml, /×3 copie/);
  assert.match(collectionHtml, /★ Prestigio 2/);
});

test('BattleScouting: espone tutte le carte possedute come riserve senza troncamento a 8', () => {
  const ownedTwelve = CARDS.slice(0, 12);
  const collection = Object.fromEntries(ownedTwelve.map((c, idx) => [c.name, { level: 1, xp: 0, collectedAt: 1000 + idx }]));
  components.setGame({
    ready: true,
    saving: true,
    collection,
    items: { potions: 2, items: [] },
    save: DEFAULT_SAVE,
    equipmentOwnership: { stock: [], assignments: [] },
    equip: () => ({ ok: true, changed: true }),
    unequip: () => ({ ok: true, changed: true }),
  });
  const html = renderToStaticMarkup(createElement(components.Scouting, {
    cardName: ownedTwelve[0].name,
    zone: ZONES[0],
    enemy: ENEMIES[0],
    isBoss: false,
    selectedTonic: 'none',
    onSelectTonic: () => {},
    squadNames: [ownedTwelve[0].name, ownedTwelve[11].name],
    costCapEnabled: false,
    onToggleCostCap: () => {},
    onChangeSquad: () => {},
    onChangeCard: () => {},
    onStartBattle: () => {},
  }));
  // L'11ª riserva (indice 11) deve essere visibile e già spuntata
  assert.ok(html.includes(ownedTwelve[11].name), 'la 12ª carta posseduta deve essere selezionabile come riserva');
  assert.ok(html.includes(ownedTwelve[10].name), 'la 11ª carta posseduta deve essere selezionabile come riserva');
});
