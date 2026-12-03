import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'ready' | 'running' | 'success' | 'skipped' | 'failed' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  ready: 'bg-brand-soft text-brand',
  running: 'bg-info-soft text-info',
  success: 'bg-ok-soft text-ok',
  skipped: 'bg-surface-muted text-fg-secondary',
  failed: 'bg-err-soft text-err',
  neutral: 'bg-surface-muted text-fg-secondary',
};

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
