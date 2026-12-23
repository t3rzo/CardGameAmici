/**
 * Catalogo strutturato dei nuovi slot di animazione Google Flow / Veo e dei percorsi
 * artwork delle Carte Abilità per tutti i 25 personaggi di CardGameAmici.
 *
 * Standard visivo vincolante (`amici-2d-fighter-pipeline`):
 * - Riferimento stile: Mario Postongino (Neo-Geo / fighting-game 2D cel-shading, contorni neri netti, 2-3 toni).
 * - Cattura nativa: 720p (1280x720, 16:9, camera fissa), durata 2s (colpi rapidi) o 3s (pesanti/stance/support/ultimate).
 * - Chroma key: magenta puro piatto #FF00FF (zero rosa/magenta su personaggi o oggetti; usare cremisi profondo).
 * - Foglio finale Godot: 6x4 (24 frame, cella 320x320, 1920x1280 WebP lossy 0.85), piedi ancorati nel quadrato centrale 1:1.
 */

import { CARDS } from './cards';
import {
  characterSkillKit,
  type GodotMoveSlot,
  type SkillAnimationArchetype,
  type SkillCardSlot,
} from './character-skills';
import { ELEMENT_META, getCardElement, type ElementId } from './elements';
import { GODOT_FIGHTER_PACKS } from '../godot-battle';

export const FLOW_STYLE_LOCK_PROMPT =
  'Clean bold dark ink outlines, vibrant hand-inked 2D modern fighting-game / Neo-Geo comic cel-shaded art style (matching Mario Postongino reference: 2-3 tone hard cel shadows, constant warm flat lighting, crisp silhouette, zero 3D render, zero photorealism, zero pixel art). Full body completely inside the center 1:1 square (x = 21.9%..78.1%) with generous margin on all sides. Locked static camera: no zoom, no pan, no tilt, no camera shake. Ground/base completely planted with zero sliding. Background is flat, solid, pure magenta #FF00FF: no gradient, no floor line, no cast shadow, no vignette, no bloom, no extra props. Use deep crimson instead of pink; zero magenta or pink anywhere on the character or props.';

export interface FlowMoveSlotBlueprint {
  godotMoveSlot: GodotMoveSlot;
  skillSlot: SkillCardSlot;
  skillName: string;
  animationArchetype: SkillAnimationArchetype;
  clipDurationSec: 2 | 3;
  captureSpec: '720p_16x9_locked';
  sheetSpec: '6x4_1920x1280_320px';
  chromaKey: '#FF00FF';
  flowDirection: string;
  cardArtPublicPath: string;
  cardArtWebPath: string;
}

export interface CharacterFlowBlueprint {
  characterName: string;
  slug: string;
  element: ElementId;
  godotPacks: readonly string[];
  facing: 'right';
  styleLockPrompt: string;
  cardArtDirPublic: string;
  moves: Readonly<Record<GodotMoveSlot, FlowMoveSlotBlueprint>>;
  moveList: readonly FlowMoveSlotBlueprint[];
}

interface CharacterDirectionNotes {
  motif: string;
  attack1: string;
  attack2: string;
  stance: string;
  support: string;
  ultimate: string;
}

