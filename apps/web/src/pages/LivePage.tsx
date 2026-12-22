import '@livekit/components-styles';
import { LiveKitRoom, RoomAudioRenderer, StartAudio, VideoTrack, useTracks } from '@livekit/components-react';
import type { StreamDto } from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Track } from 'livekit-client';
import { Radio, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { Paywall } from '@/components/Paywall';
import { Avatar, Badge, Button, Card, EmptyState, Input, PageLoader, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useStreamChat } from '@/lib/chat';
import { formatDate } from '@/lib/utils';

export function LiveListPage() {
  const { data, isLoading } = useQuery({ queryKey: ['streams', 'live'], queryFn: () => api.get<StreamDto[]>('/streams/live'), refetchInterval: 15_000 });
  if (isLoading) return <PageLoader />;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Зараз в ефірі</h1>
      {!data?.length ? (
        <EmptyState title="Наразі немає активних трансляцій" text="Загляньте пізніше або підпишіться на улюблених авторів." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((s) => (
            <Link key={s.id} to={`/live/${s.id}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:shadow-md">
              <div className="flex aspect-video items-center justify-center bg-slate-900 text-white">
                <Radio className="size-10 animate-pulse text-red-500" />
              </div>
              <div className="flex items-center gap-3 p-3">
                <Avatar src={s.creator.avatarUrl} name={s.creator.displayName} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.title}</p>
                  <p className="text-sm text-slate-500">{s.creator.displayName}</p>
                </div>
                {s.requiredTier && <Badge>{s.requiredTier.name}</Badge>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Сторінка трансляції: відео (LiveKit / WebRTC) + чат у реальному часі (вимога 6). */
export function LivePage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: stream, isLoading } = useQuery({ queryKey: ['stream', id], queryFn: () => api.get<StreamDto>(`/streams/${id}`), refetchInterval: 20_000 });
  const isOwner = !!user && stream?.creator.id === user.id;
  const canWatch = !!stream && !stream.locked && stream.status === 'LIVE' && !!user;

  const token = useQuery({
    queryKey: ['stream-token', id],
    queryFn: () => api.post<{ url: string; token: string; canPublish: boolean }>(`/streams/${id}/token`),
    enabled: canWatch,
    staleTime: Infinity,
  });

  const setStatus = useMutation({
    mutationFn: (action: 'start' | 'end') => api.post<StreamDto>(`/streams/${id}/${action}`),
    onSuccess: (s) => {
      qc.setQueryData(['stream', id], s);
      toast.success(s.status === 'LIVE' ? 'Ви в ефірі!' : 'Трансляцію завершено');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageLoader />;
  if (!stream) return <EmptyState title="Трансляцію не знайдено" />;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900 text-white">
          {stream.locked ? (
            <div className="flex size-full items-center justify-center bg-slate-100 p-4 text-slate-900">
              <Paywall tier={stream.requiredTier} creatorUsername={stream.creator.username} kind="трансляція" />
            </div>
          ) : stream.status !== 'LIVE' ? (
            <div className="flex size-full flex-col items-center justify-center gap-2">
              <p className="text-lg font-semibold">{stream.status === 'ENDED' ? 'Трансляцію завершено' : 'Трансляція ще не почалась'}</p>
              {isOwner && stream.status === 'SCHEDULED' && <Button onClick={() => setStatus.mutate('start')} loading={setStatus.isPending}><Radio className="size-4" /> Почати ефір</Button>}
            </div>
          ) : !user ? (
            <div className="flex size-full items-center justify-center"><Link to="/login"><Button>Увійдіть, щоб дивитися</Button></Link></div>
          ) : token.data ? (
            <LiveKitRoom serverUrl={token.data.url} token={token.data.token} connect video={isOwner} audio={isOwner} className="size-full" onError={(e) => toast.error(`Відео: ${e.message}`)}>
              <StageVideo isOwner={isOwner} />
              <RoomAudioRenderer />
              {/* Браузер блокує звук, доки глядач не клікне на сторінці (наприклад, після оновлення): кнопка видима лише тоді */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                {/* «!» перебиває стилі LiveKit, які не лежать у шарах Tailwind */}
                <StartAudio label="Увімкнути звук" className="static! transform-none! rounded-lg bg-white! px-4 py-2 text-sm font-semibold text-slate-900! shadow-lg" />
              </div>
            </LiveKitRoom>
          ) : token.error ? (
            <div className="flex size-full items-center justify-center p-4 text-center">{errorMessage(token.error)}</div>
          ) : (
            <div className="flex size-full items-center justify-center"><Spinner /></div>
          )}
          {stream.status === 'LIVE' && <span className="absolute left-3 top-3 flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-xs font-bold">● LIVE</span>}
        </div>
        <Card className="flex flex-wrap items-center gap-3">
          <Avatar src={stream.creator.avatarUrl} name={stream.creator.displayName} />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold">{stream.title}</h1>
            <Link to={`/c/${stream.creator.username}`} className="text-sm text-slate-500 hover:underline">{stream.creator.displayName}</Link>
            {stream.startedAt && <span className="text-sm text-slate-400"> · з {formatDate(stream.startedAt, true)}</span>}
          </div>
          {isOwner && stream.status === 'LIVE' && (
            <Button variant="danger" size="sm" onClick={() => setStatus.mutate('end')} loading={setStatus.isPending}>Завершити ефір</Button>
          )}
          {stream.description && <p className="w-full text-sm text-slate-600">{stream.description}</p>}
        </Card>
      </div>
      <ChatPanel streamId={id} enabled={!stream.locked} ended={stream.status === 'ENDED'} />
    </div>
  );
}

function StageVideo({ isOwner }: { isOwner: boolean }) {
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: !isOwner });
  const track = tracks.find((t) => t.source === Track.Source.ScreenShare) ?? tracks[0];
  if (!track?.publication) return <div className="flex size-full items-center justify-center text-slate-400">{isOwner ? 'Увімкніть камеру…' : 'Очікуємо відео від автора…'}</div>;
  return <VideoTrack trackRef={track} className="size-full object-contain" />;
}

function ChatPanel({ streamId, enabled, ended }: { streamId: string; enabled: boolean; ended: boolean }) {
  const { user } = useAuth();
  const { messages, connected, error, send } = useStreamChat(streamId, enabled);
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  // Фігурні дужки потрібні: у нових версіях Chrome scrollIntoView повертає Promise, а ефект не може його повертати
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  return (
    <Card className="flex h-[480px] flex-col p-0! lg:h-auto">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold">Чат</h2>
        <span className={`size-2 rounded-full ${connected ? 'bg-green-500' : 'bg-slate-300'}`} title={connected ? 'Підключено' : 'Немає з’єднання'} />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3 text-sm">
        {!enabled || error ? (
          <p className="text-center text-slate-500">{error ?? 'Чат доступний підписникам'}</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-slate-400">Повідомлень ще немає</p>
        ) : (
          messages.map((m) => (
            <p key={m.id}>
              <span className="font-semibold text-brand-700">{m.user.displayName}: </span>
              <span className="break-words">{m.body}</span>
            </p>
          ))
        )}
        <div ref={bottom} />
      </div>
      {enabled && ended && <p className="border-t border-slate-100 p-3 text-center text-sm text-slate-500">Трансляцію завершено, чат закрито</p>}
      {enabled && !ended && user && !error && (
        <form
          className="flex gap-2 border-t border-slate-100 p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            try {
              await send(text);
              setText('');
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Повідомлення…" maxLength={500} />
          <Button type="submit" size="md" aria-label="Надіслати"><Send className="size-4" /></Button>
        </form>
      )}
    </Card>
  );
}
