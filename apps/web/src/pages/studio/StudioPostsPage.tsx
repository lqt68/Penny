import type { PostDto } from '@penny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Badge, Button, Card, ConfirmModal, EmptyState, PageLoader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCreatorPosts } from '@/lib/useCreatorPosts';
import { formatDate } from '@/lib/utils';

export function StudioPostsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [toDelete, setToDelete] = useState<PostDto | null>(null);
  const { posts, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useCreatorPosts(user!.id);
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/posts/${id}`),
    onSuccess: () => {
      toast.success('Публікацію видалено');
      qc.invalidateQueries({ queryKey: ['posts'] });
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageLoader />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Публікації</h1>
        <Link to="/studio/posts/new"><Button><Plus className="size-4" /> Нова</Button></Link>
      </div>
      {!posts.length ? (
        <EmptyState title="Ще немає публікацій" action={<Link to="/studio/posts/new"><Button>Створити першу</Button></Link>} />
      ) : (
        <Card className="p-0! divide-y divide-slate-100">
          {posts.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/p/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
                <p className="text-xs text-slate-500">{formatDate(p.publishedAt)} · {p.commentCount} коментарів</p>
              </div>
              <Badge>{p.requiredTier ? <><Lock className="size-3" /> {p.requiredTier.name}</> : 'Для всіх'}</Badge>
              <Link to={`/studio/posts/${p.id}/edit`} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Редагувати"><Pencil className="size-4" /></Link>
              <button className="rounded p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" onClick={() => setToDelete(p)} title="Видалити"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </Card>
      )}
      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => fetchNextPage()} loading={isFetchingNextPage}>Показати ще</Button>
        </div>
      )}
      <ConfirmModal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
        danger
        title="Видалити публікацію?"
        confirmText="Видалити"
        text={<>«{toDelete?.title}» буде видалено разом з коментарями. Цю дію не можна скасувати.</>}
      />
    </div>
  );
}
