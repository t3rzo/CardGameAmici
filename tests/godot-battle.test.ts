import assert from 'node:assert/strict';
import { test } from 'node:test';
import { supportsGodotBattle, hasGodotCharacterSprites, hasGodotEnemySprites, GODOT_CHARACTER_FIGHTERS, GODOT_FIGHTER_PACKS, godotPacksForFighter, selectGodotSnapshot, godotAttackContact, godotResultDelay, isGodotReply, PauseReasons, GodotViewLifecycle, recordGodotOutcome, type LiveBattleInput } from '../lib/godot-battle';

const input: LiveBattleInput = {
  player:{name:'Ugo e Cesarini',hp:410,maxHp:450,attack:91,defense:80,speed:81},
  enemy:{name:'Matteo Iazzetta',hp:260,maxHp:260,attack:61,defense:30,speed:44},
  phase:'normal',turn:6,luck:75,skill:{name:'Scudo',cooldown:2},paused:false,outcome:'',
  cues:[{id:1,kind:'coin',at:100,duration:450,heads:true},{id:2,kind:'slot',at:0,duration:3000,reels:[5,5,5]}],
};

test('duo passive responses receive only the authoritative result after the final reel stops',()=>{
  const source:LiveBattleInput={...input,cues:[{id:70,kind:'slot',at:0,duration:3000,reels:[5,5,5],result:'jackpot'}]};
  const before=structuredClone(source);
  assert.equal(selectGodotSnapshot(source,2699).cues[0].result,undefined);
  assert.equal(selectGodotSnapshot(source,2700).cues[0].result,'jackpot');
  const other={...source,player:{...source.player,name:'Michele Castaldo'}};
  assert.equal(selectGodotSnapshot(other,2700).cues[0].result,undefined);
  assert.deepEqual(source,before);
});
test('defender reacts at contact, including ranged releases and the finishing blow',()=>{
  for(const [name,form,passive,contact] of [
    ['Ugo e Cesarini','base',undefined,880],
    ['Michele Castaldo','ssj3',undefined,1290],
    ['Michele Castaldo','base','michele-il-terzo',800],
    ['Antonio Marino','base','rinforzi-canini',880],
  ] as const){
    const source:LiveBattleInput={...input,player:{...input.player,name},playerForm:form,outcome:'victory',cues:[
      {id:20,kind:'attack',side:'player',at:0,duration:350,...(passive?{passive}:{})},
      {id:21,kind:'impact',side:'enemy',at:0,duration:350},
    ]};
    const before=structuredClone(source);
    assert.equal(selectGodotSnapshot(source,0).cues.find(c=>c.id===21)?.at,contact);
    assert.equal(selectGodotSnapshot(source,contact-1).outcome,'');
    assert.equal(selectGodotSnapshot(source,contact+120).outcome,'victory');
    const settled=selectGodotSnapshot(source,400);
    assert.equal(400+godotResultDelay(settled,1500),contact+120+1500,'result must allow the full defeat after visible contact');
    assert.ok(selectGodotSnapshot(source,contact+599).cues.some(c=>c.id===21),'reaction must survive the original cue expiry');
    assert.deepEqual(source,before);
  }
  const enemyAttack:LiveBattleInput={...input,cues:[
    {id:30,kind:'attack',side:'enemy',at:100,duration:350},
    {id:31,kind:'impact',side:'player',at:100,duration:350},
    {id:32,kind:'impact',side:'enemy',at:1800,duration:350},
  ]};
  assert.equal(selectGodotSnapshot(enemyAttack,100).cues.find(c=>c.id===31)?.at,980);
  assert.equal(selectGodotSnapshot(enemyAttack,1800).cues.find(c=>c.id===32)?.at,1800,'unpaired damage must remain immediate');
});
test('scene metadata retains the real zone/boss and legacy snapshots default to forest normal',()=>{
  const scene={zoneId:'città',isBoss:false};
  const shown=selectGodotSnapshot({...input,scene},300);
  assert.deepEqual(shown.scene,scene);
  assert.notEqual(shown.scene,scene);
  assert.deepEqual(selectGodotSnapshot({...input,scene:{zoneId:'foresta',isBoss:true}},300).scene,{zoneId:'foresta',isBoss:true});
  assert.deepEqual(selectGodotSnapshot(input,300).scene,{zoneId:'foresta',isBoss:false});
});
test('only completed cast pairs in forest/city support2D',()=>{
  assert.equal(supportsGodotBattle('Ugo e Cesarini','Matteo Iazzetta','foresta'),true);
  assert.equal(supportsGodotBattle('Ugo e Cesarini','Matteo Iazzetta','città'),true);
  assert.equal(supportsGodotBattle('Michele Castaldo','Matteo Iazzetta','foresta'),true);
  assert.equal(supportsGodotBattle('Michele Castaldo','Matteo Iazzetta','città'),true);
  for(const card of ['Ugo e Cesarini','Michele Castaldo','Antonio Marino','Michele e Bruno'])for(const zone of ['foresta','città'])assert.equal(supportsGodotBattle(card,'Mario Postongino',zone),true);
  for(const zone of ['foresta','città'])assert.equal(supportsGodotBattle('Michele e Bruno','Matteo Iazzetta',zone),true);
  for(const zone of ['foresta','città'])assert.equal(supportsGodotBattle('Antonio Marino','Matteo Iazzetta',zone),true);
  for(const args of [['Marco e Antonio','Mario Postongino','foresta'],['Antonio Marino','Unknown','foresta'],['Antonio Marino','Matteo Iazzetta','prova'],['Ugo e Cesarini','Unknown','foresta'],['Ugo e Cesarini','Matteo Iazzetta','prova']])assert.equal(supportsGodotBattle(...args as [string,string,string]),false);
});
test('only Antonio receives the host canine state and player entry cue',()=>{
  const source:LiveBattleInput={...input,player:{...input.player,name:'Antonio Marino',hp:100},canineActive:false,cues:[
    {id:40,kind:'canine-entry',side:'player',at:1000,duration:3000},
    {id:41,kind:'canine-entry',side:'enemy',at:1000,duration:3000},
  ]};
  assert.equal(selectGodotSnapshot(source,999).cues.length,0);
  const entry=selectGodotSnapshot(source,1000);
  assert.equal(entry.canineActive,false);
  assert.deepEqual(entry.cues,[{id:40,kind:'canine-entry',side:'player',at:1000,duration:3000}]);
  assert.equal(selectGodotSnapshot({...source,canineActive:true},4000).canineActive,true);
  const other=selectGodotSnapshot({...source,player:input.player,canineActive:true},1000);
  assert.equal('canineActive' in other,false);
  assert.equal(other.cues.length,0);
});
test('the final marked Antonio strike survives host deactivation',()=>{
  const source:LiveBattleInput={...input,player:{...input.player,name:'Antonio Marino'},canineActive:false,cues:[
    {id:50,kind:'attack',side:'player',at:0,duration:350,passive:'rinforzi-canini'},
    {id:51,kind:'attack',side:'enemy',at:0,duration:350,passive:'rinforzi-canini'},
    {id:52,kind:'attack',side:'player',at:0,duration:350},
  ]};
  const attackMarkers=selectGodotSnapshot(source,0).cues.map(c=>c.passive);
  assert.deepEqual(attackMarkers,['rinforzi-canini',undefined,undefined]);
  assert.ok(selectGodotSnapshot({...source,player:input.player},0).cues.every(c=>c.passive===undefined));
});
test('sprite body gestures stay readable without changing source events or cinematic timings',()=>{
  const cues:LiveBattleInput['cues']=[
    {id:10,kind:'attack',side:'enemy',at:0,duration:350},
    {id:11,kind:'impact',side:'enemy',at:0,duration:350},
    {id:12,kind:'skill',side:'enemy',at:0,duration:350},
    {id:13,kind:'attack',side:'player',at:0,duration:350},
    {id:14,kind:'domain',at:0,duration:2500},
  ];
  const source={...input,enemy:{...input.enemy,name:'Mario Postongino'},cues};
  const before=structuredClone(source);
  assert.deepEqual(selectGodotSnapshot(source,450).cues.map(c=>c.duration),[1600,600,1600,1600,2500]);
  assert.deepEqual(source,before);
  assert.equal(selectGodotSnapshot({...input,cues},450).cues[0].duration,1600);
  assert.equal(selectGodotSnapshot(source,1500).cues.find(c=>c.id===10)?.duration,1600);
  assert.equal(selectGodotSnapshot(source,1601).cues.some(c=>c.id===10),false);
});
test('Michele visual form and transformation cue follow authoritative state without leaking passive internals',()=>{
  const before=structuredClone(input);
  for(const form of ['base','charging','ssj3'] as const){
    const s=selectGodotSnapshot({...input,player:{...input.player,name:'Michele Castaldo'},playerForm:form,
      cues:[{id:3,kind:'transformation',side:'player',at:0,duration:5000}]},2500);
    assert.equal(s.playerForm,form);
    assert.equal(s.cues[0].kind,'transformation');assert.equal(s.cues[0].duration,5000);
    assert.equal('founderUsed' in s,false);
  }
  assert.equal(selectGodotSnapshot(input,0).playerForm,'base');
  assert.deepEqual(input,before);
});
test('visible adapter retains real equipment/zone stats and masks future coin/slot payloads',()=>{
  const before=structuredClone(input);
  const s=selectGodotSnapshot(input,299);
  assert.equal(s.player.maxHp,450);assert.equal(s.player.attack,91);assert.equal(s.enemy.maxHp,260);
  assert.equal(s.cues[0].heads,undefined);assert.deepEqual(s.cues.find(c=>c.kind==='slot')!.reels,[-1,-1,-1]);
  assert.equal(selectGodotSnapshot(input,400).cues[0].heads,true);
  assert.deepEqual(selectGodotSnapshot(input,1500).cues.find(c=>c.kind==='slot')!.reels,[5,-1,-1]);
  assert.deepEqual(selectGodotSnapshot(input,2100).cues.find(c=>c.kind==='slot')!.reels,[5,5,-1]);
  assert.deepEqual(selectGodotSnapshot(input,2700).cues.find(c=>c.kind==='slot')!.reels,[5,5,5]);
  assert.deepEqual(input,before);
  assert.equal('currency' in s,false);assert.equal('save' in s,false);
});
test('frame replies cannot submit commands/results and must match window/origin/session',()=>{
  const frame={};const expected={source:frame,origin:'https://game.example',session:'encounter-1'};
  const e={source:frame,origin:expected.origin,data:{protocol:1,session:expected.session,type:'ready'}};
  assert.equal(isGodotReply(e,expected),true);
  for(const patch of [{source:{}},{origin:'https://other.example'},{data:{...e.data,session:'old'}},{data:{...e.data,protocol:2}},{data:{...e.data,type:'victory'}},{data:{...e.data,type:'command'}},{data:null}])assert.equal(isGodotReply({...e,...patch},expected),false);
});
test('loading and document visibility keep independent idempotent pause reasons',()=>{
  const p=new PauseReasons();p.set('hidden',true);p.set('godot-loading',true);
  p.set('godot-loading',false);assert.equal(p.paused,true);
  p.set('hidden',false);assert.equal(p.paused,false);
  p.set('godot-loading',false);assert.equal(p.paused,false);
});
test('duplicate readiness, timeout and stale attempts cannot revive a disposed renderer',()=>{
  const view=new GodotViewLifecycle();
  const first=view.begin();assert.equal(view.mode,'loading');
  assert.equal(view.reply('ready',first),true);assert.equal(view.mode,'ready');
  assert.equal(view.reply('ready',first),false);
  view.stop();assert.equal(view.reply('error',first),false);
  const second=view.begin();assert.notEqual(first,second);
  assert.equal(view.reply('ready',first),false);
  assert.equal(view.reply('error',second),true);assert.equal(view.mode,'error');
  assert.equal(view.reply('ready',second),false);
  view.stop();assert.equal(view.mode,'off');
});
test('default sprite view starts loading immediately and can recover once from failure',()=>{
  const view=new GodotViewLifecycle(true);
  assert.equal(view.mode,'loading');
  const first=view.attempt;
  assert.ok(first>0);
  assert.equal(view.reply('error',first),true);
  assert.equal(view.reply('ready',first),false);
  const retry=view.begin();
  assert.ok(retry>first);
  assert.equal(view.reply('ready',first),false);
  assert.equal(view.reply('ready',retry),true);
  view.stop();
  assert.equal(view.reply('ready',retry),false);
});
test('the first authoritative settlement wins, including a simultaneous reflected KO',()=>{
  const outcome=recordGodotOutcome('',false);
  const shown=selectGodotSnapshot({...input,player:{...input.player,hp:0},enemy:{...input.enemy,hp:0},outcome,cues:[]},300);
  assert.equal(shown.outcome,'defeat');
  assert.equal(recordGodotOutcome(outcome,true),'defeat');
  assert.equal(recordGodotOutcome('','fled'),'fled');
  assert.equal(recordGodotOutcome('victory',false),'victory');
});
test('Ghost PvP character-vs-character sprite resolution covers both/one/neither defined and mirror matches',()=>{
  for (const name of GODOT_CHARACTER_FIGHTERS) {
    assert.equal(hasGodotCharacterSprites(name), true, `${name} should have sprites`);
    assert.equal(hasGodotEnemySprites(name), false, `${name} is a playable character, not a PvE enemy`);
  }
  assert.equal(hasGodotCharacterSprites('Stepan Maksyimiv'), false);
  assert.equal(hasGodotCharacterSprites('Marco Manna'), true);
  assert.equal(hasGodotEnemySprites('Matteo Iazzetta'), true);
  assert.equal(hasGodotEnemySprites('Mario Postongino'), true);

  // Both characters have sprites defined (including mirror matches) on Arena Fantasma ('prova') and standard zones
  for (const player of GODOT_CHARACTER_FIGHTERS) {
    for (const opponent of GODOT_CHARACTER_FIGHTERS) {
      assert.equal(supportsGodotBattle(player, opponent, 'prova'), true, `${player} vs ${opponent} on prova`);
      assert.equal(supportsGodotBattle(player, opponent, 'foresta'), true, `${player} vs ${opponent} on foresta`);
    }
  }

  // Only player has sprites -> graceful fallback to portraits
  assert.equal(supportsGodotBattle('Michele Castaldo', 'Stepan Maksyimiv', 'prova'), false);
  assert.equal(supportsGodotBattle('Ugo e Cesarini', 'Marco e Antonio', 'prova'), false);
  assert.equal(supportsGodotBattle('Antonio Marino', 'Michele e Marco', 'prova'), false);
  assert.equal(supportsGodotBattle('Marco Manna', 'Stepan Maksyimiv', 'prova'), false);

  // Only opponent has sprites -> graceful fallback to portraits
  assert.equal(supportsGodotBattle('Stepan Maksyimiv', 'Marco Manna', 'prova'), false);
  assert.equal(supportsGodotBattle('Stepan Maksyimiv', 'Ugo e Cesarini', 'prova'), false);
  assert.equal(supportsGodotBattle('Michele e Marco', 'Michele e Bruno', 'prova'), false);

  // Neither character has sprites -> graceful fallback to portraits
  assert.equal(supportsGodotBattle('Il Trio Tarallo', 'Stepan Maksyimiv', 'prova'), false);
  assert.equal(supportsGodotBattle('Michele e Cesarini', 'Marco e Antonio', 'prova'), false);

  // Unknown zone rejected even when both characters have sprites
  assert.equal(supportsGodotBattle('Michele Castaldo', 'Antonio Marino', 'unknown-zone'), false);
});
test('Modular Solo-Body Composer unlocks solo and Comune/Non-Comune/Raro duo cards with explicit pack recipes',()=>{
  const newlyUnlocked = [
    'Bruno Silvati',
    'Ugo Verola',
    'Umberto Cesarini',
    'Marco e Bruno',
    'Michele e Antonio',
    'Antonio e Bruno',
    'Michele e Ugo',
  ] as const;
  assert.equal(GODOT_CHARACTER_FIGHTERS.length, 12);
  for (const name of newlyUnlocked) {
    assert.equal(hasGodotCharacterSprites(name), true, `${name} should be unlocked via Solo-Body Composer`);
    assert.equal(supportsGodotBattle(name, 'Matteo Iazzetta', 'foresta'), true, `${name} vs Matteo in foresta`);
    assert.equal(supportsGodotBattle(name, 'Mario Postongino', 'città'), true, `${name} vs Mario in città`);
    assert.equal(supportsGodotBattle(name, 'Avversario di prova', 'prova'), true, `${name} vs dummy in prova`);
    assert.equal(supportsGodotBattle(name, 'Michele Castaldo', 'prova'), true, `${name} vs Michele in PvP`);
  }
  assert.deepEqual(godotPacksForFighter('Ugo e Cesarini'), ['ugo']);
  assert.deepEqual(godotPacksForFighter('Michele e Bruno'), ['michele_bruno']);
  assert.deepEqual(godotPacksForFighter('Bruno Silvati'), ['bruno_solo']);
  assert.deepEqual(godotPacksForFighter('Ugo Verola'), ['ugo_solo']);
  assert.deepEqual(godotPacksForFighter('Umberto Cesarini'), ['cesarini_solo']);
  assert.deepEqual(godotPacksForFighter('Marco e Bruno'), ['marco', 'bruno_solo']);
  assert.deepEqual(godotPacksForFighter('Michele e Antonio'), ['michele', 'antonio']);
  assert.deepEqual(godotPacksForFighter('Antonio e Bruno'), ['antonio', 'bruno_solo']);
  assert.deepEqual(godotPacksForFighter('Michele e Ugo'), ['michele', 'ugo_solo']);
  assert.deepEqual(godotPacksForFighter('Mario Postongino'), ['mario']);
  assert.deepEqual(godotPacksForFighter('Matteo Iazzetta'), ['matteo']);
  assert.deepEqual(godotPacksForFighter('Avversario di prova'), ['dummy']);
  assert.deepEqual(godotPacksForFighter('Stepan Maksyimiv'), []);
  assert.equal(Object.keys(GODOT_FIGHTER_PACKS).length, 15);
});
test('tactical guard, counter and telegraph flags and cues pass cleanly through selectGodotSnapshot',()=>{
  const legacy = selectGodotSnapshot(input, 200);
  assert.equal('playerGuarding' in legacy, false);
  assert.equal('enemyGuarding' in legacy, false);
  assert.equal('enemyTelegraph' in legacy, false);

  const tacticalInput: LiveBattleInput = {
    ...input,
    player: { ...input.player, name: 'Marco e Bruno' },
    enemy: { ...input.enemy, name: 'Matteo Iazzetta' },
    playerGuarding: true,
    enemyGuarding: false,
    enemyTelegraph: true,
    cues: [
      { id: 101, kind: 'guard', side: 'player', at: 100, duration: 500 },
      { id: 102, kind: 'counter', side: 'player', at: 200, duration: 450 },
      { id: 103, kind: 'telegraph', side: 'enemy', at: 150, duration: 900 },
    ],
  };
  const before = structuredClone(tacticalInput);
  const snap = selectGodotSnapshot(tacticalInput, 250);
  assert.equal(snap.playerGuarding, true);
  assert.equal(snap.enemyGuarding, false);
  assert.equal(snap.enemyTelegraph, true);
  assert.deepEqual(
    snap.cues.map((c) => ({ id: c.id, kind: c.kind, side: c.side, at: c.at, duration: c.duration })),
    [
      { id: 101, kind: 'guard', side: 'player', at: 100, duration: 500 },
      { id: 102, kind: 'counter', side: 'player', at: 200, duration: 450 },
      { id: 103, kind: 'telegraph', side: 'enemy', at: 150, duration: 900 },
    ],
  );
  assert.deepEqual(tacticalInput, before);
});

