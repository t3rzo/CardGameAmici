'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Shell from '../Shell';

export default function PresentationGate({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const premium=pathname==='/'||pathname==='/hub'||pathname==='/summon'||pathname==='/collection'||pathname==='/battle';
  useEffect(()=>{
    document.body.classList.toggle('rs-premium-body',premium);
    return ()=>document.body.classList.remove('rs-premium-body');
  },[premium]);
  return premium ? <>{children}</> : <Shell>{children}</Shell>;
}
