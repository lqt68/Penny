import { formatMoney, type SubscriptionDto, type TierDto } from '@penny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CreditCard } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatDate } from '@/lib/utils';
import { Button, Modal } from './ui';

export interface TierStyle {
  surface?: string;
  text?: string;
  muted?: string;
  accent?: string;
  radius?: string;
}

/** Картки рівнів підписки з кнопками оформити / змінити рівень (вимоги 7, 9). */
export function TierList({
  tiers,
  creatorId,
  subscription,
  style,
}: {
  tiers: TierDto[];
  creatorId: string;
  subscription: SubscriptionDto | null;
  style?: TierStyle;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<TierDto | null>(null);
  const active = subscription && subscription.status === 'ACTIVE' ? subscription : null;
  const isOwn = user?.id === creatorId;

  if (!tiers.length) return <p style={{ color: style?.muted }} className="text-sm opacity-80">Автор ще не створив рівнів підтримки.</p>;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiers.map((t) => {
          const current = active?.tier.id === t.id;
          const label = current
            ? active?.cancelAtPeriodEnd
              ? 'Відновити'
              : 'Ваш рівень'
            : active
              ? t.priceCents > active.tier.priceCents
                ? 'Підвищити'
                : 'Перейти'
              : 'Підтримати';
          return (
            <div
              key={t.id}
              className={cn('flex flex-col border p-5', current && 'ring-2')}
              style={{
                background: style?.surface ?? '#fff',
                color: style?.text,
                borderColor: current ? style?.accent : 'rgba(127,127,127,.25)',
                borderRadius: style?.radius ?? '0.75rem',
                ['--tw-ring-color' as string]: style?.accent,
              }}
            >
              <h3 className="text-lg font-bold">{t.name}</h3>
              <p className="mt-1 text-2xl font-extrabold" style={{ color: style?.accent }}>
                {formatMoney(t.priceCents, t.currency)}
                <span className="text-sm font-normal opacity-70"> / міс</span>
              </p>
              {t.description && <p className="mt-2 text-sm opacity-80">{t.description}</p>}
              <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                {t.perks.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0" style={{ color: style?.accent }} /> {p}
                  </li>
                ))}
              </ul>
              {!isOwn && (
                <Button
                  className="mt-4 w-full"
                  style={{ background: current && !active?.cancelAtPeriodEnd ? undefined : style?.accent }}
                  variant={current && !active?.cancelAtPeriodEnd ? 'outline' : 'primary'}
                  disabled={current && !active?.cancelAtPeriodEnd}
                  onClick={() => (user ? setSelected(t) : navigate('/login'))}
                >
                  {label}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <SubscribeModal tier={selected} current={active} onClose={() => setSelected(null)} />
    </>
  );
}

/** Імітація оплати: показуємо суму, «тестову картку» і створюємо транзакцію на бекенді. */
function SubscribeModal({ tier, current, onClose }: { tier: TierDto | null; current: SubscriptionDto | null; onClose: () => void }) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.post<SubscriptionDto>('/subscriptions', { tierId: tier!.id }),
    onSuccess: (s) => {
      toast.success(`Готово! Ви підтримуєте автора на рівні «${s.tier.name}»`);
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!tier) return null;
  const isUpgrade = current && tier.priceCents > current.tier.priceCents;
  const isDowngrade = current && tier.priceCents < current.tier.priceCents;
  const isResume = current?.tier.id === tier.id;

  return (
    <Modal
      open
      onClose={onClose}
      title={isResume ? 'Відновити підписку' : current ? 'Змінити рівень' : 'Оформити підписку'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Скасувати</Button>
          <Button onClick={() => mutation.mutate()} loading={mutation.isPending}>
            <CreditCard className="size-4" /> Підтвердити
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>
          Рівень <b>«{tier.name}»</b> — {formatMoney(tier.priceCents, tier.currency)} щомісяця.
        </p>
        {isResume && <p>Підписку буде відновлено без додаткової оплати.</p>}
        {isUpgrade && <p>Ви доплатите різницю пропорційно залишку поточного періоду (до {formatDate(current!.currentPeriodEnd)}).</p>}
        {isDowngrade && <p>Новий рівень діятиме одразу, повернення коштів не передбачено.</p>}
        <div className="rounded-lg bg-slate-100 p-3 text-slate-600">
          💳 Демо-режим: оплата імітується, реальні кошти не списуються. Транзакція збережеться в історії.
        </div>
      </div>
    </Modal>
  );
}
