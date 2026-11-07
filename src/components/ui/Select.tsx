import * as React from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helper?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, options, error, helper, id, ...props }, ref) => {
    const selectId =
      id || (label ? `select-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}` : undefined);
    const displayedHelper = error || helper;

    return (
      <div className="flex flex-col gap-1.5 w-full text-left">
        {label && (
          <label
            htmlFor={selectId}
            className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            id={selectId}
            ref={ref}
            className={cn(
              'flex h-10 w-full appearance-none rounded-lg border bg-white px-3 py-2 pr-9 text-sm text-slate-900 transition-colors',
              'focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500',
              'dark:bg-slate-900 dark:text-slate-100',
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20 bg-red-50/20'
                : 'border-slate-200 dark:border-slate-800',
              'disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
              className
            )}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 h-4 w-4 text-slate-400 pointer-events-none" />
        </div>

        {displayedHelper && (
          <span
            className={cn(
              'text-[13px] transition-colors',
              error
                ? 'text-red-600 dark:text-red-400 font-medium'
                : 'text-slate-500 dark:text-slate-400 font-normal'
            )}
          >
            {displayedHelper}
          </span>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';
