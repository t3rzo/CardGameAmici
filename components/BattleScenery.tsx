import * as React from 'react';
import { getBattleMap } from '../lib/battle-maps';

export function BattleScenery({zone,isBoss}:{zone:string;isBoss:boolean}) {
  const map=getBattleMap(zone,isBoss);
  return <div className="rs-arena-scenery" data-map={map.id} aria-hidden="true">
    <div className="rs-arena-map" style={{backgroundImage:`url("${map.src}")`}} />
  </div>;
}
