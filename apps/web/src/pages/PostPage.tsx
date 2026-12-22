import type { PostDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { Comments } from '@/components/Comments';
import { PostCard } from '@/components/PostCard';
import { Button, EmptyState, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useScrollToHash } from '@/lib/useScrollToHash';

export function PostPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: post, isLoading } = useQuery({ queryKey: ['post', id], queryFn: () => api.get<PostDto>(`/posts/${id}`) });

  useScrollToHash(!!post);

  if (isLoading) return <PageLoader />;
  if (!post) return <EmptyState title="Публікацію не знайдено" />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="size-4" /> Назад
        </button>
        {user?.id === post.author.id && (
          <Link to={`/studio/posts/${post.id}/edit`}><Button variant="outline" size="sm"><Pencil className="size-4" /> Редагувати</Button></Link>
        )}
      </div>
      <PostCard post={post} full />
      {!post.locked && <Comments postId={post.id} postAuthorId={post.author.id} />}
    </div>
  );
}
