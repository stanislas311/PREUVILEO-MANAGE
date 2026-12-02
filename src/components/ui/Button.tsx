import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'> {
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
      type = 'button',
      onClick,
      ...props
    },
    ref
  ) => {
    const reduce = useReducedMotion();
    const isSpinnerActive = loading || isLoading;
    const isDisabled = Boolean(disabled || isSpinnerActive);

    const baseStyles =
      'group relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-[13px] font-medium transition-[colors,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071D7]/25 disabled:pointer-events-none disabled:opacity-50 select-none';

    const variants: Record<string, string> = {
      default:
        'bg-[#0071D7] text-white shadow-sm hover:bg-[#0062C0] hover:shadow-md active:bg-[#004DA0]',
      primary:
        'bg-[#0071D7] text-white shadow-sm hover:bg-[#0062C0] hover:shadow-md active:bg-[#004DA0]',
      accent:
        'bg-[#FC5A0F] text-white shadow-sm hover:bg-[#E94E0A] hover:shadow-md active:bg-[#D04509]',
      destructive: 'bg-red-500 text-white hover:bg-red-600',
      outline:
        'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
      secondary:
        'bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
      ghost:
        'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
      link: 'text-[#0071D7] underline-offset-4 hover:underline p-0 h-auto',
    };

    const sizes: Record<string, string> = {
      default: 'h-9 px-3.5',
      sm: 'h-8 px-2.5 text-[12px] rounded-lg',
      lg: 'h-10 px-5 text-[14px]',
      icon: 'h-9 w-9 p-0',
    };

    const leadingIcon = iconLeft || icon;
    const classNames = cn(baseStyles, variants[variant], sizes[size], className);

    const content = (
      <>
        {isSpinnerActive ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          leadingIcon && <span className="shrink-0">{leadingIcon}</span>
        )}
        {children && (
          <span className="relative z-[1] inline-flex items-center justify-center gap-1.5">
            {children}
          </span>
        )}
        {!isSpinnerActive && iconRight && (
          <span className="shrink-0">{iconRight}</span>
        )}
      </>
    );

    if (asChild) {
      return (
        <Slot className={classNames} ref={ref} {...props}>
          {children}
        </Slot>
      );
    }

    if (variant === 'link' || reduce) {
      return (
        <button
          ref={ref}
          type={type}
          className={cn(classNames, !reduce && 'active:scale-[0.97]')}
          disabled={isDisabled}
          onClick={onClick}
          {...props}
        >
          {content}
        </button>
      );
    }

    return (
      <motion.button
        ref={ref}
        type={type}
        className={classNames}
        disabled={isDisabled}
        onClick={onClick}
        whileHover={isDisabled ? undefined : { scale: 1.025, y: -1 }}
        whileTap={isDisabled ? undefined : { scale: 0.955 }}
        transition={{ type: 'spring', stiffness: 520, damping: 26, mass: 0.35 }}
        {...props}
      >
        {content}
      </motion.button>
    );
  }
);
Button.displayName = 'Button';

export { Button };
