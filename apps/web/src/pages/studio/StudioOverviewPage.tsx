import { formatMoney, type CreatorStatsDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Button, Card, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Статистика доходів автора (вимога 10). */
export function StudioOverviewPage() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ['stats', 'creator'], queryFn: () => api.get<CreatorStatsDto>('/stats/creator') });
  if (isLoading || !data) return <PageLoader />;
  const max = Math.max(1, ...data.revenueByMonth.map((r) => r.amountCents));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Огляд</h1>
        <div className="flex gap-2">
          <Link to={`/c/${user?.username}`}><Button variant="outline" size="sm">Моя сторінка</Button></Link>
          <Link to="/studio/posts/new"><Button size="sm">Нова публікація</Button></Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Активні підписники" value={String(data.activeSubscribers)} />
        <Stat label="Щомісячний дохід" value={formatMoney(data.monthlyRecurringCents, data.currency)} />
        <Stat label="Отримано загалом" value={formatMoney(data.totalRevenueCents, data.currency)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Дохід за місяцями</h2>
          {data.revenueByMonth.length === 0 ? (
            <p className="text-sm text-slate-500">Надходжень ще не було.</p>
          ) : (
            <div className="flex h-48 items-end gap-2">
              {data.revenueByMonth.map((r) => (
                <div key={r.month} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] text-slate-500">{formatMoney(r.amountCents, data.currency)}</span>
                  <div className="w-full max-w-12 rounded-t bg-brand-500" style={{ height: `${(r.amountCents / max) * 100}%`, minHeight: 4 }} />
                  <span className="text-xs text-slate-500">{r.month.slice(5)}.{r.month.slice(2, 4)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Підписники за рівнями</h2>
          {data.subscribersByTier.length === 0 ? (
            <p className="text-sm text-slate-500">
              Створіть <Link to="/studio/tiers" className="text-brand-600 underline">рівні підписки</Link>, щоб отримувати підтримку.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.subscribersByTier.map((t) => (
                <li key={t.tierId} className="flex justify-between text-sm">
                  <span>{t.tierName}</span>
                  <span className="font-semibold">{t.count}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/transactions" className="mt-4 inline-block text-sm text-brand-600 hover:underline">Усі надходження →</Link>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </Card>
  );
}
