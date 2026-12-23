'use client';

import Link from 'next/link';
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

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
                  1-on-1 Technical Mentorship Workspace
                </p>
                <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl leading-[1.12]">
                  Pair program, talk live, and mentor in one focused room.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  MentorDesk brings a shared Monaco code editor, 1-on-1 WebRTC video, and
                  persistent session chat together inside private, time-bound rooms built
                  for real engineering mentorship.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {user ? (
                    <Link
                      id="hero-dashboard-btn"
                      href="/dashboard"
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                    >
                      Open My Sessions
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        id="hero-register-btn"
                        href="/register"
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                      >
                        Create Free Account
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        id="hero-login-btn"
                        href="/login"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                      >
                        Try Demo Accounts
                      </Link>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Editor Sync</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">Monaco + Cursors</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Live Media</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">1-on-1 WebRTC</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Persistence</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">PostgreSQL History</p>
                  </div>
                </div>
              </div>

              {/* Crisp Interactive Studio Mockup */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-slate-200 bg-[#12151B] shadow-xl overflow-hidden text-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-800 bg-[#181B22] px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      <span className="text-xs font-semibold text-white">
                        Async Concurrency Walkthrough
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        typescript
                      </span>
                    </div>
                    <span className="font-mono text-xs text-emerald-300">48:12 left</span>
                  </div>

                  <div className="grid grid-cols-12 min-h-[300px]">
                    <div className="col-span-7 border-r border-slate-800 p-4 font-mono text-[12px] leading-6">
                      <div className="text-slate-500">1  // Shared Monaco Session</div>
                      <div>
                        <span className="text-sky-400">export async function</span>{' '}
                        <span className="text-teal-300">runBatch</span>
                        <span>(tasks) {'{'}</span>
                      </div>
                      <div className="bg-blue-500/15 border-l-2 border-blue-400 pl-2 -ml-2">
                        <span>  </span>
                        <span className="text-sky-400">const</span> results ={' '}
                        <span className="text-sky-400">await</span> Promise.all(tasks);
                        <span className="ml-2 rounded bg-blue-600 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white">
                          Mentor · Ln 3
                        </span>
                      </div>
                      <div>
                        <span>  </span>
                        <span className="text-sky-400">return</span> results.filter(Boolean);
                      </div>
                      <div>{'}'}</div>
                      <div className="mt-4 rounded-lg border border-slate-800 bg-[#0E1015] p-2.5 text-[11px]">
                        <div className="text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                          Sandbox Output
                        </div>
                        <div className="text-emerald-300">✓ Completed job 1, 2, 3 in 84ms</div>
                      </div>
                    </div>

                    <div className="col-span-5 flex flex-col justify-between bg-[#161920] p-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#1E222B] p-2.5">
                          <div>
                            <p className="text-xs font-semibold text-white">Dr. Elena Rostova</p>
                            <p className="text-[11px] text-blue-300">Mentor · Mic On</p>
                          </div>
                          <Video className="h-4 w-4 text-emerald-400" />
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#1E222B] p-2.5">
                          <div>
                            <p className="text-xs font-semibold text-white">Aarav Mehta</p>
                            <p className="text-[11px] text-teal-300">Student · Connected</p>
                          </div>
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        </div>
                      </div>

                      <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5 text-[11px]">
                        <div className="rounded-lg bg-slate-800/80 p-2 text-slate-200">
                          <span className="font-semibold text-blue-300">Elena:</span> Notice how the
                          queue bounds concurrency to 2.
                        </div>
                        <div className="rounded-lg bg-teal-950/60 border border-teal-800/60 p-2 text-teal-100">
                          <span className="font-semibold text-teal-300">Aarav:</span> Makes sense!
                          Let me add error recovery.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Built cleanly around real 1-on-1 collaboration
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Every piece of the studio is designed for direct mentor–student sessions without
              clutter or fragile state.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
                <Code2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Shared Monaco Editor & Cursors
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Throttled Socket.io code synchronization with last-write-wins ordering, live peer
                cursor tracking, snapshots, and in-browser JS/TS execution.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
                <Video className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                1-on-1 WebRTC Video & Audio
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Peer-to-peer calling signaled over authenticated Socket.io with mic/camera
                controls, ICE candidate queuing, and automatic reconnect resilience.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
                <MessageSquareCode className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Session Chat & Code Snippets
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Send formatted messages, system notices, and runnable code snippets with one-click
                insertion directly into the shared editor.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Role-Based Access & Private Rooms
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                JWT-authenticated REST APIs and Socket.io rooms enforce strict 1-on-1 Mentor and
                Student boundaries for every invite link.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-100">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Time-Bound Sessions & Review
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Live countdown timers, mentor duration extensions, and automatic read-only review
                mode once a session finishes or reaches its time limit.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Refresh-Safe Snapshots & History
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Code edits, chat logs, and named checkpoints persist to PostgreSQL so refreshes
                restore exact session state seamlessly.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Banner */}
        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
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
            <Link
              href={user ? '/dashboard' : '/register'}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              {user ? 'Go to Dashboard' : 'Launch Studio'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
