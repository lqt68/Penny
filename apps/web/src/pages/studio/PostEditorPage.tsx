import { formatMoney, type MediaDto, type PostDto, type TierDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { JSONContent } from '@tiptap/react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { MediaUploader } from '@/components/MediaUploader';
import { RichTextEditor } from '@/components/RichText';
import { Button, Card, EmptyState, Field, Input, PageLoader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { uploadFile } from '@/lib/upload';

/** Створення та редагування публікації з WYSIWYG-редактором і медіа (вимоги 4, 5, 8). */
export function PostEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const existing = useQuery({ queryKey: ['post', id], queryFn: () => api.get<PostDto>(`/posts/${id}`), enabled: !!id });
  const tiers = useQuery({ queryKey: ['tiers', 'mine'], queryFn: () => api.get<TierDto[]>('/tiers/mine') });

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [minTierId, setMinTierId] = useState<string | null>(null);
  const [content, setContent] = useState<JSONContent | null>(id ? null : { type: 'doc', content: [] });
  const [media, setMedia] = useState<MediaDto[]>([]);
  const imageInput = useRef<HTMLInputElement>(null);
  const imageResolver = useRef<((url: string | null) => void) | null>(null);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setTitle(p.title);
    setExcerpt(p.excerpt);
    setMinTierId(p.requiredTier?.id ?? null);
    setContent((p.content as JSONContent) ?? { type: 'doc', content: [] });
    setMedia(p.media);
  }, [existing.data]);

  const save = useMutation({
    mutationFn: () => {
      const body = { title, excerpt, minTierId, content, mediaIds: media.map((m) => m.id) };
      return id ? api.patch<PostDto>(`/posts/${id}`, body) : api.post<PostDto>('/posts', body);
    },
    onSuccess: (p) => {
      toast.success(id ? 'Зміни збережено' : 'Публікацію опубліковано');
      qc.invalidateQueries({ queryKey: ['posts'] });
      qc.setQueryData(['post', p.id], p);
      navigate(`/p/${p.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // Кнопка «Зображення» у редакторі: обрати файл → завантажити з прогресом у toast → вставити URL
  const requestImage = () =>
    new Promise<string | null>((resolve) => {
      imageResolver.current = resolve;
      imageInput.current?.click();
    });
  async function onImagePicked(file?: File) {
    const resolve = imageResolver.current;
    imageResolver.current = null;
    if (!file || !resolve) return resolve?.(null);
    const t = toast.loading('Завантаження зображення… 0%');
    try {
      const m = await uploadFile(file, (p) => toast.loading(`Завантаження зображення… ${p}%`, { id: t }));
      toast.success('Зображення додано', { id: t });
      resolve(m.url);
    } catch (e) {
      toast.error(errorMessage(e), { id: t });
      resolve(null);
    }
  }

  if (id && existing.isLoading) return <PageLoader />;
  if (id && !existing.data) return <EmptyState title="Публікацію не знайдено" />;
  if (existing.data && existing.data.author.id !== user?.id) return <EmptyState title="Це публікація іншого автора" text="Редагувати можна лише власні публікації." />;

  // Архівованого рівня немає у списку, але публікація досі може бути закрита ним
  const archivedTier = tiers.data && existing.data?.requiredTier && !tiers.data.some((t) => t.id === existing.data.requiredTier!.id) ? existing.data.requiredTier : null;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{id ? 'Редагування публікації' : 'Нова публікація'}</h1>
      <Card className="space-y-4">
        <Field label="Заголовок"><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Про що ця публікація?" /></Field>
        <Field label="Короткий опис" hint="Видно всім, навіть без підписки — працює як тизер за paywall'ом">
          <Input value={excerpt} onChange={(e) => setExcerpt(e.target.value)} maxLength={300} />
        </Field>
        <Field label="Хто може переглядати">
          <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm" value={minTierId ?? ''} onChange={(e) => setMinTierId(e.target.value || null)}>
            <option value="">Усі (безкоштовно)</option>
            {tiers.data?.map((t) => (
              <option key={t.id} value={t.id}>Від рівня «{t.name}» ({formatMoney(t.priceCents, t.currency)})</option>
            ))}
            {archivedTier && <option value={archivedTier.id}>Від рівня «{archivedTier.name}» (архівний)</option>}
          </select>
        </Field>
        <div className="space-y-1">
          <span className="text-sm font-medium text-slate-700">Текст</span>
          {content && <RichTextEditor value={content} onChange={setContent} onRequestImage={requestImage} />}
          <input ref={imageInput} type="file" accept="image/*" hidden onChange={(e) => { onImagePicked(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <div className="space-y-1">
          <span className="text-sm font-medium text-slate-700">Медіафайли (зображення, відео)</span>
          <MediaUploader media={media} onChange={setMedia} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => navigate(-1)}>Скасувати</Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!title.trim()}>{id ? 'Зберегти' : 'Опублікувати'}</Button>
        </div>
      </Card>
    </div>
  );
}
