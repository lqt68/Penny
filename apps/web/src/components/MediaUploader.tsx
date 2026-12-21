import { ALLOWED_MIME, type MediaDto } from '@penny/shared';
import { CheckCircle2, Film, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/api';
import { uploadFile } from '@/lib/upload';
import { formatBytes } from '@/lib/utils';
import { Button, ProgressBar } from './ui';

interface UploadItem {
  key: string;
  name: string;
  size: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

const ACCEPT = [...ALLOWED_MIME.IMAGE, ...ALLOWED_MIME.VIDEO].join(',');

/** Завантаження зображень і відео зі статусом та прогресом для кожного файлу (вимога 5). */
export function MediaUploader({ media, onChange }: { media: MediaDto[]; onChange: (m: MediaDto[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const patch = (key: string, p: Partial<UploadItem>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    const added: MediaDto[] = [];
    await Promise.all(
      [...files].map(async (file) => {
        const key = `${file.name}-${Date.now()}-${Math.random()}`;
        setUploads((u) => [...u, { key, name: file.name, size: file.size, progress: 0, status: 'uploading' }]);
        try {
          const m = await uploadFile(file, (progress) => patch(key, { progress }));
          added.push(m);
          patch(key, { status: 'done', progress: 100 });
        } catch (e) {
          patch(key, { status: 'error', error: errorMessage(e) });
          toast.error(`${file.name}: ${errorMessage(e)}`);
        }
      }),
    );
    if (added.length) {
      onChange([...media, ...added]);
      toast.success(`Завантажено файлів: ${added.length}`);
    }
    setTimeout(() => setUploads((u) => u.filter((x) => x.status === 'uploading')), 2500);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center"
      >
        <Upload className="size-6 text-slate-400" />
        <p className="text-sm text-slate-600">Перетягніть зображення або відео сюди</p>
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          Обрати файли
        </Button>
        <input ref={input} type="file" multiple accept={ACCEPT} hidden onChange={(e) => handleFiles(e.target.files)} />
      </div>

      {uploads.map((u) => (
        <div key={u.key} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <div className="mb-1 flex justify-between gap-2">
            <span className="truncate">{u.name}</span>
            <span className="shrink-0 text-slate-500">
              {u.status === 'uploading' && `${u.progress}% · ${formatBytes(u.size)}`}
              {u.status === 'done' && <CheckCircle2 className="size-4 text-green-600" />}
              {u.status === 'error' && <span className="text-red-600">помилка</span>}
            </span>
          </div>
          <ProgressBar value={u.progress} />
        </div>
      ))}

      {media.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {media.map((m) => (
            <div key={m.id} className="group relative aspect-square overflow-hidden rounded-lg bg-slate-100">
              {m.kind === 'IMAGE' ? (
                <img src={m.url} className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center"><Film className="size-8 text-slate-400" /></div>
              )}
              <button
                type="button"
                onClick={() => onChange(media.filter((x) => x.id !== m.id))}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 group-hover:opacity-100"
                aria-label="Прибрати"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MediaGallery({ media }: { media: MediaDto[] }) {
  if (!media.length) return null;
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {media.map((m) =>
        m.kind === 'IMAGE' ? (
          <img key={m.id} src={m.url} className="w-full rounded-lg object-cover" loading="lazy" />
        ) : (
          <video key={m.id} src={m.url} controls className="w-full rounded-lg bg-black" preload="metadata" />
        ),
      )}
    </div>
  );
}
