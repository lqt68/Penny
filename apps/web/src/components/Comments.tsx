import type { CommentDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/utils';
import { Avatar, Button, Spinner, Textarea } from './ui';

/** Текстові коментарі до доступних публікацій (вимога 13). */
export function Comments({ postId, postAuthorId }: { postId: string; postAuthorId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['comments', postId], queryFn: () => api.get<CommentDto[]>(`/posts/${postId}/comments`) });

  // Разом зі списком оновлюємо й лічильник коментарів у картках публікації
  const refresh = () => {
    for (const queryKey of [['comments', postId], ['post', postId], ['posts'], ['feed']]) qc.invalidateQueries({ queryKey });
  };

  const add = useMutation({
    mutationFn: () => api.post<CommentDto>(`/posts/${postId}/comments`, { body }),
    onSuccess: () => {
      setBody('');
      refresh();
      toast.success('Коментар додано');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/comments/${id}`),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section id="comments" className="scroll-mt-20 space-y-4">
      <h2 className="text-lg font-semibold">Коментарі {data ? `(${data.length})` : ''}</h2>
      {user ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate();
          }}
        >
          <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Напишіть коментар…" maxLength={2000} />
          <div className="flex justify-end">
            <Button type="submit" loading={add.isPending} disabled={!body.trim()}>
              Надіслати
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-slate-500">
          <Link to="/login" className="text-brand-600 underline">Увійдіть</Link>, щоб коментувати.
        </p>
      )}
      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="space-y-3">
          {data?.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar src={c.author.avatarUrl} name={c.author.displayName} size={32} />
              <div className="flex-1 rounded-xl bg-slate-100 px-3 py-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">{c.author.displayName}</span>
                  <span className="text-xs text-slate-500">{formatDate(c.createdAt, true)}</span>
                  {user && (user.id === c.author.id || user.id === postAuthorId) && (
                    <button className="ml-auto text-slate-400 hover:text-red-600" onClick={() => remove.mutate(c.id)} aria-label="Видалити">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
