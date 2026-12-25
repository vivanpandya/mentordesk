'use client';

import { use } from 'react';
import { JoinInviteView } from '@/features/sessions/JoinInviteView';

export default function JoinInvitePage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  const { inviteCode } = use(params);
  return <JoinInviteView inviteCode={inviteCode} />;
}
