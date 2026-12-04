'use client';
import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from './modal';

/**
 * A delete button that always asks first. Pass `onConfirm={() => mutation.mutateAsync(id)}`: the dialog stays open until the
 * request settles and its button is disabled meanwhile, so a double click can't send the delete twice.
 */
export function ConfirmDeleteButton({ label, title, description, confirmLabel = 'Delete', loading, onConfirm, children, variant = 'ghost', size = 'icon', disabled }: {
  label: string; title: string; description: string; confirmLabel?: string; loading?: boolean; onConfirm: () => unknown;
  children?: React.ReactNode; variant?: 'ghost' | 'outline' | 'destructive'; size?: 'icon' | 'sm' | 'default'; disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button type="button" size={size} variant={variant} aria-label={label} disabled={disabled || loading} onClick={() => setOpen(true)}>
        {children ?? <Trash2 className="h-4 w-4" />}
      </Button>
      <ConfirmModal
        open={open} onOpenChange={(o) => !loading && setOpen(o)} title={title} description={description} confirmLabel={confirmLabel} destructive loading={loading}
        onConfirm={async () => {
          try { await onConfirm(); } catch { /* the mutation already shows its error */ } finally { setOpen(false); }
        }}
      />
    </>
  );
}
