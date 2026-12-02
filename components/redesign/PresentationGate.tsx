'use client';

import { createContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export const LastSection = createContext<string | null>(null);

export default function PresentationGate({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const [lastSection, setLastSection] = useState<string | null>(null);
  useEffect(() => {
    if (['/gallery', '/battle', '/summon', '/collection'].includes(pathname)) {
      setLastSection(pathname.slice(1));
    }
  }, [pathname]);
  useEffect(()=>{
    const visibility=()=>document.documentElement.dataset.rsHidden=String(document.hidden);
    visibility();
    document.addEventListener('visibilitychange',visibility);
    return ()=>{document.removeEventListener('visibilitychange',visibility);delete document.documentElement.dataset.rsHidden;};
  },[]);
  return <LastSection.Provider value={lastSection}>{children}</LastSection.Provider>;
}
