import type { CategoryDto } from '@penny/shared';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Avatar, Badge, EmptyState, Input, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface CreatorHit {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  category: { slug: string; name: string } | null;
  subscriberCount: number;
}

/** Глобальний пошук авторів за ім'ям, нікнеймом або категорією (вимога 14). */
export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const category = params.get('category') ?? '';
  const [debounced, setDebounced] = useState(q);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q);
      const next = new URLSearchParams(params);
      if (q) next.set('q', q);
      else next.delete('q');
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const categories = useQuery({ queryKey: ['categories'], queryFn: () => api.get<CategoryDto[]>('/categories'), staleTime: Infinity });
  const results = useQuery({
    queryKey: ['search', debounced, category],
    queryFn: () => api.get<CreatorHit[]>(`/search/creators?q=${encodeURIComponent(debounced)}&category=${category}`),
    placeholderData: (prev) => prev,
  });

  const setCategory = (slug: string) => {
    const next = new URLSearchParams(params);
    if (slug && slug !== category) next.set('category', slug);
    else next.delete('category');
    setParams(next);
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Знайдіть авторів</h1>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ім'я, нікнейм або тема…" className="h-12 pl-10 text-base" autoFocus />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.data?.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.slug)}
            className={cn('shrink-0 rounded-full border px-3 py-1 text-sm', category === c.slug ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white hover:bg-slate-50')}
          >
            {c.name}
          </button>
        ))}
      </div>

      {results.isLoading ? (
        <PageLoader />
      ) : !results.data?.length ? (
        <EmptyState title="Нікого не знайдено" text="Спробуйте інший запит або категорію." />
      ) : (
        <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', results.isFetching && 'opacity-60')}>
          {results.data.map((c) => (
            <Link key={c.id} to={`/c/${c.username}`} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-md">
              <Avatar src={c.avatarUrl} name={c.displayName} size={56} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.displayName}</p>
                <p className="text-sm text-slate-500">@{c.username}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {c.category && <Badge>{c.category.name}</Badge>}
                  <span className="flex items-center gap-1"><Users className="size-3" /> {c.subscriberCount}</span>
                </div>
                {c.bio && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{c.bio}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
