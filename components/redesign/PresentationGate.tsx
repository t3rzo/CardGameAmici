'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Shell from '../Shell';
import AudioController from './AudioController';
import GameLoading from './GameLoading';
import LandscapeGuard from './LandscapeGuard';
import StartPanel from './StartPanel';

export const START_SESSION_KEY = 'amiciStartEntered';

export const PREMIUM_ROUTES = new Set([
  '/',
  '/hub',
  '/summon',
  '/gacha',
  '/collection',
  '/gallery',
  '/battle',
  '/multiplayer',
]);

export function isPremiumRoute(pathname: string): boolean {
  return PREMIUM_ROUTES.has(pathname);
}

export function hasSkipIntroParam(search: string): boolean {
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    const val = params.get('skipIntro');
    return val === '1' || val === 'true';
  } catch {
    return false;
  }
}

export function hasRoomInviteParam(search: string): boolean {
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    const room = params.get('room');
    return Boolean(room && /^[A-Za-z0-9]{6}$/.test(room.trim()));
  } catch {
    return false;
  }
}

export interface EntryGateInput {
  pathname: string;
  search: string;
  sessionEntered: boolean;
}

export type EntryGateDecision =
  | { view: 'start-panel'; markSession: false; redirectTo: null }
  | { view: 'app'; markSession: boolean; redirectTo: string | null };

export function resolveEntryGateDecision(input: EntryGateInput): EntryGateDecision {
  const skipIntro = hasSkipIntroParam(input.search);

  if (input.pathname === '/') {
    if (skipIntro) {
      return { view: 'app', markSession: true, redirectTo: '/hub' };
    }
    return { view: 'start-panel', markSession: false, redirectTo: null };
  }

  if (input.pathname === '/multiplayer' && hasRoomInviteParam(input.search)) {
    return { view: 'app', markSession: true, redirectTo: null };
  }

  if (input.sessionEntered || skipIntro) {
    return { view: 'app', markSession: skipIntro, redirectTo: null };
  }

  return { view: 'start-panel', markSession: false, redirectTo: null };
}

function readSessionEntered(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(START_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSessionEntered(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(START_SESSION_KEY, '1');
  } catch {
    // Session storage non disponibile in modalità privata restrittiva.
  }
}

export default function PresentationGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [gateView, setGateView] = useState<'pending' | 'start-panel' | 'app'>(() =>
    pathname === '/' ? 'start-panel' : 'pending',
  );
  const [enteredInMemory, setEnteredInMemory] = useState(false);

  const premium = isPremiumRoute(pathname);

  useEffect(() => {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const sessionEntered = enteredInMemory || readSessionEntered();
    const decision = resolveEntryGateDecision({ pathname, search, sessionEntered });

    if (decision.markSession) {
      writeSessionEntered();
      setEnteredInMemory(true);
    }

    if (decision.redirectTo) {
      setGateView('pending');
      router.replace(decision.redirectTo);
      return;
    }

    setGateView(decision.view);
  }, [pathname, enteredInMemory, router]);

  useEffect(() => {
    const visibility = () => {
      document.documentElement.dataset.rsHidden = String(document.hidden);
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      delete document.documentElement.dataset.rsHidden;
    };
  }, []);

  const handleEnterFromStart = useCallback(() => {
    writeSessionEntered();
    setEnteredInMemory(true);
    if (pathname !== '/hub') {
      setGateView('pending');
      router.push('/hub');
    } else {
      setGateView('app');
    }
  }, [pathname, router]);

  if (gateView === 'start-panel') {
    return (
      <>
        <StartPanel onEnter={handleEnterFromStart} />
        <LandscapeGuard />
      </>
    );
  }
  if (gateView === 'pending' || pathname === '/') {
    return <GameLoading />;
  }
  return (
    <>
      {premium ? <>{children}</> : <Shell>{children}</Shell>}
      <AudioController active />
      <LandscapeGuard />
    </>
  );
}
