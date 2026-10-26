import Gallery from '@/components/Gallery';

export default async function Page({ searchParams }: { searchParams: Promise<{ author?: string }> }) {
  const { author } = await searchParams;
  return <Gallery author={author ?? ''} />;
}
