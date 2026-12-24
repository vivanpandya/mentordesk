'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Check, KeyRound, Loader2, Save } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { AvatarBadge } from '@/components/AvatarBadge';
import { RoleBadge } from '@/components/StatusBadge';
import { authApi } from '@/lib/api';
import { AuthUser } from '@/lib/types';
import { cn } from '@/lib/utils';

function ProfileForm({
  user,
  onUpdated,
}: {
  user: AuthUser;
  onUpdated: (updated: AuthUser) => void;
}) {
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState(user.profile?.fullName || '');
  const [headline, setHeadline] = useState(user.profile?.headline || '');
  const [bio, setBio] = useState(user.profile?.bio || '');
  const [skillsText, setSkillsText] = useState((user.profile?.skills || []).join(', '));
  const [timezone, setTimezone] = useState(user.profile?.timezone || 'UTC');
  const [githubUrl, setGithubUrl] = useState(user.profile?.githubUrl || '');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);

      const res = await authApi.updateProfile({
        fullName,
        headline,
        bio,
        skills,
        timezone,
        githubUrl,
      });
      onUpdated(res.user);
      pushToast({
        title: 'Profile updated',
        description: 'Your mentorship profile has been saved.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please check your input.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLen || !hasLetter || !hasNumber) {
      pushToast({
        title: 'Weak password',
        description: 'Password must be at least 8 characters with a letter and a number.',
        variant: 'error',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      pushToast({
        title: 'Passwords do not match',
        description: 'Please confirm your new password.',
        variant: 'error',
      });
      return;
    }

    setChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      pushToast({
        title: 'Password updated',
        description: 'Your account password has been changed.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Password change failed',
        description: err instanceof Error ? err.message : 'Check your current password.',
        variant: 'error',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs"
      >
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <AvatarBadge name={fullName || user.email} role={user.role} size="lg" />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-950">
                {user.profile?.fullName || user.email}
              </h1>
              <RoleBadge role={user.role} />
            </div>
            <p className="text-sm text-slate-500 mt-0.5">{user.email}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-fullname" className="block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="profile-timezone" className="block text-sm font-medium text-slate-700">
                Timezone
              </label>
              <input
                id="profile-timezone"
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="America/Los_Angeles"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-headline" className="block text-sm font-medium text-slate-700">
              Headline
            </label>
            <input
              id="profile-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Staff Engineer / Full-Stack Fellow"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-sm font-medium text-slate-700">
              Bio & Mentorship Focus
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your background or what you want to work on in 1-on-1 sessions."
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="profile-skills" className="block text-sm font-medium text-slate-700">
              Skills (comma-separated)
            </label>
            <input
              id="profile-skills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="TypeScript, Next.js, Node.js, PostgreSQL"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="profile-github" className="block text-sm font-medium text-slate-700">
              GitHub URL (Optional)
            </label>
            <input
              id="profile-github"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              id="save-profile-btn"
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </motion.div>

      {/* Account Password Update Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <KeyRound className="h-5 w-5 text-teal-600" />
          <div>
            <h2 className="text-lg font-bold text-slate-950">Security & Password</h2>
            <p className="text-xs text-slate-500">
              Update your account password anytime while signed in.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
          <div>
            <label htmlFor="current-password" className="block text-sm font-medium text-slate-700">
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-[11px]">
            <span className={cn('inline-flex items-center gap-1', hasMinLen ? 'text-emerald-700' : 'text-slate-400')}>
              <Check className="h-3 w-3" /> 8+ chars
            </span>
            <span className={cn('inline-flex items-center gap-1', hasLetter ? 'text-emerald-700' : 'text-slate-400')}>
              <Check className="h-3 w-3" /> 1 letter
            </span>
            <span className={cn('inline-flex items-center gap-1', hasNumber ? 'text-emerald-700' : 'text-slate-400')}>
              <Check className="h-3 w-3" /> 1 number
            </span>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              id="change-password-btn"
              type="submit"
              disabled={changingPassword}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              {changingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Update Password
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, loading: authLoading, setUser } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/profile');
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <ProfileForm key={user.id} user={user} onUpdated={setUser} />
      </main>
    </div>
  );
}
