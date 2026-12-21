import { formatMoney, type TransactionDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge, Card, EmptyState, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

const TYPE_LABEL: Record<TransactionDto['type'], string> = { CHARGE: 'Оплата', UPGRADE: 'Підвищення', RENEWAL: 'Продовження', REFUND: 'Повернення' };

/** Історія транзакцій (вимога 10). */
export function TransactionsPage() {
  const [role, setRole] = useState<'payer' | 'creator'>('payer');
  const { data, isLoading } = useQuery({ queryKey: ['transactions', role], queryFn: () => api.get<TransactionDto[]>(`/transactions?role=${role}`) });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Платежі</h1>
      <div className="flex gap-1 rounded-lg bg-slate-200 p-1 text-sm sm:w-fit">
        {(['payer', 'creator'] as const).map((r) => (
          <button key={r} onClick={() => setRole(r)} className={cn('flex-1 rounded-md px-4 py-1.5 font-medium', role === r && 'bg-white shadow-sm')}>
            {r === 'payer' ? 'Мої платежі' : 'Надходження'}
          </button>
        ))}
      </div>
      {isLoading ? (
        <PageLoader />
      ) : !data?.length ? (
        <EmptyState title="Транзакцій ще немає" />
      ) : (
        <Card className="p-0! divide-y divide-slate-100">
          {data.map((t) => {
            const other = role === 'payer' ? t.creator : t.payer;
            return (
              <div key={t.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{other.displayName} {t.tierName && <span className="text-slate-500">· {t.tierName}</span>}</p>
                  <p className="text-xs text-slate-500">{formatDate(t.createdAt, true)}</p>
                </div>
                <Badge>{TYPE_LABEL[t.type]}</Badge>
                <span className={cn('w-28 text-right font-semibold', t.status === 'FAILED' && 'text-red-600 line-through', role === 'creator' && 'text-green-700')}>
                  {role === 'creator' ? '+' : '−'}{formatMoney(t.amountCents, t.currency)}
                </span>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
