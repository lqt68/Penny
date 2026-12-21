import type { Paginated, PostDto } from '@penny/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Heart, Lock, Palette, Radio } from 'lucide-react';
import { Link } from 'react-router';
import { PostCard } from '@/components/PostCard';
import { Button, EmptyState, PageLoader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function HomePage() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? <Feed /> : <Landing />;
}

/** Персоналізована стрічка підписника (вимога 11). */
function Feed() {
  const q = useInfiniteQuery({
    queryKey: ['feed'],
    queryFn: ({ pageParam }) => api.get<Paginated<PostDto>>(`/feed${pageParam ? `?cursor=${pageParam}` : ''}`),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const posts = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Ваша стрічка</h1>
      {q.isLoading ? (
        <PageLoader />
      ) : posts.length === 0 ? (
        <EmptyState
          title="Тут поки порожньо"
          text="Стрічка показує публікації лише тих авторів, яких ви підтримуєте."
          action={<Link to="/explore"><Button>Знайти авторів</Button></Link>}
        />
      ) : (
        <>
          {posts.map((p) => <PostCard key={p.id} post={p} />)}
          {q.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => q.fetchNextPage()} loading={q.isFetchingNextPage}>Показати ще</Button>
            </div>
          )}
          {q.isFetching && !q.isFetchingNextPage && <Spinner className="mx-auto" />}
        </>
      )}
    </div>
  );
}

function Landing() {
  const features = [
    { icon: Heart, title: 'Регулярна підтримка', text: 'Рівні підписки з власними перевагами для ваших фанатів.' },
    { icon: Lock, title: 'Ексклюзивний контент', text: 'Публікації та ефіри лише для підписників потрібного рівня.' },
    { icon: Radio, title: 'Прямі трансляції', text: 'Стрімте наживо з чатом у реальному часі.' },
    { icon: Palette, title: 'Власний дизайн', text: 'Редактор сторінки з тематичними шаблонами та експортом.' },
  ];
  return (
    <div className="space-y-12 py-6">
      <section className="text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          Створюйте. Діліться. <span className="text-brand-500">Отримуйте підтримку.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-600">Penny — платформа, де автори отримують регулярну підтримку від своєї аудиторії, а підписники — ексклюзивний контент.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/register"><Button size="lg">Почати безкоштовно</Button></Link>
          <Link to="/explore"><Button size="lg" variant="outline">Переглянути авторів</Button></Link>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-5">
            <f.icon className="size-6 text-brand-500" />
            <h3 className="mt-3 font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
