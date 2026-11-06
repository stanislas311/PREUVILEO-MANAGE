import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
  helperText?: string;
  prefixIcon?: React.ReactNode;
  suffix?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type,
      label,
      error,
      helper,
      helperText,
      prefixIcon,
      suffix,
      id,
      ...props
    },
    ref
  ) => {
    const inputId =
      id || (label ? `input-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}` : undefined);
    const displayedHelper = error || helper || helperText;

    return (
      <div className="flex flex-col gap-1.5 w-full text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-bold text-slate-700 dark:text-slate-300 tracking-wide uppercase"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {prefixIcon && (
            <div className="absolute left-3.5 flex items-center text-slate-400 pointer-events-none">
              {prefixIcon}
            </div>
          )}

          <input
            id={inputId}
            type={type}
            ref={ref}
            className={cn(
              'flex h-12 w-full rounded-xl border bg-slate-50/80 px-4 py-2 text-sm text-slate-900 transition-all duration-150',
              'placeholder:text-slate-400 placeholder:text-sm',
              'focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500',
              'dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900',
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/30'
                : 'border-slate-200/90 dark:border-slate-800',
              prefixIcon ? 'pl-11' : '',
              suffix ? 'pr-11' : '',
              'disabled:cursor-not-allowed disabled:opacity-50',
              className
            )}
            {...props}
          />

          {suffix && (
            <div className="absolute right-3.5 flex items-center text-slate-400">
              {suffix}
            </div>
          )}
        </div>

        {displayedHelper && (
          <span
            className={cn(
              'text-xs font-medium transition-all',
              error ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            {displayedHelper}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input };
