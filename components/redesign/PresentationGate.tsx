'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Shell from '../Shell';
import GameLoading from './GameLoading';

export default function PresentationGate({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const router=useRouter();
  const [entered,setEntered]=useState(false);
  const premium=pathname==='/'||pathname==='/gallery'||pathname==='/hub'||pathname==='/summon'||pathname==='/collection'||pathname==='/battle';
  // Layout survives client navigation. Only a fresh document starts at the hub.
  useEffect(()=>{
    if (entered) return;
    if (pathname==='/hub') setEntered(true);
    else router.replace('/hub');
  },[entered,pathname,router]);
  useEffect(()=>{
    const visibility=()=>document.documentElement.dataset.rsHidden=String(document.hidden);
    visibility();
    document.addEventListener('visibilitychange',visibility);
    return ()=>{document.removeEventListener('visibilitychange',visibility);delete document.documentElement.dataset.rsHidden;};
  },[]);
  useEffect(()=>{
    document.body.classList.toggle('rs-premium-body',premium);
    return ()=>document.body.classList.remove('rs-premium-body');
  },[premium]);
  if (!entered) return <GameLoading />;
  return premium ? <>{children}</> : <Shell>{children}</Shell>;
}
