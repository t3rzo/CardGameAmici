import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import {
  CHARACTER_SKILL_KITS,
  getCharacterSkillKit,
  getSkillCardBySlot,
  type SkillCardSlot,
} from '../lib/data/character-skills';
import {
  FLOW_MOVE_BLUEPRINT,
  FLOW_MOVE_BLUEPRINT_LIST,
  getFlowMoveBlueprint,
} from '../lib/data/flow-move-blueprint';
import {
  computeSquadSynergy,
  getLeaderAura,
  getTagAssistBonus,
} from '../lib/game/team-bonds';

test('Layer 1 Aura Capitano: tutte le 25 carte generano un Aura Capitano valida con bonus reali', () => {
  for (const card of CARDS) {
    const aura = getLeaderAura(card.name);
    assert.equal(aura.leaderName, card.name);
    assert.ok(aura.name.length > 0);
    assert.ok(aura.shortTag.length > 0);
    assert.equal(/partita/i.test(aura.summary), false);
    const modCount = Object.values(aura.modifiers).filter((v) => typeof v === 'number' && v > 0).length;
    assert.ok(modCount >= 1, `Aura Capitano senza bonus per ${card.name}`);
  }
});

test('Layer 2 Legami d’Amicizia: coppie iconiche, trio, Mono-Essenza e Triangolo Perfetto', () => {
  // 1 carta duo da sola NON auto-attiva un legame di coppia
  const soloDuo = computeSquadSynergy(['Antonio e Stepan']);
  assert.ok(soloDuo.leaderAura !== null);
  assert.equal(soloDuo.activeBonds.length, 0);

  // Coppie iconiche in slot distinti
  const marcoMichele = computeSquadSynergy(['Marco Manna', 'Michele Castaldo']);
  assert.ok(marcoMichele.activeBonds.some((b) => b.id === 'bond-marco-michele'));
  assert.ok(marcoMichele.totals.atkPct >= 0.2);

  const antonioStepan = computeSquadSynergy(['Antonio Marino', 'Stepan Maksyimiv']);
  assert.ok(antonioStepan.activeBonds.some((b) => b.id === 'bond-antonio-stepan'));
  assert.ok(antonioStepan.totals.postureBreakPct >= 0.15);

  const ugoCesarini = computeSquadSynergy(['Ugo Verola', 'Umberto Cesarini']);
  assert.ok(ugoCesarini.activeBonds.some((b) => b.id === 'bond-ugo-cesarini'));
  assert.ok(ugoCesarini.totals.startingRank2Cards >= 1);

  const micheleBruno = computeSquadSynergy(['Michele Castaldo', 'Bruno Silvati']);
  assert.ok(micheleBruno.activeBonds.some((b) => b.id === 'bond-michele-bruno'));
  assert.ok(micheleBruno.totals.defPct >= 0.12);

  // Squadra da 3: Trio del Cazzeggio + Triangolo Perfetto (Marco=caos, Michele=estro, Antonio e Bruno=brezza)
  const triangleTrio = computeSquadSynergy(['Marco Manna', 'Michele Castaldo', 'Antonio e Bruno']);
  assert.ok(triangleTrio.activeBonds.some((b) => b.id === 'bond-trio-cazzeggio'));
  assert.ok(triangleTrio.activeBonds.some((b) => b.id === 'formation-balanced-triangle'));
  assert.ok(triangleTrio.totals.startingUltOrbs >= 1);

  // Formazione Mono-Essenza (3 carte Caos)
  const monoCaos = computeSquadSynergy(['Marco Manna', 'Antonio Marino', 'Stepan Maksyimiv']);
  assert.ok(monoCaos.activeBonds.some((b) => b.id === 'formation-mono-caos'));
  assert.ok(monoCaos.totals.postureBreakPct >= 0.25);
});

