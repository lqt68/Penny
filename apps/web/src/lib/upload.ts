import type { MediaDto } from '@penny/shared';
import { api } from './api';

/**
 * Завантаження файлу з прогресом (вимога 5):
 * отримуємо presigned URL → PUT напряму в сховище через XHR (є onprogress) → підтверджуємо на сервері.
 */
export async function uploadFile(file: File, onProgress: (percent: number) => void): Promise<MediaDto> {
  const { uploadUrl, media } = await api.post<{ uploadUrl: string; media: MediaDto }>('/media/presign', {
    filename: file.name,
    contentType: file.type,
    size: file.size,
  });

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Помилка завантаження (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Мережева помилка під час завантаження'));
    xhr.send(file);
  });

  return api.post<MediaDto>(`/media/${media.id}/complete`);
}
