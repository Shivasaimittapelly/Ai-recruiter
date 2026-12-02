'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';
import { clsx } from 'clsx';

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, label, description, id, disabled, checked, onChange, ...props }, ref) => {
    const switchId = id || `switch-${Math.random().toString(36).substr(2, 9)}`;

    return (
      <div className={clsx('flex items-start gap-3', className)}>
        <div className="relative flex items-center">
          <input
            ref={ref}
            type="checkbox"
            id={switchId}
            role="switch"
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            className={clsx(
              'peer h-5 w-5 appearance-none rounded-full border-2 transition-colors',
              'bg-gray-200 border-gray-300 dark:bg-gray-700 dark:border-gray-600',
              'checked:bg-blue-600 checked:border-blue-600',
              'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'after:content-[""] after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform',
              'peer-checked:after:translate-x-full'
            )}
            {...props}
          />
        </div>
        {(label || description) && (
          <div className="pt-1 min-w-0">
            {label && (
              <label htmlFor={switchId} className="text-sm font-medium text-gray-900 dark:text-white">
                {label}
              </label>
            )}
            {description && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Switch.displayName = 'Switch';