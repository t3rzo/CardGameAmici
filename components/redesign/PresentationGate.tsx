'use client';

import { createContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Shell from '../Shell';
import GameLoading from './GameLoading';

export const LastSection = createContext<string | null>(null);

export default function PresentationGate({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const router=useRouter();
  const [entered,setEntered]=useState(false);
  const premium=pathname==='/'||pathname==='/gallery'||pathname==='/hub'||pathname==='/summon'||pathname==='/collection'||pathname==='/battle';
  const [lastSection, setLastSection] = useState<string | null>(null);
  useEffect(() => {
    if (entered && ['/gallery', '/battle', '/summon', '/collection'].includes(pathname)) {
      setLastSection(pathname.slice(1));
    }
  }, [entered, pathname]);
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
  if (!entered) return <GameLoading />;
  return premium ? <LastSection.Provider value={lastSection}>{children}</LastSection.Provider> : <Shell>{children}</Shell>;
}
