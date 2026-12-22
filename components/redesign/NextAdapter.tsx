'use client';

import { useRouter } from 'next/navigation';
import { getImageProps } from 'next/image';
import { useGame } from '../GameProvider';
import { CARDS, type Card } from '@/lib/data/cards';
import { imageUrl } from '@/lib/assets';
import { COST_SINGLE, COST_TEN } from '@/lib/game/gacha';
import { raritySummaryRates } from '@/lib/game/banner-rates';
import Risonanza, { type Portrait } from './Risonanza';
import RisonanzaPanels from './RisonanzaPanels';

const toPortrait = (card: Card): Portrait => {
  const image=imageUrl(card.name);
  const {props}=getImageProps({src:image,width:1200,height:1600,alt:card.name,sizes:'(max-width: 580px) 100vw, 60vw'});
  return {name:card.name,description:card.desc,rarity:card.rarity,image,srcSet:props.srcSet,sizes:props.sizes};
};
const bannerHeadliners = CARDS.filter((card) => card.rarity === 'mitico' || card.rarity === 'segreto' || card.rarity === 'esotico');
const FEATURED_ORDER = [
  'Michele e Stepan',
  'Ugo e Cesarini',
  'Umberto Cesarini',
  'Antonio e Stepan',
  'Bruno Silvati',
  'Il Trio Tarallo',
  'Michele e Cesarini',
  'Bruno e Stepan',
];
const featured = [...bannerHeadliners]
  .sort((a, b) => {
    const ia = FEATURED_ORDER.indexOf(a.name);
    const ib = FEATURED_ORDER.indexOf(b.name);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  })
  .map((card) => {
    const introduction = card.desc.match(/^.*?[.!?](?:\s|$)/)?.[0].trim();
    return { ...toPortrait(card), description: introduction ?? card.desc };
  });
const rates = raritySummaryRates();

export default function NextAdapter({screen}:{screen:'hub'|'summon'}) {
  const game=useGame();
  const router=useRouter();
  const owned=CARDS.filter((card)=>Object.hasOwn(game.collection,card.name)).map(toPortrait);
  return <Risonanza screen={screen} onScreen={(next)=>router.push(next==='hub'?'/hub':'/summon')}
    headerTools={<RisonanzaPanels />}
    saveWarning={game.ready&&!game.saving ? game.saveWarning ?? 'I progressi non vengono salvati.' : undefined}
    fragments={game.currency} resonanceDust={game.resonanceDust} pity={game.pity}
    milestones={game.milestones} onClaimMilestone={game.claimMilestone}
    playerLevel={game.save.level} playerXp={game.save.xp} fighterName={game.fighterName} ownedCount={owned.length}
    catalogCount={CARDS.length} owned={owned} featured={featured} rates={rates}
    singleCost={COST_SINGLE} tenCost={COST_TEN} canSummon={game.ready&&game.saving}
    onNavigate={(destination)=>router.push(destination==='gallery'?'/gallery':destination==='collection'?'/collection':destination==='backup'?'/collection#save-tools':destination==='daily'?'/battle?mode=daily':destination==='ghost'?'/battle?mode=ghost':destination==='multiplayer'?'/multiplayer':'/battle')}
    onSummon={(count)=>{
      const result=game.summon(count);
      return result.ok ? {ok:true,cards:result.cards.map(toPortrait),dustEarned:result.dustEarned} : {ok:false,message:result.reason==='insufficient-funds'?'Fragment insufficienti.':'Il salvataggio non è disponibile. Ricarica prima di riprovare.'};
    }} />;
}
