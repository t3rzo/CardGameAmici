import Battle from '@/components/Battle';
import BattleModeHub from '@/components/BattleModeHub';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ card?: string; zone?: string; mode?: string; ghost?: string }>;
}) {
  const { card, zone, mode, ghost } = await searchParams;
  const openDirectBattle = Boolean(
    card || zone || ghost || mode === 'single' || mode === 'daily' || mode === 'ghost',
  );
  if (!openDirectBattle) {
    return <BattleModeHub />;
  }
  return (
    <Battle
      cardName={card}
      zoneId={zone}
      mode={mode === 'daily' ? 'daily' : mode === 'ghost' ? 'ghost' : undefined}
      ghostDeckId={ghost}
    />
  );
}
