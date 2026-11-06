import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?:
    | 'default'
    | 'primary'
    | 'accent'
    | 'destructive'
    | 'outline'
    | 'secondary'
    | 'ghost'
    | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  loading?: boolean;
  isLoading?: boolean;
  icon?: React.ReactNode;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      asChild = false,
      loading = false,
      isLoading = false,
      disabled,
      icon,
      iconLeft,
      iconRight,
      children,
      ...props
    },
    ref
  ) => {
    const isSpinnerActive = loading || isLoading;
    const Comp = asChild ? Slot : 'button';

    const baseStyles =
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.99]';

    const variants: Record<string, string> = {
      default:
        'bg-brand-600 text-white shadow-md shadow-brand-600/20 hover:bg-brand-700 active:bg-brand-800',
      primary:
        'bg-brand-600 text-white shadow-md shadow-brand-600/20 hover:bg-brand-700 active:bg-brand-800',
      accent:
        'bg-accent-500 text-white shadow-md shadow-accent-500/25 hover:bg-accent-600 active:bg-accent-700',
      destructive:
        'bg-rose-600 text-white shadow-md shadow-rose-600/20 hover:bg-rose-700 active:bg-rose-800',
      outline:
        'border border-slate-200 bg-white text-slate-800 shadow-sm hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
      secondary:
        'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
      ghost:
        'hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100',
      link: 'text-brand-600 underline-offset-4 hover:underline p-0 h-auto font-semibold',
    };

    const sizes: Record<string, string> = {
      default: 'h-11 px-5 py-2.5',
      sm: 'h-9 rounded-lg px-3.5 text-xs',
      lg: 'h-12 lg:h-14 rounded-xl px-8 text-base font-bold',
      icon: 'h-10 w-10 p-0 rounded-xl',
    };

    const leadingIcon = iconLeft || icon;

    return (
      <Comp
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        ref={ref}
        disabled={disabled || isSpinnerActive}
        {...props}
      >
        {isSpinnerActive ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          leadingIcon && <span className="shrink-0">{leadingIcon}</span>
        )}
        {children && <span>{children}</span>}
        {!isSpinnerActive && iconRight && <span className="shrink-0">{iconRight}</span>}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button };
