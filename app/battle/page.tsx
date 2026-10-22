import Battle from '@/components/Battle';

export default async function Page({ searchParams }: { searchParams: Promise<{ card?: string; zone?: string }> }) {
  const { card, zone } = await searchParams;
  return <Battle cardName={card} zoneId={zone} />;
}
