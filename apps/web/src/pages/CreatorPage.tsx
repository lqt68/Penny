import type { CreatorProfileDto, Paginated, PostDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PostCard } from '@/components/PostCard';
import { Button, EmptyState, PageLoader } from '@/components/ui';
import { DesignRenderer } from '@/features/design/DesignRenderer';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Публічна сторінка автора, відрендерена за його дизайном (вимога 17). */
export function CreatorPage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const profile = useQuery({ queryKey: ['creator', username], queryFn: () => api.get<CreatorProfileDto>(`/creators/${username}`) });
  const posts = useQuery({
    queryKey: ['posts', 'creator', profile.data?.id],
    queryFn: () => api.get<Paginated<PostDto>>(`/posts/creator/${profile.data!.id}`),
    enabled: !!profile.data,
  });

  if (profile.isLoading) return <PageLoader />;
  if (!profile.data) return <EmptyState title="Автора не знайдено" />;

  return (
    <div className="-mx-4 -mt-6">
      {user?.id === profile.data.id && (
        <div className="flex items-center justify-between gap-2 bg-slate-900 px-4 py-2 text-sm text-white">
          Це ваша сторінка — так її бачать інші.
          <Link to="/studio/design"><Button size="sm"><Palette className="size-4" /> Редагувати дизайн</Button></Link>
        </div>
      )}
      <DesignRenderer
        design={profile.data.design}
        profile={profile.data}
        renderPosts={(limit) =>
          posts.isLoading ? (
            <PageLoader />
          ) : posts.data?.items.length ? (
            <div className="space-y-4">{posts.data.items.slice(0, limit).map((p) => <PostCard key={p.id} post={p} />)}</div>
          ) : (
            <EmptyState title="Публікацій поки немає" />
          )
        }
      />
    </div>
  );
}
