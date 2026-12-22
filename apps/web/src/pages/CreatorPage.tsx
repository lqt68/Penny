import type { CreatorProfileDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PostCard } from '@/components/PostCard';
import { Button, EmptyState, PageLoader } from '@/components/ui';
import { DesignRenderer } from '@/features/design/DesignRenderer';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCreatorPosts } from '@/lib/useCreatorPosts';
import { useScrollToHash } from '@/lib/useScrollToHash';

/** Публічна сторінка автора, відрендерена за його дизайном (вимога 17). */
export function CreatorPage() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const profile = useQuery({ queryKey: ['creator', username], queryFn: () => api.get<CreatorProfileDto>(`/creators/${username}`) });
  useScrollToHash(!!profile.data);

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
        renderPosts={(limit) => <CreatorPosts key={profile.data.id} creatorId={profile.data.id} limit={limit} />}
      />
    </div>
  );
}

/** Спершу показує стільки публікацій, скільки задано в блоці дизайну, далі довантажує кнопкою. */
function CreatorPosts({ creatorId, limit }: { creatorId: string; limit: number }) {
  const { posts, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useCreatorPosts(creatorId);
  const [extra, setExtra] = useState(0);
  const visible = limit + extra;

  if (isLoading) return <PageLoader />;
  if (!posts.length) return <EmptyState title="Публікацій поки немає" />;
  return (
    <div className="space-y-4">
      {posts.slice(0, visible).map((p) => <PostCard key={p.id} post={p} />)}
      {(posts.length > visible || hasNextPage) && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            loading={isFetchingNextPage}
            onClick={async () => {
              if (posts.length < visible + 10 && hasNextPage) await fetchNextPage();
              setExtra((n) => n + 10);
            }}
          >
            Показати ще
          </Button>
        </div>
      )}
    </div>
  );
}
