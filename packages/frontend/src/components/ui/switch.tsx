'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * On/off switch (role="switch"): a 44px tap area around a 40 x 24 track. Use for settings that take effect at once or
 * on save; use a checkbox for choices inside a form.
 */
export const Switch = React.forwardRef<HTMLButtonElement, {
  checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; id?: string; className?: string; 'aria-label'?: string; 'aria-describedby'?: string;
}>(({ checked, onCheckedChange, disabled, className, ...rest }, ref) => (
  <button
    ref={ref} type="button" role="switch" aria-checked={checked} disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className={cn('group inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50', className)}
    {...rest}
  >
    <span className={cn('relative h-6 w-10 rounded-full transition-colors duration-200', checked ? 'bg-primary' : 'bg-input/60')}>
      <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none', checked && 'translate-x-4')} />
    </span>
  </button>
));
Switch.displayName = 'Switch';
