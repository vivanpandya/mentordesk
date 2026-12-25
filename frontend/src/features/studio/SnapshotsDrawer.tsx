'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Copy, RotateCcw, X } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { CodeSnapshot } from '@/types';

interface SnapshotsDrawerProps {
  open: boolean;
  snapshots: CodeSnapshot[];
  isReadOnly: boolean;
  onClose: () => void;
  onRestore: (snapshot: CodeSnapshot) => void;
  onCopyCode: (code: string) => void;
}

export function SnapshotsDrawer({
  open,
  snapshots,
  isReadOnly,
  onClose,
  onRestore,
  onCopyCode,
}: SnapshotsDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-slate-800 bg-[#151820] text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-white">Code Snapshots</h2>
                <p className="text-xs text-slate-400">
                  Saved checkpoints from this 1-on-1 mentorship session.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close snapshots"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="studio-scroll flex-1 overflow-y-auto p-4 space-y-3">
              {snapshots.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                  No snapshots saved yet. Click &ldquo;Save Snapshot&rdquo; in the editor toolbar to
                  capture a milestone.
                </div>
              ) : (
                snapshots.map((snap, idx) => (
                  <motion.div
                    key={snap.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="rounded-xl border border-slate-800 bg-[#1C2029] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-white">{snap.label}</h3>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                          <span>{snap.author?.profile?.fullName || snap.author?.email}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(snap.createdAt)}
                          </span>
                        </div>
                      </div>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-teal-300">
                        {snap.language}
                      </span>
                    </div>

                    <pre className="max-h-28 overflow-hidden rounded-lg border border-slate-800 bg-[#111318] p-2.5 font-mono text-[11px] text-slate-300 leading-5">
                      {snap.code.slice(0, 320)}
                      {snap.code.length > 320 ? '\n...' : ''}
                    </pre>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onCopyCode(snap.code)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => onRestore(snap)}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
