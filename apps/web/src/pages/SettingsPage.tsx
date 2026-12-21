import { updateProfileSchema, type CategoryDto, type ExternalLink, type MeDto } from '@penny/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Camera, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, Button, Card, Field, Input, PageLoader, ProgressBar, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { uploadFile } from '@/lib/upload';

/** Редагування профілю: аватар, обкладинка, біографія, посилання (вимога 3). */
export function SettingsPage() {
  const { user, reload } = useAuth();
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => api.get<CategoryDto[]>('/categories'), staleTime: Infinity });
  const [form, setForm] = useState<MeDto | null>(null);
  const [progress, setProgress] = useState<{ field: 'avatarUrl' | 'coverUrl'; value: number } | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user && !form) setForm(user);
  }, [user, form]);

  const save = useMutation({
    mutationFn: () => {
      const body = updateProfileSchema.parse({
        displayName: form!.displayName,
        username: form!.username,
        bio: form!.bio,
        avatarUrl: form!.avatarUrl,
        coverUrl: form!.coverUrl,
        links: form!.links.filter((l) => l.label && l.url),
        categorySlug: form!.category?.slug ?? null,
        isCreator: form!.isCreator,
      });
      return api.patch<MeDto>('/users/me', body);
    },
    onSuccess: async () => {
      await reload();
      toast.success('Профіль оновлено');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!form) return <PageLoader />;
  const set = (patch: Partial<MeDto>) => setForm({ ...form, ...patch });
  const setLink = (i: number, patch: Partial<ExternalLink>) => set({ links: form.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  async function upload(file: File, field: 'avatarUrl' | 'coverUrl') {
    setProgress({ field, value: 0 });
    try {
      const m = await uploadFile(file, (value) => setProgress({ field, value }));
      set({ [field]: m.url });
      toast.success('Зображення завантажено — натисніть «Зберегти»');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Налаштування профілю</h1>
      <Card className="space-y-5">
        <div
          className="relative h-32 overflow-hidden rounded-lg bg-gradient-to-r from-brand-500 to-amber-400"
          style={form.coverUrl ? { background: `url(${form.coverUrl}) center/cover` } : undefined}
        >
          <Button size="sm" variant="outline" className="absolute right-2 top-2" onClick={() => coverInput.current?.click()}>
            <Camera className="size-4" /> Обкладинка
          </Button>
          <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], 'coverUrl')} />
        </div>
        <div className="flex items-center gap-4">
          <button className="relative" onClick={() => avatarInput.current?.click()} title="Змінити аватар">
            <Avatar src={form.avatarUrl} name={form.displayName} size={80} />
            <span className="absolute bottom-0 right-0 rounded-full bg-slate-900 p-1.5 text-white"><Camera className="size-3" /></span>
          </button>
          <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], 'avatarUrl')} />
          <div className="flex-1">
            {progress ? (
              <div className="space-y-1 text-sm">
                <span>Завантаження… {progress.value}%</span>
                <ProgressBar value={progress.value} />
              </div>
            ) : (
              <p className="text-sm text-slate-500">JPG, PNG або WebP, до 15 МБ</p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ім'я"><Input value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} /></Field>
          <Field label="Нікнейм"><Input value={form.username} onChange={(e) => set({ username: e.target.value.toLowerCase() })} /></Field>
        </div>
        <Field label="Біографія"><Textarea rows={4} value={form.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={2000} /></Field>
        <Field label="Категорія">
          <select
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
            value={form.category?.slug ?? ''}
            onChange={(e) => set({ category: categories.data?.find((c) => c.slug === e.target.value) ?? null })}
          >
            <option value="">Без категорії</option>
            {categories.data?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </Field>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Посилання на зовнішні ресурси</p>
          {form.links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Input className="w-1/3" placeholder="Назва" value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} />
              <Input placeholder="https://…" value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} />
              <button className="p-2 text-slate-400 hover:text-red-600" onClick={() => set({ links: form.links.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>
            </div>
          ))}
          {form.links.length < 10 && (
            <Button variant="outline" size="sm" onClick={() => set({ links: [...form.links, { label: '', url: '' }] })}><Plus className="size-4" /> Додати посилання</Button>
          )}
        </div>

        <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={form.isCreator} onChange={(e) => set({ isCreator: e.target.checked })} />
          <span>
            <b>Я автор</b> — показувати мою сторінку в пошуку. Той самий акаунт залишається і підписником.
          </span>
        </label>

        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} loading={save.isPending}>Зберегти</Button>
        </div>
      </Card>
    </div>
  );
}
