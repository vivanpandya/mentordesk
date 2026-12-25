import React, { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { Navbar } from '@/components/ui';
import { ResetPasswordView } from '@/features/auth/ResetPasswordView';

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />
      <main className="flex-1 flex items-center">
        <Suspense
          fallback={
            <div className="mx-auto flex items-center justify-center p-12">
              <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            </div>
          }
        >
          <ResetPasswordView />
        </Suspense>
      </main>
    </div>
  );
}