test('enemyDormant is scoped to training dummy and ranged shot contact uses 0.62 ratio', () => {
  const nonDummy = selectGodotSnapshot({
    ...input,
    enemy: { ...input.enemy, name: 'Matteo Iazzetta' },
    enemyDormant: true,
  }, 200);
  assert.equal('enemyDormant' in nonDummy, false);

  const dummySnap = selectGodotSnapshot({
    ...input,
    scene: { zoneId: 'prova', isBoss: false },
    enemy: { ...input.enemy, name: 'Avversario di prova' },
    enemyDormant: true,
  }, 200);
  assert.equal(dummySnap.enemyDormant, true);

  const contact = godotAttackContact(
    { at: 1000, duration: 1600, side: 'enemy' },
    'Marco Manna',
    'base',
    'Avversario di prova',
    'base',
  );
  assert.equal(contact, 1000 + Math.round(1600 * 0.62));
});
test('Marco Manna Ira del Murcia cue and rage form are forwarded only for Marco Manna',()=>{
  const marcoSource:LiveBattleInput={
    ...input,
    scene:{zoneId:'foresta',isBoss:false},
    player:{...input.player,name:'Marco Manna'},
    enemy:{...input.enemy,name:'Mario Postongino'},
    playerForm:'charging',
    cues:[{id:95,kind:'marco-ira',side:'player',at:100,duration:2950}],
  };
  const chargingSnap=selectGodotSnapshot(marcoSource,500);
  assert.equal(chargingSnap.playerForm,'charging');
  assert.equal(chargingSnap.cues.length,1);
  assert.equal(chargingSnap.cues[0].kind,'marco-ira');
  const rageSnap=selectGodotSnapshot({...marcoSource,playerForm:'rage',cues:[]},4000);
  assert.equal(rageSnap.playerForm,'rage');
  const enemyMarcoSnap=selectGodotSnapshot({
    ...input,
    scene:{zoneId:'prova',isBoss:false},
    player:{...input.player,name:'Antonio Marino'},
    enemy:{...input.enemy,name:'Marco Manna'},
    enemyForm:'rage',
    cues:[{id:96,kind:'marco-ira',side:'enemy',at:100,duration:2950}],
  },500);
  assert.equal(enemyMarcoSnap.enemyForm,'rage');
  assert.equal(enemyMarcoSnap.cues.length,1);
  // Non-Marco fighters drop marco-ira cues
  const filtered=selectGodotSnapshot({
    ...input,
    player:{...input.player,name:'Antonio Marino'},
    enemy:{...input.enemy,name:'Mario Postongino'},
    cues:[{id:97,kind:'marco-ira',side:'player',at:100,duration:2950}],
  },500);
  assert.equal(filtered.cues.length,0);
});
test('enemy Michele Risveglio form is forwarded only for enemy Michele Castaldo and aligns ranged contact timing',()=>{
  const source:LiveBattleInput={
    ...input,
    scene:{zoneId:'prova',isBoss:false},
    player:{...input.player,name:'Antonio Marino'},
    enemy:{...input.enemy,name:'Michele Castaldo'},
    enemyForm:'ssj3',
    cues:[
      {id:90,kind:'attack',side:'enemy',at:100,duration:350},
      {id:91,kind:'impact',side:'player',at:100,duration:350},
    ],
  };
  const snap=selectGodotSnapshot(source,100);
  assert.equal(snap.enemyForm,'ssj3');
  assert.equal(snap.cues.find(c=>c.id===91)?.at,100+Math.round(1600*0.80625));
  const nonMichele=selectGodotSnapshot({...source,enemy:{...source.enemy,name:'Antonio Marino'}},100);
  assert.equal('enemyForm' in nonMichele,false);
  const baseMichele=selectGodotSnapshot({...source,enemyForm:'base'},100);
  assert.equal('enemyForm' in baseMichele,false);
});
test('special move introMs waits before strike and aligns deferred impact to post-highlight contact',()=>{
  const source:LiveBattleInput={
    ...input,
    player:{...input.player,name:'Michele Castaldo'},
    enemy:{...input.enemy,name:'Mario Postongino'},
    cues:[
      {id:120,kind:'ultimate',side:'player',at:1000,duration:4200,introMs:2300,vfx:'burst',accentColor:'#f59e0b',moveName:'Furia Suprema'},
      {id:121,kind:'impact',side:'enemy',at:3300,duration:600,vfx:'burst',accentColor:'#f59e0b',amount:140,critical:true},
    ],
  };
  const snapHighlight=selectGodotSnapshot(source,1500);
  const ultCue=snapHighlight.cues.find(c=>c.id===120);
  assert.equal(ultCue?.introMs,2300);
  assert.equal(ultCue?.duration,4200);
  assert.equal(godotAttackContact(ultCue!,'Michele Castaldo','base','Mario Postongino','base'),1000+2300+Math.round(1900*0.55));
  const snapStrike=selectGodotSnapshot(source,3300);
  const impCue=snapStrike.cues.find(c=>c.id===121);
  assert.equal(impCue?.at,1000+2300+Math.round(1900*0.55),'impact emitted at introMs end must align to exact strike contact');
});

