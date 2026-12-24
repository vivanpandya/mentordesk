'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Video } from 'lucide-react';

const CODE_LINES = [
  'export async function runBatch<T>(tasks: Array<() => Promise<T>>) {',
  '  const results = await Promise.all(tasks.map((fn) => fn()));',
  '  return results.filter(Boolean);',
  '}',
];

const CHAT_SCRIPT = [
  {
    sender: 'Mentor',
    tone: 'mentor',
    text: 'Notice how the queue bounds concurrency to 2.',
  },
  {
    sender: 'Student',
    tone: 'student',
    text: 'Makes sense! Adding retry + error recovery now.',
  },
];

export function InteractiveStudioPreview() {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [5, -5]), {
    stiffness: 220,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), {
    stiffness: 220,
    damping: 26,
  });

  const [typedChars, setTypedChars] = useState(0);
  const [cursorLine, setCursorLine] = useState(2);
  const [sandboxReady, setSandboxReady] = useState(false);
  const [visibleChats, setVisibleChats] = useState(1);

  const fullLine2 = CODE_LINES[1];

  useEffect(() => {
    let step = 0;
    const timer = window.setInterval(() => {
      step = (step + 1) % 48;
      if (step <= 28) {
        setTypedChars(Math.min(fullLine2.length, step * 3));
        setCursorLine(2);
        setSandboxReady(false);
        setVisibleChats(1);
      } else if (step <= 36) {
        setTypedChars(fullLine2.length);
        setCursorLine(3);
        setSandboxReady(true);
        setVisibleChats(2);
      } else {
        setTypedChars(fullLine2.length);
        setCursorLine(2);
        setSandboxReady(true);
        setVisibleChats(2);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [fullLine2.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const displayedLine2 = fullLine2.slice(0, typedChars);

  return (
    <div style={{ perspective: 1100 }}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl border border-slate-200 bg-[#12151B] shadow-2xl overflow-hidden text-slate-200 will-change-transform"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#181B22] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <motion.span
              animate={{ scale: [1, 1.25, 1], opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="h-2.5 w-2.5 rounded-full bg-emerald-400"
            />
            <span className="text-xs font-semibold text-white">
              Async Concurrency Walkthrough
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              typescript
            </span>
          </div>
          <span className="font-mono text-xs text-emerald-300">48:12 left</span>
        </div>

        <div className="grid grid-cols-12 min-h-[310px]">
          <div className="col-span-7 border-r border-slate-800 p-4 font-mono text-[12px] leading-6">
            <div className="text-slate-500">1  // Shared Monaco Session</div>
            <div className="truncate">
              <span className="text-sky-400">export async function</span>{' '}
              <span className="text-teal-300">runBatch</span>
              <span>(tasks) {'{'}</span>
            </div>

            <div
              className={
                cursorLine === 2
                  ? 'bg-blue-500/15 border-l-2 border-blue-400 pl-2 -ml-2 transition-colors duration-300'
                  : 'pl-2 -ml-2 transition-colors duration-300'
              }
            >
              <span className="text-slate-200">{displayedLine2}</span>
              {typedChars < fullLine2.length && (
                <motion.span
                  animate={{ opacity: [1, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className="inline-block w-1.5 h-3.5 bg-teal-400 align-middle ml-0.5"
                />
              )}
              {cursorLine === 2 && (
                <motion.span
                  layoutId="preview-cursor-tag"
                  className="ml-2 inline-block rounded bg-blue-600 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white"
                >
                  Mentor · Ln 2
                </motion.span>
              )}
            </div>

            <div
              className={
                cursorLine === 3
                  ? 'bg-blue-500/15 border-l-2 border-blue-400 pl-2 -ml-2 transition-colors duration-300'
                  : 'pl-2 -ml-2 transition-colors duration-300'
              }
            >
              <span className="text-sky-400">  return</span> results.filter(Boolean);
              {cursorLine === 3 && (
                <motion.span
                  layoutId="preview-cursor-tag"
                  className="ml-2 inline-block rounded bg-blue-600 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white"
                >
                  Mentor · Ln 3
                </motion.span>
              )}
            </div>
            <div>{'}'}</div>

            <motion.div
              animate={{ borderColor: sandboxReady ? 'rgba(16,185,129,0.4)' : 'rgb(30,41,59)' }}
              className="mt-4 rounded-lg border bg-[#0E1015] p-2.5 text-[11px]"
            >
              <div className="text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                Sandbox Output
              </div>
              {sandboxReady ? (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-emerald-300"
                >
                  ✓ Completed job 1, 2, 3 in 84ms
                </motion.div>
              ) : (
                <div className="text-amber-300">● Executing in Web Worker...</div>
              )}
            </motion.div>
          </div>

          <div className="col-span-5 flex flex-col justify-between bg-[#161920] p-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#1E222B] p-2.5">
                <div>
                  <p className="text-xs font-semibold text-white">Mentor</p>
                  <p className="text-[11px] text-blue-300">Audio & Video On</p>
                </div>
                <Video className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#1E222B] p-2.5">
                <div>
                  <p className="text-xs font-semibold text-white">Student</p>
                  <p className="text-[11px] text-teal-300">Synced · Connected</p>
                </div>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              </div>
            </div>

            <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5 text-[11px]">
              {CHAT_SCRIPT.slice(0, visibleChats).map((item) => (
                <motion.div
                  key={item.sender}
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className={
                    item.tone === 'mentor'
                      ? 'rounded-lg bg-slate-800/80 p-2 text-slate-200'
                      : 'rounded-lg bg-teal-950/60 border border-teal-800/60 p-2 text-teal-100'
                  }
                >
                  <span
                    className={
                      item.tone === 'mentor'
                        ? 'font-semibold text-blue-300'
                        : 'font-semibold text-teal-300'
                    }
                  >
                    {item.sender}:
                  </span>{' '}
                  {item.text}
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function SpotlightFeatureCard({
  children,
  index,
}: {
  children: React.ReactNode;
  index: number;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, hovered: false });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      hovered: true,
    });
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((c) => ({ ...c, hovered: false }))}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: coords.hovered ? 1 : 0,
          background: `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, rgba(13, 148, 136, 0.09), transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
