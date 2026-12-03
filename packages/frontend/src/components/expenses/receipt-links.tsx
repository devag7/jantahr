'use client';
import { DownloadButton } from '@/components/common/download-button';
import { expensesService } from '@/services/expenses/expenses.service';
import type { ExpenseItem } from '@/types/expenses';

/** One "Receipt" link per claim line that has one, so approvers and the claimant can open what was attached. */
export function ReceiptLinks({ items }: { items: ExpenseItem[] }) {
  const withReceipt = items.filter((i) => i.receiptUrl);
  if (!withReceipt.length) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {withReceipt.map((i, n) => (
        <DownloadButton key={i.id ?? n} variant="ghost" size="sm" className="h-7 px-2 text-fine" onDownload={() => expensesService.downloadReceipt(i.receiptUrl!)}>
          {withReceipt.length > 1 ? `Receipt ${n + 1}` : 'Receipt'}
        </DownloadButton>
      ))}
    </div>
  );
}