const CHARACTER_FLOW_NOTES: Readonly<Record<string, CharacterDirectionNotes>> = {
  'Michele Castaldo': {
    motif: 'Martial brawler with golden electric aura and spiky SS3 flair',
    attack1: 'Rapid two-beat jab-kick flurry leaning forward from grounded stance, crisp amber kinetic arcs, snapping cleanly back to idle Frame 0.',
    attack2: 'Two-handed forward ki blast recoil from planted feet, golden-amber energy lance surge forward, clean return to neutral guard.',
    stance: 'Low martial parry coil with arms crossed in front of torso, tight golden lightning crackle orbiting chest, zero foot slide.',
    support: 'Clenched fists pulled to ribs in a grounded power-up roar, spiky hair lifts slightly with brief golden aura ring, settles back to idle.',
    ultimate: 'Aggressive forward coil into explosive three-beat golden lightning uppercut-and-beam climax, high-contrast cel rim highlights, crisp recovery.',
  },
  'Marco Manna': {
    motif: 'Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents',
    attack1: 'Snappy horizontal skillet swing across the torso with grounded pivot step, warm orange-crimson motion arc, immediate recovery to base pose.',
    attack2: 'Two-handed overhead boiling-ladle slam downward with heavy squash-and-stretch recoil, fiery ember burst kept strictly inside center square.',
    stance: 'Holds heavy pan diagonally like a buckler shield, knees bent low and planted, braced forearm guard.',
    support: 'Quick one-handed stir-and-steam flourish creating a warm golden rising swirl around shoulders, returns pan neatly to side.',
    ultimate: 'Deep crouch coil hoisting the giant Murcia pot before a crushing downward smash shockwave, bold comic impact lines, zero camera shake.',
  },
  'Antonio Marino': {
    motif: 'Fierce Casoria street-pack striker with deep crimson slash energy',
    attack1: 'Fast double cross-claw lunge strike from tight boxer posture, sharp deep-crimson slash ribbons, snaps straight back to neutral.',
    attack2: 'Low crouched predator leap-bite lunge staying within center 1:1 safe bounds, fierce forward slash follow-through.',
    stance: 'Predatory crouched counter stance with shoulders hunched and forearms up, taut spring tension ready to retaliate.',
    support: 'Head tilted back in a fierce pack howl with fists clenched low, pulsing deep-crimson aura ring around feet.',
    ultimate: 'Three-beat savage cross-slash combo finishing in a dramatic twin-arm rippose, deep crimson cel highlights (never pink/magenta).',
  },
  'Ugo e Cesarini': {
    motif: 'High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger',
    attack1: 'Synchronized quick finger-snap and dash-palm strike with crisp gold-emerald spark accents, instant snap back to dual idle.',
    attack2: 'Dynamic side-by-side jackpot uppercut punch with emerald energy ring bursting at the fist peak.',
    stance: 'Back-to-back cool defensive posture projecting a sharp emerald-gold geometric dice barrier arc in front.',
    support: 'Playful coin-toss and casino-snap flourish between both fighters, glowing gold prism glint above raised palm.',
    ultimate: 'All-in fever rush: synchronized three-hit emerald-gold barrage ending in a triumphant double-point pose inside center 1:1 box.',
  },
  'Michele e Bruno': {
    motif: 'Disciplined breeze duo pairing nimble guard gestures with calm glacial poise',
    attack1: 'Clean synchronized forearm gust thrust forward with emerald-cyan wind ribbon, zero foot drift.',
    attack2: 'Twin-palm wind wave push from anchored stance, crisp turquoise-emerald breeze crescent.',
    stance: 'Front fighter drops into low shield block while partner reinforces from behind with serene crossed arms.',
    support: 'Calm synchronized breath exhale raising a soft emerald-cyan restorative ring around both silhouettes.',
    ultimate: 'Coordinated freezing-gale slam locking feet firmly on ground with crystalline emerald-blue cel burst.',
  },
  'Stepan e Cesarini': {
    motif: 'Chaotic trickster duo with sharp violet-gold cross-slashes',
    attack1: 'Unpredictable feint step into rapid double cross-cut with golden-violet blade arcs, snaps to neutral.',
    attack2: 'Staggered twin diagonal slash smashing downward to shatter enemy guard, crisp violet-amber sparks.',
    stance: 'Off-beat relaxed parry stance with tilted chin and angled forearms ready for a sharp counter.',
    support: 'Confused shrug turning into a sudden synchronized fist-bump flash of violet-gold sparks.',
    ultimate: 'Whirlwind double-team cross-slash frenzy culminating in a clean grounded finisher pose.',
  },
  'Bruno Silvati': {
    motif: 'Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura',
    attack1: 'Minimalist heavy palm shove forward without losing stoic calm, sharp frost shock ring.',
    attack2: 'Single deliberate foot-stomp raising a jagged glacial ice wall slab straight up in front, zero sliding.',
    stance: 'Completely immovable crossed-arm guardian posture wrapped in a crisp hexagonal ice barrier.',
    support: 'Slow unbothered exhale dispersing dark sparks into a serene cyan-emerald crystal halo.',
    ultimate: 'Absolute calm aura surge: arms open slightly as a towering glacial ring expands and shatters forward.',
  },
  'Umberto Cesarini': {
    motif: 'Tekken God martial master with crisp electric wind god fist crimson-gold lightning',
    attack1: 'Frame-perfect left-right boxing jab-hook string with tight footwork and sharp electric sparks.',
    attack2: 'Iconic crouching dash into explosive Electric Wind God Fist rising uppercut with jagged golden-crimson lightning.',
    stance: 'Crisp martial low-parry sweep stance with lead hand open and weight coiled on back heel.',
    support: 'Sharp martial kata exhale slamming fist into open palm, sparking golden-crimson lightning ring.',
    ultimate: 'Three-beat Tekken God rising-fist, spinning-kick, and thunder-slam combo strictly inside center 1:1 square.',
  },
  'Stepan Maksyimiv': {
    motif: 'Powerhouse warrior with bold deep-crimson and steel-blue strike trails',
    attack1: 'Heavy forward shoulder-punch lunge with crisp steel-crimson impact blur, grounded return.',
    attack2: 'Charging cleave strike with both hands driving downward in a blazing crimson-blue arc.',
    stance: 'Planted iron-guard posture with forearms locked tight and subtle metallic glint.',
    support: 'Chest-thumping war cry raising a sharp fiery-crimson aura column around shoulders.',
    ultimate: 'Three-hit Parthenopean storm rush: rising strike, spinning cleave, and ground-shattering slam.',
  },
  'Ugo Verola': {
    motif: 'Relentless Anime Eternal grinder with sleek emerald-teal speed slashes',
    attack1: 'Ultra-fast triple-tap speed jab flurry with teal afterimage streaks, crisp return to idle.',
    attack2: 'Siphoning forward thrust drawing teal energy ribbons back toward chest.',
    stance: 'Focused meditative guard with teal aura ring circulating steadily around planted feet.',
    support: 'Quick triumphant rank-up gesture raising a glowing emerald-teal emblem spark above palm.',
    ultimate: 'Blinding three-beat speed-blade combo ending in a sharp Rank #1 finger-raise pose.',
  },
  'Il Trio Tarallo': {
    motif: 'Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura',
    attack1: 'Three-beat staggered relay strike in tight formation with prismatic gold-crimson slash arcs.',
    attack2: 'Triangular astral beam burst launched simultaneously from all three planted stances.',
    stance: 'Tight triangle formation projecting an obsidian-gold geometric ward around the trio.',
    support: 'Synchronized triad pose igniting an eclipse-gold cosmic halo above the group.',
    ultimate: 'Astral Alignment overdrive: converging golden-obsidian star flare into three crisp shockwave impacts.',
  },
  'Michele e Cesarini': {
    motif: 'Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines',
    attack1: 'Glitch-step double digital slice with crisp cyan-gold angular data shards.',
    attack2: 'Dual hand-hack gesture firing a jagged cyan-gold hex breach spike forward.',
    stance: 'Geometric wireframe cyber-firewall shield projected cleanly in front of crossed forearms.',
    support: 'Rapid terminal-swipe hand motion upgrading a floating golden-cyan holo-rune.',
    ultimate: 'SYSTEM OVERRIDE: rapid three-beat glitch-blink strike barrage with obsidian-gold impact rings.',
  },
  'Antonio e Bruno (VARIANT)': {
    motif: 'Special Variant wind-and-fang duo with luminous emerald-cyan cel accents',
    attack1: 'Rapid twin crescent wind slashes with glowing emerald-cyan trails, planted recovery.',
    attack2: 'Variant gust wave combining a sharp forward claw arc with a rising wind barrier.',
    stance: 'Swirling twin wind-vortex stance circling closely around both grounded silhouettes.',
    support: 'Synchronized breeze swirl lifting emerald-cyan wind ribbons cleanly around shoulders.',
    ultimate: 'Variant Hurricane double-slam with intense turquoise-emerald spiral burst inside safe box.',
  },
  'Antonio e Cesarini': {
    motif: 'Stern disciplined duo with sharp emerald-gold authoritative strikes',
    attack1: 'Crisp single authoritative chop strike with clean emerald-gold motion smear.',
    attack2: 'Heavy coordinated overhead decree smash cracking an imaginary shield emblem forward.',
    stance: 'Rigid formation guard with lead arm raised in an emerald-gold ward.',
    support: 'Commanding forward point unleashing a crisp gold-emerald tactical aura pulse.',
    ultimate: 'Final Decree: focused twin-strike impact with dramatic golden-emerald justice flash.',
  },
  'Antonio e Bruno': {
    motif: 'Classic breeze duo blending swift strikes and cool defensive poise',
    attack1: 'Quick twin breeze jabs with soft cyan-emerald arc streaks.',
    attack2: 'Coordinated double gust push creating a crisp protective frost-wind ring.',
    stance: 'Low defensive wall posture surrounded by cool emerald-blue breeze lines.',
    support: 'Calm synchronized inhale-exhale radiating a clean green-cyan healing pulse.',
    ultimate: 'Freezing Tempest: grounded twin-palm ice-wind surge erupting forward in crisp cel shards.',
  },
  'Antonio e Stepan': {
    motif: 'Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat',
    attack1: 'Twin synchronized cross-punches driving forward from anchored warrior stances.',
    attack2: 'Fierce double-team charging slash with bold deep-crimson impact arcs.',
    stance: 'Shoulder-to-shoulder iron counter stance bracing firmly on planted feet.',
    support: 'Brotherly fist-clash igniting a blazing crimson-gold battle aura.',
    ultimate: 'Unbreakable Pact: three-beat relay assault culminating in a double-fisted ground breaker.',
  },
  'Marco e Antonio': {
    motif: 'Rocky & Apollo boxing duo with fiery orange-crimson glove trails',
    attack1: 'Snappy boxing one-two jab-cross combo with tight shoulder roll and orange-red streaks.',
    attack2: 'Synchronized twin power hooks swinging across center frame with heavy cel spark.',
    stance: 'High peek-a-boo boxing guard bobbing lightly in place, primed for counter punch.',
    support: 'Glove-tap rally spark with warm fiery aura rising around both boxers.',
    ultimate: '12th Round KO: explosive three-beat uppercut, body-hook, and cross finisher.',
  },
  'Marco e Cesarini': {
    motif: 'Razor-sharp thriller duo with cold deep-crimson precision slashes',
    attack1: 'Lightning-fast horizontal precision slash with crisp dark-crimson arc.',
    attack2: 'Cold lunging finisher slash leaving a stark crimson X-glint across center.',
    stance: 'Still coiled counter stance with keen glare and weapon/hand tucked low.',
    support: 'Sinister target-mark gesture snapping a sharp crimson hex rune forward.',
    ultimate: 'Silent Execution: sudden flash-step single lethal bisecting cut with bold ink contrast.',
  },
  'Marco e Stepan': {
    motif: 'Explosive fusion duo crackling with fiery deep-crimson and gold sparks',
    attack1: 'Dual palm fusion blast launching fiery orange-crimson energy pulses forward.',
    attack2: 'Synchronized blazing slam strike trailing bright gold-crimson flame arcs.',
    stance: 'Mirrored fusion coil stance surrounded by orbiting fire-gold energy rings.',
    support: 'Brief iconic fusion-pose flourish igniting a radiant golden-orange power wave.',
    ultimate: 'Big Bang Fusion: two-handed combined crimson-gold supernova sphere thrust forward.',
  },
  'Marco e Bruno': {
    motif: 'Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost',
    attack1: 'Pressurized steam-jet thrust mixing crisp white-cyan mist and warm amber sparks.',
    attack2: 'Thermal clash slam alternating a frosty shield brace and fiery follow-through.',
    stance: 'Dual-tone thermal shell guard with emerald-blue ice and warm amber rim lighting.',
    support: 'Balanced steam-release meditation clearing status with serene swirling rings.',
    ultimate: 'Boiling Vapor Wave: pressurized twin surge of frost shards and fiery steam bursts.',
  },
  'Michele e Antonio': {
    motif: 'High-voltage hype duo bursting with gold-violet speed energy',
    attack1: 'Energetic double-dash strike flurry with zippy golden sparks.',
    attack2: 'High-momentum dual uppercut charge sending violet-gold arcs skyward.',
    stance: 'Confident smirk counter stance with cracking gold-violet static around fists.',
    support: 'Hype chest-bump / fist-pump igniting an electric gold aura pulse.',
    ultimate: 'Absolute Overdrive: blistering three-hit combo with blazing gold-violet speedlines.',
  },
  'Michele e Marco': {
    motif: 'Relentless farming duo with amber-violet loot glow and energetic swings',
    attack1: 'Brisk synchronized pickaxe-style swing and palm strike with amber sparks.',
    attack2: 'Heavy siphoning harvest smash pulling bright golden-emerald motes inward.',
    stance: 'Back-to-back shelter guard surrounded by a warm gold-violet protective arc.',
    support: 'Celebratory rare-drop flourish tossing a glowing golden prism star overhead.',
    ultimate: 'Overcharged Harvest: dramatic twin cleave finisher bursting with golden loot sparks.',
  },
  'Michele e Stepan': {
    motif: 'Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves',
    attack1: 'Reality-warp palm wave rippling with sharp violet-gold geometric distortion arcs.',
    attack2: 'Astral Pasta e Piselli surge crashing forward as golden-violet mystic shock rings.',
    stance: 'Architectural Cantini barrier: translucent gold-violet pillars framing both grounded stances.',
    support: 'Mystic double hand-seal bending a glowing golden-violet halo around the duo.',
    ultimate: 'Collapse of the Soul Walls: monumental downward shatter strike cracking reality shards.',
  },
  'Michele e Ugo': {
    motif: 'Competitive Brawlhalla rivals chaining rapid violet-gold signature strings',
    attack1: 'Blistering three-hit light-string combo with crisp violet-gold slash trails.',
    attack2: 'Charged heavy signature spam surge bursting forward in three electric beats.',
    stance: 'Crisp spot-dodge phase crouch with sharp violet silhouette rim ready to punish.',
    support: 'Competitive controller-grip rally igniting a bright gold-violet aura spark.',
    ultimate: 'Zero-to-Death Combo: relentless four-beat aerial-style juggle strike kept cleanly inside 1:1 box.',
  },
  'Bruno e Stepan': {
    motif: 'Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura',
    attack1: 'Crushing heavy iron-press punch forward with dense golden-obsidian shock ring.',
    attack2: 'Titan overhead barbell-slam strike shaking dust around planted boots.',
    stance: 'Unshakeable powerlifter brace locked solidly on the ground with obsidian-gold shield glow.',
    support: 'Max-rep chalk-clap power surge erupting in a sharp golden-obsidian aura ring.',
    ultimate: 'Beyond Every Limit: earth-splitting twin titan slam with blinding obsidian-gold starburst.',
  },
  'Stepan e Cesarini (default)': {
    motif: 'Classic Amici duo',
    attack1: 'Quick two-beat strike.',
    attack2: 'Heavy follow-through strike.',
    stance: 'Grounded defensive counter stance.',
    support: 'Focused aura surge.',
    ultimate: 'Full-power finisher combo.',
  },
};

