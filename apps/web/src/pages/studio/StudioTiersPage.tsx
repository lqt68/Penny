import { formatMoney, type TierDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Card, ConfirmModal, EmptyState, Field, Input, Modal, PageLoader, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

interface Draft {
  id?: string;
  name: string;
  description: string;
  price: string;
  perks: string;
}

const empty: Draft = { name: '', description: '', price: '100', perks: '' };

/** Керування рівнями підписки: назва, вартість, перелік переваг (вимога 7). */
export function StudioTiersPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['tiers', 'mine'], queryFn: () => api.get<TierDto[]>('/tiers/mine') });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<TierDto | null>(null);

  const save = useMutation({
    mutationFn: (d: Draft) => {
      const body = {
        name: d.name,
        description: d.description,
        priceCents: Math.round(Number(d.price.replace(',', '.')) * 100),
        perks: d.perks.split('\n').map((s) => s.trim()).filter(Boolean),
      };
      return d.id ? api.patch<TierDto>(`/tiers/${d.id}`, body) : api.post<TierDto>('/tiers', body);
    },
    onSuccess: () => {
      toast.success('Рівень збережено');
      qc.invalidateQueries({ queryKey: ['tiers'] });
      qc.invalidateQueries({ queryKey: ['creator'] });
      setDraft(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del<{ archived: boolean }>(`/tiers/${id}`),
    onSuccess: (r) => {
      toast.success(r.archived ? 'Рівень архівовано: він уже використовується' : 'Рівень видалено');
      qc.invalidateQueries({ queryKey: ['tiers'] });
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageLoader />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Рівні підписки</h1>
        <Button onClick={() => setDraft(empty)}><Plus className="size-4" /> Новий рівень</Button>
      </div>
      {!data?.length ? (
        <EmptyState title="Рівнів ще немає" text="Створіть хоча б один рівень, щоб підписники могли вас підтримати." action={<Button onClick={() => setDraft(empty)}>Створити рівень</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((t) => (
            <Card key={t.id} className="flex flex-col">
              <div className="flex items-start justify-between">
                <h3 className="text-lg font-bold">{t.name}</h3>
                <span className="flex items-center gap-1 text-sm text-slate-500"><Users className="size-4" /> {t.subscriberCount ?? 0}</span>
              </div>
              <p className="text-xl font-extrabold text-brand-600">{formatMoney(t.priceCents, t.currency)}<span className="text-sm font-normal text-slate-500"> / міс</span></p>
              {t.description && <p className="mt-1 text-sm text-slate-600">{t.description}</p>}
              <ul className="mt-2 flex-1 list-disc pl-5 text-sm">{t.perks.map((p) => <li key={p}>{p}</li>)}</ul>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setDraft({ id: t.id, name: t.name, description: t.description, price: String(t.priceCents / 100), perks: t.perks.join('\n') })}>
                  <Pencil className="size-4" /> Змінити
                </Button>
                <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setToDelete(t)}><Trash2 className="size-4" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Редагувати рівень' : 'Новий рівень'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDraft(null)}>Скасувати</Button>
            <Button onClick={() => draft && save.mutate(draft)} loading={save.isPending} disabled={!draft?.name.trim()}>Зберегти</Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            <Field label="Назва"><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={60} /></Field>
            <Field label="Ціна на місяць, грн"><Input type="number" min={1} step="1" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} /></Field>
            <Field label="Опис"><Textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <Field label="Переваги" hint="Кожна перевага з нового рядка">
              <Textarea rows={4} value={draft.perks} onChange={(e) => setDraft({ ...draft, perks: e.target.value })} placeholder={'Ранній доступ до відео\nЗакритий чат'} />
            </Field>
          </div>
        )}
      </Modal>
      <ConfirmModal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
        danger
        title="Видалити рівень?"
        confirmText="Видалити"
        text="Якщо рівень уже має підписників, платежі, публікації або трансляції, його буде архівовано: нові підписки стануть недоступні, а платний контент залишиться закритим."
      />
    </div>
  );
}
