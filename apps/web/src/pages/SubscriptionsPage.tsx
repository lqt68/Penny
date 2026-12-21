import { formatMoney, type SubscriptionDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Avatar, Badge, Button, Card, ConfirmModal, EmptyState, PageLoader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';

/** Керування підписками: змінити рівень або скасувати (вимога 9). */
export function SubscriptionsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['subscriptions'], queryFn: () => api.get<SubscriptionDto[]>('/subscriptions/mine') });
  const [toCancel, setToCancel] = useState<SubscriptionDto | null>(null);
  const cancel = useMutation({
    mutationFn: (id: string) => api.post<SubscriptionDto>(`/subscriptions/${id}/cancel`),
    onSuccess: (s) => {
      toast.success(`Підписку скасовано. Доступ збережеться до ${formatDate(s.currentPeriodEnd)}.`);
      qc.invalidateQueries();
      setToCancel(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageLoader />;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Мої підписки</h1>
        <Link to="/transactions" className="text-sm text-brand-600 hover:underline">Історія платежів</Link>
      </div>
      {!data?.length ? (
        <EmptyState title="Ви ще нікого не підтримуєте" action={<Link to="/explore"><Button>Знайти авторів</Button></Link>} />
      ) : (
        data.map((s) => (
          <Card key={s.id} className="flex flex-wrap items-center gap-4">
            <Link to={`/c/${s.creator.username}`}><Avatar src={s.creator.avatarUrl} name={s.creator.displayName} size={48} /></Link>
            <div className="min-w-0 flex-1">
              <Link to={`/c/${s.creator.username}`} className="font-semibold hover:underline">{s.creator.displayName}</Link>
              <p className="text-sm text-slate-600">
                «{s.tier.name}» · {formatMoney(s.tier.priceCents, s.tier.currency)}/міс
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {s.status !== 'ACTIVE'
                  ? `Завершено`
                  : s.cancelAtPeriodEnd
                    ? `Скасовано, доступ до ${formatDate(s.currentPeriodEnd)}`
                    : `Наступне списання ${formatDate(s.currentPeriodEnd)}`}
              </p>
            </div>
            <Badge className={s.status === 'ACTIVE' && !s.cancelAtPeriodEnd ? 'bg-green-100 text-green-800' : ''}>
              {s.status === 'ACTIVE' ? (s.cancelAtPeriodEnd ? 'Скасовується' : 'Активна') : s.status === 'CANCELED' ? 'Скасована' : 'Закінчилась'}
            </Badge>
            <div className="flex w-full gap-2 sm:w-auto">
              <Link to={`/c/${s.creator.username}#tiers`}><Button variant="outline" size="sm">{s.status === 'ACTIVE' ? 'Змінити рівень' : 'Поновити'}</Button></Link>
              {s.status === 'ACTIVE' && !s.cancelAtPeriodEnd && (
                <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setToCancel(s)}>Скасувати</Button>
              )}
            </div>
          </Card>
        ))
      )}
      <ConfirmModal
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={() => toCancel && cancel.mutate(toCancel.id)}
        loading={cancel.isPending}
        danger
        title="Скасувати підписку?"
        confirmText="Так, скасувати"
        text={toCancel && <>Регулярні платежі для «{toCancel.creator.displayName}» припиняться. Доступ до контенту залишиться до {formatDate(toCancel.currentPeriodEnd)}.</>}
      />
    </div>
  );
}
