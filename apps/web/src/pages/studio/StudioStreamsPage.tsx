import { formatMoney, type StreamDto, type TierDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Radio } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageLoader, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';

const STATUS: Record<StreamDto['status'], string> = { SCHEDULED: 'Заплановано', LIVE: 'В ефірі', ENDED: 'Завершено' };

/** Трансляції автора (вимога 6) з обмеженням доступу за рівнем (вимога 8). */
export function StudioStreamsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ['streams', 'mine'], queryFn: () => api.get<StreamDto[]>('/streams/mine') });
  const tiers = useQuery({ queryKey: ['tiers', 'mine'], queryFn: () => api.get<TierDto[]>('/tiers/mine') });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', minTierId: '' });

  const create = useMutation({
    mutationFn: () => api.post<StreamDto>('/streams', { ...form, minTierId: form.minTierId || null }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ['streams'] });
      toast.success('Трансляцію створено');
      navigate(`/live/${s.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageLoader />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Трансляції</h1>
        <Button onClick={() => setOpen(true)}><Plus className="size-4" /> Нова трансляція</Button>
      </div>
      {!data?.length ? (
        <EmptyState title="Трансляцій ще не було" text="Створіть трансляцію, увімкніть камеру і спілкуйтеся з підписниками в чаті." />
      ) : (
        <Card className="p-0! divide-y divide-slate-100">
          {data.map((s) => (
            <Link key={s.id} to={`/live/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
              <Radio className={s.status === 'LIVE' ? 'size-5 text-red-500' : 'size-5 text-slate-400'} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.title}</p>
                <p className="text-xs text-slate-500">{s.startedAt ? formatDate(s.startedAt, true) : 'Ще не розпочато'}</p>
              </div>
              {s.requiredTier && <Badge>{s.requiredTier.name}</Badge>}
              <Badge className={s.status === 'LIVE' ? 'bg-red-100 text-red-700' : ''}>{STATUS[s.status]}</Badge>
            </Link>
          ))}
        </Card>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Нова трансляція"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Скасувати</Button>
            <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!form.title.trim()}>Створити</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Назва"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={140} /></Field>
          <Field label="Опис"><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Доступ">
            <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm" value={form.minTierId} onChange={(e) => setForm({ ...form, minTierId: e.target.value })}>
              <option value="">Для всіх</option>
              {tiers.data?.map((t) => <option key={t.id} value={t.id}>Від рівня «{t.name}» ({formatMoney(t.priceCents, t.currency)})</option>)}
            </select>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