const SLOT_ORDER: readonly SkillCardSlot[] = [
  'attack_a',
  'attack_b',
  'tactical_a',
  'tactical_b',
  'ultimate',
];

function buildCharacterBlueprint(characterName: string): CharacterFlowBlueprint {
  const kit = characterSkillKit(characterName);
  const element = getCardElement(characterName);
  const meta = ELEMENT_META[element];
  const notes = CHARACTER_FLOW_NOTES[characterName] ?? {
    motif: `${characterName} (${meta.label} ${meta.subtitle})`,
    attack1: `Fast grounded starter strike with ${meta.label} (${meta.color}) cel trails, snapping back to idle Frame 0.`,
    attack2: `Heavy signature impact with ${meta.label} (${meta.color}) cel burst inside center 1:1 square.`,
    stance: `Grounded defensive/counter posture with crisp ${meta.label} geometric barrier ring.`,
    support: `Grounded tactical aura surge with rising ${meta.label} harmonic runes.`,
    ultimate: `Dramatic overdrive finisher combo with ${meta.label} cel highlights and zero camera shake.`,
  };

  const godotPacks = Object.hasOwn(GODOT_FIGHTER_PACKS, characterName)
    ? GODOT_FIGHTER_PACKS[characterName]
    : [kit.slug.replace(/-/g, '_')];

  const directionByGodotSlot: Record<GodotMoveSlot, string> = {
    attack_1: `${notes.motif}. ${notes.attack1}`,
    attack_2: `${notes.motif}. ${notes.attack2}`,
    stance: `${notes.motif}. ${notes.stance}`,
    support: `${notes.motif}. ${notes.support}`,
    ultimate: `${notes.motif}. ${notes.ultimate}`,
  };

  const movesRecord = {} as Record<GodotMoveSlot, FlowMoveSlotBlueprint>;
  const moveList: FlowMoveSlotBlueprint[] = [];

  for (const skillSlot of SLOT_ORDER) {
    const card =
      skillSlot === 'ultimate'
        ? kit.ultimateCard
        : kit.cards.find((c) => c.slot === skillSlot)!;
    const godotMoveSlot = card.godotMoveSlot;
    const clipDurationSec: 2 | 3 = godotMoveSlot === 'attack_1' ? 2 : 3;
    const entry: FlowMoveSlotBlueprint = {
      godotMoveSlot,
      skillSlot,
      skillName: card.name,
      animationArchetype: card.animationArchetype,
      clipDurationSec,
      captureSpec: '720p_16x9_locked',
      sheetSpec: '6x4_1920x1280_320px',
      chromaKey: '#FF00FF',
      flowDirection: directionByGodotSlot[godotMoveSlot],
      cardArtPublicPath: `public${card.artPath}`,
      cardArtWebPath: card.artPath,
    };
    movesRecord[godotMoveSlot] = entry;
    moveList.push(entry);
  }

  return {
    characterName,
    slug: kit.slug,
    element,
    godotPacks,
    facing: 'right',
    styleLockPrompt: FLOW_STYLE_LOCK_PROMPT,
    cardArtDirPublic: `public/assets/skill-cards/${kit.slug}/`,
    moves: movesRecord,
    moveList,
  };
}

const BLUEPRINT_MAP: Record<string, CharacterFlowBlueprint> = {};
for (const card of CARDS) {
  BLUEPRINT_MAP[card.name] = buildCharacterBlueprint(card.name);
}

/** Catalogo completo Google Flow + percorsi artwork Carte Abilità per tutti i 25 personaggi. */
export const FLOW_MOVE_BLUEPRINT: Readonly<Record<string, CharacterFlowBlueprint>> = BLUEPRINT_MAP;

export const FLOW_MOVE_BLUEPRINT_LIST: readonly CharacterFlowBlueprint[] = CARDS.map(
  (c) => BLUEPRINT_MAP[c.name],
);

export function getFlowMoveBlueprint(characterName: string): CharacterFlowBlueprint | undefined {
  return Object.hasOwn(FLOW_MOVE_BLUEPRINT, characterName)
    ? FLOW_MOVE_BLUEPRINT[characterName]
    : undefined;
}
