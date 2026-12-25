import { Navbar } from '@/components/ui';
import { ForgotPasswordView } from '@/features/auth/ForgotPasswordView';

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />
      <main className="flex-1 flex items-center">
        <ForgotPasswordView />
      </main>
    </div>
  );
}
