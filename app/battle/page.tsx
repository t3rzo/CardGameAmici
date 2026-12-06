import Battle from '@/components/Battle';

export default async function Page({ searchParams }: { searchParams: Promise<{ card?: string; zone?: string; mode?: string; ghost?: string }> }) {
  const { card, zone, mode, ghost } = await searchParams;
  return (
    <Battle
      cardName={card}
      zoneId={zone}
      mode={mode === 'daily' ? 'daily' : mode === 'ghost' ? 'ghost' : undefined}
      ghostDeckId={ghost}
    />
  );
}
