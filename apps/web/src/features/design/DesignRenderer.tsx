import type { CreatorProfileDto, DesignBlock, ProfileDesign } from '@penny/shared';
import { ExternalLink, Radio, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { TierList } from '@/components/Tiers';
import { Avatar } from '@/components/ui';
import { cn } from '@/lib/utils';
import { RADIUS, themeVars, youtubeEmbed } from './theme';

interface Props {
  design: ProfileDesign;
  profile: CreatorProfileDto;
  renderPosts?: (limit: number) => ReactNode;
  /** Режим редактора: підсвічування вибраного блоку і клік для вибору. */
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

/** Відображає сторінку автора за JSON-дизайном (той самий рендерер у редакторі та на публічній сторінці). */
export function DesignRenderer({ design, profile, renderPosts, selectedId, onSelect }: Props) {
  const { theme } = design;
  const radius = RADIUS[theme.radius];
  const ctx: BlockCtx = { design, profile, radius, renderPosts };

  return (
    <div style={themeVars(theme)} className="min-h-full">
      <div className="mx-auto max-w-5xl space-y-6 px-4 pb-10">
        {design.blocks
          .filter((b) => !b.hidden || onSelect)
          .map((b) => (
            <section
              key={b.id}
              id={b.type === 'tiers' ? 'tiers' : undefined}
              onClick={onSelect ? () => onSelect(b.id) : undefined}
              className={cn(
                b.type === 'tiers' && 'scroll-mt-20',
                onSelect && 'cursor-pointer outline-2 outline-offset-4 outline-transparent hover:outline-dashed hover:outline-(--acc)',
                selectedId === b.id && 'outline-solid! outline-(--acc)!',
                b.hidden && 'opacity-40',
              )}
              style={{ ['--acc' as string]: theme.colors.accent }}
            >
              <Block block={b} ctx={ctx} />
            </section>
          ))}
      </div>
    </div>
  );
}

interface BlockCtx {
  design: ProfileDesign;
  profile: CreatorProfileDto;
  radius: string;
  renderPosts?: (limit: number) => ReactNode;
}

function Heading({ children, accent }: { children?: ReactNode; accent: string }) {
  if (!children) return null;
  return (
    <h2 className="mb-3 flex items-center gap-2 text-xl font-bold tracking-wide">
      <span className="inline-block h-5 w-1" style={{ background: accent }} />
      {children}
    </h2>
  );
}

function Block({ block, ctx }: { block: DesignBlock; ctx: BlockCtx }) {
  const { profile, design, radius } = ctx;
  const c = design.theme.colors;
  const surface = { background: c.surface, borderRadius: radius };

  switch (block.type) {
    case 'hero': {
      const cover = block.props.coverUrl ?? profile.coverUrl;
      return (
        <div className="-mx-4">
          <div
            className="h-40 w-full sm:h-56"
            style={{ background: cover ? `url(${cover}) center/cover` : `linear-gradient(135deg, ${c.accent}, ${c.surface})` }}
          />
          <div className={cn('px-4', block.props.align === 'center' ? 'text-center' : 'text-left')}>
            {block.props.showAvatar && (
              <div className={cn('-mt-12 mb-3 flex', block.props.align === 'center' ? 'justify-center' : 'justify-start')}>
                <Avatar src={profile.avatarUrl} name={profile.displayName} size={96} className="ring-4" />
              </div>
            )}
            <h1 className="text-3xl font-extrabold sm:text-4xl">{block.props.title || profile.displayName}</h1>
            <p className="mt-1" style={{ color: c.muted }}>
              {block.props.subtitle || (profile.category ? profile.category.name : `@${profile.username}`)}
            </p>
            <div className={cn('mt-3 flex flex-wrap gap-4 text-sm', block.props.align === 'center' && 'justify-center')} style={{ color: c.muted }}>
              <span className="flex items-center gap-1"><Users className="size-4" /> {profile.subscriberCount} підписників</span>
              <span>{profile.postCount} публікацій</span>
              {profile.liveStream && (
                <Link to={`/live/${profile.liveStream.id}`} className="flex items-center gap-1 font-semibold text-red-500">
                  <Radio className="size-4 animate-pulse" /> В ефірі: {profile.liveStream.title}
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }
    case 'about':
      return (
        <div className="p-5" style={surface}>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <p className="whitespace-pre-wrap">{profile.bio || 'Автор ще не додав опис.'}</p>
        </div>
      );
    case 'text':
      return (
        <div className="p-5" style={surface}>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <p className="whitespace-pre-wrap">{block.props.body}</p>
        </div>
      );
    case 'links':
      if (!profile.links.length) return null;
      return (
        <div>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <div className={block.props.style === 'buttons' ? 'flex flex-wrap gap-2' : 'space-y-2'}>
            {profile.links.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer noopener"
                className={cn('flex items-center gap-2 px-4 py-2 font-medium transition hover:opacity-80', block.props.style === 'list' && 'w-full')}
                style={{ ...surface, border: `1px solid ${c.accent}` }}
              >
                <ExternalLink className="size-4" style={{ color: c.accent }} /> {l.label}
              </a>
            ))}
          </div>
        </div>
      );
    case 'tiers':
      return (
        <div>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <TierList
            tiers={profile.tiers}
            creatorId={profile.id}
            subscription={profile.viewerSubscription}
            style={{ surface: c.surface, text: c.text, muted: c.muted, accent: c.accent, radius }}
          />
        </div>
      );
    case 'posts':
      return (
        <div>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <div style={{ color: '#0f172a' }}>{ctx.renderPosts?.(block.props.limit)}</div>
        </div>
      );
    case 'gallery':
      return (
        <div>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          {block.props.images.length ? (
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${block.props.columns}, minmax(0, 1fr))` }}>
              {block.props.images.map((img) => (
                <figure key={img.url}>
                  <img src={img.url} className="aspect-square w-full object-cover" style={{ borderRadius: radius }} loading="lazy" />
                  {img.caption && <figcaption className="mt-1 text-xs" style={{ color: c.muted }}>{img.caption}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <p className="p-6 text-center text-sm" style={{ ...surface, color: c.muted }}>Галерея порожня</p>
          )}
        </div>
      );
    case 'specs':
      return (
        <div className="p-5" style={surface}>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <dl className="grid grid-cols-2 gap-px overflow-hidden sm:grid-cols-4" style={{ background: c.muted + '40', borderRadius: radius }}>
            {block.props.items.map((it, i) => (
              <div key={i} className="p-3" style={{ background: c.surface }}>
                <dt className="text-xs uppercase tracking-wider" style={{ color: c.muted }}>{it.label}</dt>
                <dd className="mt-1 text-lg font-bold" style={{ color: c.accent }}>{it.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case 'video': {
      const embed = youtubeEmbed(block.props.url);
      return (
        <div>
          <Heading accent={c.accent}>{block.props.heading}</Heading>
          <div className="aspect-video overflow-hidden" style={{ borderRadius: radius }}>
            {embed ? (
              <iframe src={embed} className="size-full" allowFullScreen title={block.props.heading ?? 'video'} />
            ) : (
              <video src={block.props.url} controls className="size-full bg-black" />
            )}
          </div>
        </div>
      );
    }
    case 'divider':
      if (block.props.style === 'space') return <div className="h-6" />;
      if (block.props.style === 'stripes')
        return <div className="h-3" style={{ background: `repeating-linear-gradient(-45deg, ${c.accent} 0 12px, transparent 12px 24px)` }} />;
      return <hr style={{ borderColor: c.muted + '55' }} />;
  }
}
