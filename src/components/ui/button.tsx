import { Slot } from '@radix-ui/react-slot';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'default' | 'primary' | 'ghost' | 'destructive';
type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  default:
    'border border-border bg-surface text-fg hover:bg-surface-subtle hover:border-border-strong',
  primary: 'border border-brand bg-brand text-white hover:bg-brand-hover hover:border-brand-hover',
  ghost: 'border border-transparent bg-transparent text-fg-secondary hover:bg-surface-muted hover:text-fg',
  destructive: 'border border-transparent bg-err-soft text-err hover:opacity-90',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-6.5 px-2 text-[11.5px] rounded-md gap-1',
  md: 'h-7.5 px-2.5 text-[12.5px] rounded-lg gap-1.5',
  icon: 'h-7 w-7 p-0 rounded-md justify-center',
};

export function Button({
  className,
  variant = 'default',
  size = 'md',
  asChild = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type={asChild ? undefined : type}
      className={cn(
        'inline-flex items-center font-medium transition-colors select-none whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
