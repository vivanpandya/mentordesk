'use client';

import { use } from 'react';
import { StudioWorkspace } from '@/components/studio/StudioWorkspace';

export default function SessionStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <StudioWorkspace sessionId={id} />;
}