test('Layer 3 Attacco Legato (Tag-Assist): +25% danni, +1 Sfera Ultima e Rottura extra solo per compagni legati', () => {
  const linked = getTagAssistBonus('Marco Manna', 'Michele Castaldo');
  assert.equal(linked.isLinked, true);
  assert.equal(linked.callout, 'ATTACCO LEGATO!');
  assert.equal(linked.damageMultiplier, 1.25);
  assert.equal(linked.ultOrbGain, 1);
  assert.ok(linked.extraPostureBreak >= 15);
  assert.ok(linked.bondName !== null);

  // Coppia legata Antonio + Stepan
  const linked2 = getTagAssistBonus('Antonio Marino', 'Stepan Maksyimiv');
  assert.equal(linked2.isLinked, true);
  assert.equal(linked2.bondId, 'bond-antonio-stepan');

  // Coppia non legata (Ugo Verola + Marco Manna)
  const unlinked = getTagAssistBonus('Ugo Verola', 'Marco Manna');
  assert.equal(unlinked.isLinked, false);
  assert.equal(unlinked.callout, 'ATTACCO ASSIST!');
  assert.equal(unlinked.damageMultiplier, 1);
  assert.equal(unlinked.ultOrbGain, 0);
  assert.equal(unlinked.extraPostureBreak, 0);
});

test('Tutti i 25 personaggi hanno un Kit completo a 4 Carte Abilità + 1 Ultima con artPath dedicati, Rango 1-3 e blueprint Google Flow', () => {
  assert.equal(CARDS.length, 25);
  assert.equal(FLOW_MOVE_BLUEPRINT_LIST.length, 25);

  const seenCardIds = new Set<string>();
  const expectedSlots: readonly SkillCardSlot[] = [
    'attack_a',
    'attack_b',
    'tactical_a',
    'tactical_b',
    'ultimate',
  ];

  for (const card of CARDS) {
    assert.ok(Object.hasOwn(CHARACTER_SKILL_KITS, card.name), `Kit mancante per ${card.name}`);
    const kit = getCharacterSkillKit(card.name);
    assert.equal(kit.cards.length, 4);
    assert.equal(kit.allCards.length, 5);
    assert.equal(kit.ultimateCard.slot, 'ultimate');
    assert.equal(kit.ultimateCard.godotMoveSlot, 'ultimate');

    for (const slot of expectedSlots) {
      const skillCard = getSkillCardBySlot(card.name, slot);
      assert.equal(skillCard.slot, slot);
      assert.equal(seenCardIds.has(skillCard.id), false, `ID carta duplicato: ${skillCard.id}`);
      seenCardIds.add(skillCard.id);
      assert.equal(
        skillCard.artPath,
        `/assets/skill-cards/${kit.slug}/${slot}.webp`,
        `artPath errato per ${card.name} (${slot})`,
      );

      // Verifica scaling Rango 1 -> 2 -> 3 e divieto parola 'partita'
      const r1 = skillCard.ranks[1];
      const r2 = skillCard.ranks[2];
      const r3 = skillCard.ranks[3];
      assert.ok(r1.summary.length > 5 && r2.summary.length > 5 && r3.summary.length > 5);
      for (const r of [r1, r2, r3]) {
        assert.equal(/partita/i.test(r.summary), false, `Parola vietata in ${skillCard.id}`);
      }
      if (r1.damageMult > 0) {
        assert.ok(r2.damageMult > r1.damageMult, `Scaling dmg R1->R2 errato per ${skillCard.id}`);
        assert.ok(r3.damageMult > r2.damageMult, `Scaling dmg R2->R3 errato per ${skillCard.id}`);
        assert.ok(r2.postureBreak > r1.postureBreak, `Scaling posture R1->R2 errato per ${skillCard.id}`);
        assert.ok(r3.postureBreak > r2.postureBreak, `Scaling posture R2->R3 errato per ${skillCard.id}`);
      }
    }

    // Verifica blueprint Google Flow completo (5 slot)
    const bp = getFlowMoveBlueprint(card.name);
    assert.ok(bp, `Blueprint Google Flow mancante per ${card.name}`);
    assert.ok(Object.hasOwn(FLOW_MOVE_BLUEPRINT, card.name));
    assert.equal(bp.moveList.length, 5);
    for (const move of bp.moveList) {
      assert.equal(move.chromaKey, '#FF00FF');
      assert.ok(move.clipDurationSec === 2 || move.clipDurationSec === 3);
      assert.ok(move.cardArtPublicPath.startsWith(`public/assets/skill-cards/${kit.slug}/`));
      assert.ok(move.flowDirection.length > 20);
    }
  }

  assert.equal(seenCardIds.size, 125);
});
