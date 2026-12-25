'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { evaluatePasswordStrength } from '@/auth/passwordStrength';
import { cn } from '@/lib/utils';

/**
 * Visual animated password strength progress bar shared by registration and reset flows.
 */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const { hasMinLength, hasLetter, hasNumber, score } = evaluatePasswordStrength(password);

  return (
    <div className="mt-2 space-y-1.5" aria-label="Password strength requirements">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <motion.div
          initial={false}
          animate={{ width: `${(score / 3) * 100}%` }}
          transition={{ duration: 0.25 }}
          className={cn(
            'h-full rounded-full',
            score <= 1 && 'bg-rose-500',
            score === 2 && 'bg-amber-500',
            score === 3 && 'bg-emerald-500'
          )}
        />
      </div>
      <div className="flex flex-wrap gap-3 text-[11px]">
        <span
          className={cn(
            'inline-flex items-center gap-1',
            hasMinLength ? 'text-emerald-700' : 'text-slate-400'
          )}
        >
          <Check className="h-3 w-3" /> 8+ chars
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1',
            hasLetter ? 'text-emerald-700' : 'text-slate-400'
          )}
        >
          <Check className="h-3 w-3" /> 1 letter
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1',
            hasNumber ? 'text-emerald-700' : 'text-slate-400'
          )}
        >
          <Check className="h-3 w-3" /> 1 number
        </span>
      </div>
    </div>
  );
}
