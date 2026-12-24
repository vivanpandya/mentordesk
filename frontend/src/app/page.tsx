'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Code2,
  MessageSquareCode,
  ShieldCheck,
  Video,
  Clock,
  Layers,
  Check,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import {
  InteractiveStudioPreview,
  SpotlightFeatureCard,
} from '@/components/motion/LandingAnimations';

const FEATURES = [
  {
    icon: Code2,
    iconBg: 'bg-teal-50 text-teal-700 border-teal-100',
    title: 'Shared Monaco Editor & Cursors',
    desc: 'Throttled Socket.io code synchronization with last-write-wins ordering, live peer cursor tracking, snapshots, and in-browser JS/TS execution.',
  },
  {
    icon: Video,
    iconBg: 'bg-blue-50 text-blue-700 border-blue-100',
    title: '1-on-1 WebRTC Video & Audio',
    desc: 'Peer-to-peer calling signaled over authenticated Socket.io with mic/camera controls, ICE candidate queuing, and automatic reconnect resilience.',
  },
  {
    icon: MessageSquareCode,
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    title: 'Session Chat & Code Snippets',
    desc: 'Send formatted messages, system notices, and runnable code snippets with one-click insertion directly into the shared editor.',
  },
  {
    icon: ShieldCheck,
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
    title: 'Role-Based Access & Private Rooms',
    desc: 'JWT-authenticated REST APIs, rate-limited auth, and Socket.io rooms enforce strict 1-on-1 Mentor and Student boundaries for every invite link.',
  },
  {
    icon: Clock,
    iconBg: 'bg-amber-50 text-amber-700 border-amber-100',
    title: 'Time-Bound Sessions & Review',
    desc: 'Live countdown timers, mentor duration extensions, and automatic read-only review mode once a session finishes or reaches its time limit.',
  },
  {
    icon: Layers,
    iconBg: 'bg-slate-100 text-slate-700 border-slate-200',
    title: 'Refresh-Safe Snapshots & History',
    desc: 'Code edits, chat logs, and named checkpoints persist to PostgreSQL so refreshes restore exact session state seamlessly.',
  },
];

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-6">
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="text-xs font-semibold uppercase tracking-widest text-teal-700"
                >
                  1-on-1 Technical Mentorship Workspace
                </motion.p>

                <motion.h1
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl leading-[1.12]"
                >
                  Pair program, talk live, and mentor in one focused room.
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl"
                >
                  MentorDesk brings a shared Monaco code editor, 1-on-1 WebRTC video, and
                  persistent session chat together inside private, time-bound rooms built
                  for real engineering mentorship.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center gap-3 pt-2"
                >
                  {user ? (
                    <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Link
                        id="hero-dashboard-btn"
                        href="/dashboard"
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                      >
                        Open My Sessions
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </motion.div>
                  ) : (
                    <>
                      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                        <Link
                          id="hero-register-btn"
                          href="/register"
                          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                        >
                          Create Free Account
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </motion.div>
                      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                        <Link
                          id="hero-login-btn"
                          href="/login"
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                        >
                          Sign in
                        </Link>
                      </motion.div>
                    </>
                  )}
                </motion.div>
              </div>

              {/* 3D Interactive Animated Studio Mockup */}
              <div className="lg:col-span-6">
                <InteractiveStudioPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Built cleanly around real 1-on-1 collaboration
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Every piece of the studio is designed for direct mentor–student sessions without
              clutter or fragile state.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <SpotlightFeatureCard key={feat.title} index={idx}>
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${feat.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </SpotlightFeatureCard>
              );
            })}
          </div>
        </section>

        {/* Workflow Banner */}
        <section className="border-t border-slate-200 bg-white">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6"
          >
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-950">Ready in under a minute</h2>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-teal-600" />
                  Mentor creates a private room
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-teal-600" />
                  Student joins via invite link
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-teal-600" />
                  Code, video & chat sync live
                </li>
              </ul>
            </div>
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                href={user ? '/dashboard' : '/register'}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                {user ? 'Go to Dashboard' : 'Launch Studio'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          </motion.div>
        </section>
      </main>
    </div>
  );
}
