import { REACTION_EMOJI, REACTION_TYPES, type PostDto, type ReactionType } from '@penny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, MessageCircle } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn, formatDate } from '@/lib/utils';
import { MediaGallery } from './MediaUploader';
import { Paywall } from './Paywall';
import { RichTextView } from './RichText';
import { Avatar, Badge, Card } from './ui';

export function PostCard({ post, full = false }: { post: PostDto; full?: boolean }) {
  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-3">
        <Link to={`/c/${post.author.username}`}>
          <Avatar src={post.author.avatarUrl} name={post.author.displayName} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/c/${post.author.username}`} className="font-medium hover:underline">
            {post.author.displayName}
          </Link>
          <p className="text-xs text-slate-500">{formatDate(post.publishedAt)}</p>
        </div>
        {post.requiredTier && (
          <Badge className={post.locked ? 'bg-brand-100 text-brand-700' : ''}>
            <Lock className="size-3" /> {post.requiredTier.name}
          </Badge>
        )}
      </div>

      <Link to={`/p/${post.id}`} className="block">
        <h3 className={cn('font-bold hover:text-brand-700', full ? 'text-2xl' : 'text-lg')}>{post.title}</h3>
      </Link>
      {post.excerpt && <p className="text-slate-600">{post.excerpt}</p>}

      {post.locked ? (
        <Paywall tier={post.requiredTier} creatorUsername={post.author.username} />
      ) : (
        <>
          {full ? <RichTextView content={post.content} /> : null}
          <MediaGallery media={full ? post.media : post.media.slice(0, 2)} />
          {!full && (
            <Link to={`/p/${post.id}`} className="text-sm font-medium text-brand-600 hover:underline">
              Читати повністю →
            </Link>
          )}
        </>
      )}

      <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
        <ReactionBar post={post} />
        <Link to={`/p/${post.id}#comments`} className="ml-auto flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <MessageCircle className="size-4" /> {post.commentCount}
        </Link>
      </div>
    </Card>
  );
}

/** Реакції до доступних публікацій (вимога 13). */
export function ReactionBar({ post }: { post: PostDto }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const react = useMutation({
    mutationFn: (type: ReactionType) => api.post<PostDto>(`/posts/${post.id}/reactions`, { type }),
    onSuccess: (updated) => {
      qc.setQueryData(['post', post.id], updated);
      qc.invalidateQueries({ queryKey: ['posts'] });
      qc.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const disabled = !user || post.locked;

  return (
    <div className="flex flex-wrap gap-1">
      {REACTION_TYPES.map((t) => {
        const count = post.reactions[t] ?? 0;
        const mine = post.myReactions.includes(t);
        return (
          <button
            key={t}
            disabled={disabled || react.isPending}
            onClick={() => react.mutate(t)}
            title={!user ? 'Увійдіть, щоб реагувати' : post.locked ? 'Недоступно' : undefined}
            className={cn(
              'flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm transition',
              mine ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50',
              disabled && 'cursor-not-allowed opacity-60',
            )}
          >
            <span>{REACTION_EMOJI[t]}</span>
            {count > 0 && <span className="text-xs">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
