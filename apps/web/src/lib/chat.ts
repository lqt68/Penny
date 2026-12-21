import type { ChatMessageDto } from '@penny/shared';
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { tokenStore } from './api';

/** Підключення до чату трансляції через Socket.IO (namespace /chat). */
export function useStreamChat(streamId: string, enabled: boolean) {
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const socket = io('/chat', { auth: { token: tokenStore.get() }, transports: ['websocket'] });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join', { streamId }, (r: { ok: boolean; messages?: ChatMessageDto[]; error?: string }) => {
        if (r.ok) setMessages(r.messages ?? []);
        else setError(r.error ?? 'Немає доступу');
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('message', (m: ChatMessageDto) => setMessages((prev) => [...prev.slice(-199), m]));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [streamId, enabled]);

  const send = (body: string) =>
    new Promise<void>((resolve, reject) => {
      socketRef.current?.emit('message', { streamId, body }, (r: { ok: boolean; error?: string }) => (r.ok ? resolve() : reject(new Error(r.error))));
    });

  return { messages, connected, error, send };
}
