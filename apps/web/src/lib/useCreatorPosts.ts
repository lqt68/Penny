import type { Paginated, PostDto } from '@penny/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from './api';

/** Публікації автора сторінками (спільний кеш для Студії та публічної сторінки). */
export function useCreatorPosts(creatorId: string | undefined) {
  const query = useInfiniteQuery({
    queryKey: ['posts', 'creator', creatorId],
    queryFn: ({ pageParam }) => api.get<Paginated<PostDto>>(`/posts/creator/${creatorId}${pageParam ? `?cursor=${pageParam}` : ''}`),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!creatorId,
  });
  return { ...query, posts: query.data?.pages.flatMap((p) => p.items) ?? [] };
}
