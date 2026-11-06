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
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50 select-none tracking-normal';

    const variants: Record<string, string> = {
      default:
        'bg-[#0071D7] text-white shadow-xs hover:bg-[#0062C0] active:bg-[#004DA0]',
      primary:
        'bg-[#0071D7] text-white shadow-xs hover:bg-[#0062C0] active:bg-[#004DA0]',
      accent:
        'bg-[#FC5A0F] text-white shadow-xs hover:bg-[#E9351C] active:bg-[#C42010]',
      destructive:
        'bg-red-600 text-white shadow-xs hover:bg-red-700 active:bg-red-800',
      outline:
        'border border-slate-200 bg-white text-slate-800 shadow-xs hover:bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
      secondary:
        'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
      ghost:
        'hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100',
      link: 'text-[#0071D7] underline-offset-4 hover:underline p-0 h-auto font-medium',
    };

    const sizes: Record<string, string> = {
      default: 'h-10 px-4 py-2',
      sm: 'h-8 rounded-md px-3 text-xs',
      lg: 'h-11 rounded-lg px-6 text-sm font-medium',
      icon: 'h-9 w-9 p-0 rounded-lg',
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
