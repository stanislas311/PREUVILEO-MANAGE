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
            className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {prefixIcon && (
            <div className="absolute left-3 flex items-center text-slate-400 pointer-events-none">
              {prefixIcon}
            </div>
          )}

          <input
            id={inputId}
            type={type}
            ref={ref}
            className={cn(
              'flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors',
              'placeholder:text-slate-400 placeholder:text-sm',
              'focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500',
              'dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500',
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20 bg-red-50/20'
                : 'border-slate-200 dark:border-slate-800',
              prefixIcon ? 'pl-9' : '',
              suffix ? 'pr-9' : '',
              'disabled:cursor-not-allowed disabled:opacity-50',
              className
            )}
            {...props}
          />

          {suffix && (
            <div className="absolute right-3 flex items-center text-slate-400">
              {suffix}
            </div>
          )}
        </div>

        {displayedHelper && (
          <span
            className={cn(
              'text-[13px] transition-colors',
              error ? 'text-red-600 dark:text-red-400 font-medium' : 'text-slate-500 dark:text-slate-400 font-normal'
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
