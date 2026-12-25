'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import { sessionApi } from '@/lib/api';
import { LANGUAGE_OPTIONS } from '@/lib/utils';
import { useToast } from '@/store/toast.store';
import { SessionRecord } from '@/types';

interface CreateSessionModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (session: SessionRecord) => void;
}

export function CreateSessionModal({ open, onClose, onCreated }: CreateSessionModalProps) {
  const { pushToast } = useToast();
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [startImmediately, setStartImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await sessionApi.create({
        title,
        topic,
        language,
        durationMinutes,
        startImmediately,
      });
      pushToast({
        title: '1-on-1 Session Created',
        description: `Invite code ${res.session.inviteCode} is ready to share.`,
        variant: 'success',
      });
      setTitle('');
      setTopic('');
      onCreated(res.session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-session-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 id="create-session-title" className="text-lg font-bold text-slate-900">
                  Create 1-on-1 Mentorship Session
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generates a private invite link for one student with shared editor, video, and
                  chat.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="session-title-input"
                  className="block text-sm font-medium text-slate-700"
                >
                  Session Title
                </label>
                <input
                  id="session-title-input"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  placeholder="e.g. React Hooks & State Architecture Review"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="session-topic-input"
                  className="block text-sm font-medium text-slate-700"
                >
                  Focus Topic (Optional)
                </label>
                <input
                  id="session-topic-input"
                  type="text"
                  maxLength={240}
                  placeholder="e.g. Custom hooks, race conditions, and TypeScript generics"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="session-language-select"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Starter Language
                  </label>
                  <select
                    id="session-language-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="session-duration-select"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Time Bound (Minutes)
                  </label>
                  <select
                    id="session-duration-select"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                    <option value={120}>120 minutes</option>
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
                <input
                  id="session-start-now-checkbox"
                  type="checkbox"
                  checked={startImmediately}
                  onChange={(e) => setStartImmediately(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <div>
                  <span className="block text-sm font-medium text-slate-900">
                    Start active room immediately
                  </span>
                  <span className="block text-xs text-slate-500">
                    Leave checked for instant pair coding, or uncheck to schedule for later until
                    the student joins.
                  </span>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  id="submit-create-session-btn"
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Session
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
