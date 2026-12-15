import CatalogFrame from '@/components/redesign/CatalogFrame';
import MultiplayerArena from '@/components/MultiplayerArena';

export const dynamic = 'force-dynamic';

export default async function MultiplayerPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
}) {
  const params = await searchParams;
  const initialRoomCode = typeof params.room === 'string' ? params.room : undefined;
  return (
    <CatalogFrame activePath="/multiplayer">
      <MultiplayerArena initialRoomCode={initialRoomCode} />
    </CatalogFrame>
  );
}
