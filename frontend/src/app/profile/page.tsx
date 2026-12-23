'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { AvatarBadge } from '@/components/AvatarBadge';
import { RoleBadge } from '@/components/StatusBadge';
import { authApi } from '@/lib/api';
import { AuthUser } from '@/lib/types';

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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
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
