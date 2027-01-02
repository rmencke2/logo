import { Result } from './result.tsx';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Result id={(await params).id} />;
}