test('Milestone 2 card-combo cue metadata, posture-break, tag-assist, and stance flags pass through cleanly', () => {
  const m2Input: LiveBattleInput = {
    ...input,
    player: { ...input.player, name: 'Michele Castaldo' },
    enemy: { ...input.enemy, name: 'Mario Postongino' },
    playerPostureBroken: false,
    enemyPostureBroken: true,
    playerStanceActive: true,
    enemyStanceActive: false,
    cues: [
      {
        id: 201,
        kind: 'skill',
        side: 'player',
        at: 1000,
        duration: 1600,
        cardCast: true,
        rank: 3,
        animationArchetype: 'strike_heavy',
        godotMoveSlot: 'attack_2',
        element: 'caos',
        comboChainStep: 2,
        ultimateOverdrive: false,
        accentColor: '#dc2626',
        moveName: 'Schianto del Caos',
      },
      {
        id: 202,
        kind: 'impact',
        side: 'enemy',
        at: 1000,
        duration: 600,
        rank: 3,
        element: 'caos',
        postureBroken: true,
        amount: 180,
      },
      {
        id: 203,
        kind: 'posture-break',
        side: 'enemy',
        at: 1880,
        duration: 950,
        element: 'caos',
        callout: 'ROTTO!',
      },
      {
        id: 204,
        kind: 'tag-assist',
        side: 'player',
        at: 2900,
        duration: 1150,
        tagAssist: true,
        allyName: 'Marco Manna',
        bonded: true,
        element: 'caos',
        callout: 'ATTACCO LEGATO!',
      },
      {
        id: 205,
        kind: 'impact',
        side: 'enemy',
        at: 2900,
        duration: 600,
        tagAssist: true,
        amount: 110,
      },
    ],
  };

  const snap1 = selectGodotSnapshot(m2Input, 1200);
  assert.equal(snap1.playerPostureBroken, false);
  assert.equal(snap1.enemyPostureBroken, true);
  assert.equal(snap1.playerStanceActive, true);
  assert.equal(snap1.enemyStanceActive, false);
  const castCue = snap1.cues.find((c) => c.id === 201);
  assert.equal(castCue?.cardCast, true);
  assert.equal(castCue?.rank, 3);
  assert.equal(castCue?.animationArchetype, 'strike_heavy');
  assert.equal(castCue?.godotMoveSlot, 'attack_2');
  assert.equal(castCue?.element, 'caos');
  assert.equal(castCue?.comboChainStep, 2);

  const imp1 = snap1.cues.find((c) => c.id === 202);
  assert.equal(imp1?.at, 1000 + Math.round(1600 * 0.55));
  assert.equal(imp1?.postureBroken, true);

  const snapBreak = selectGodotSnapshot(m2Input, 2000);
  const breakCue = snapBreak.cues.find((c) => c.id === 203);
  assert.equal(breakCue?.kind, 'posture-break');
  assert.equal(breakCue?.duration, 950);

  const snapAssist = selectGodotSnapshot(m2Input, 3000);
  const assistCue = snapAssist.cues.find((c) => c.id === 204);
  const assistImp = snapAssist.cues.find((c) => c.id === 205);
  assert.equal(assistCue?.kind, 'tag-assist');
  assert.equal(assistCue?.allyName, 'Marco Manna');
  assert.equal(assistCue?.bonded, true);
  assert.equal(assistImp?.at, 2900 + Math.round(1150 * 0.44), 'impact paired with tag-assist aligns to cross-slash contact');
});
