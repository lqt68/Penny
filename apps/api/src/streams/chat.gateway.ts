import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { TokenService } from '../auth/token.service';
import type { AuthUser } from '../common/decorators';
import { StreamsService } from './streams.service';

interface ChatSocket extends Socket {
  data: { user?: AuthUser; lastMessageAt?: number };
}

/**
 * Текстовий чат трансляцій у реальному часі (вимога 6) — Socket.IO, namespace /chat.
 * Клієнт підключається з auth: { token: <accessToken> }, далі emit('join', { streamId }).
 */
@WebSocketGateway({ namespace: '/chat', cors: { origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true } })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly tokens: TokenService,
    private readonly streams: StreamsService,
  ) {}

  async handleConnection(client: ChatSocket) {
    const token = client.handshake.auth?.token as string | undefined;
    const user = token ? await this.tokens.verifyAccess(token) : null;
    if (user) client.data.user = user; // анонімні можуть лише читати публічні чати
  }

  @SubscribeMessage('join')
  async join(@ConnectedSocket() client: ChatSocket, @MessageBody() body: { streamId: string }) {
    const messages = await this.streams.messages(body.streamId, client.data.user?.id).catch(() => null);
    const stream = await this.streams.one(body.streamId, client.data.user?.id).catch(() => null);
    if (!stream || stream.locked) return { ok: false, error: 'Немає доступу до чату' };
    await client.join(this.room(body.streamId));
    return { ok: true, messages };
  }

  @SubscribeMessage('leave')
  async leave(@ConnectedSocket() client: ChatSocket, @MessageBody() body: { streamId: string }) {
    await client.leave(this.room(body.streamId));
    return { ok: true };
  }

  @SubscribeMessage('message')
  async message(@ConnectedSocket() client: ChatSocket, @MessageBody() body: { streamId: string; body: string }) {
    const user = client.data.user;
    if (!user) return { ok: false, error: 'Увійдіть, щоб писати в чат' };
    const text = String(body?.body ?? '').trim().slice(0, 500);
    if (!text) return { ok: false, error: 'Порожнє повідомлення' };
    const now = Date.now();
    if (client.data.lastMessageAt && now - client.data.lastMessageAt < 700) return { ok: false, error: 'Занадто часто' };
    client.data.lastMessageAt = now;
    if (!client.rooms.has(this.room(body.streamId))) return { ok: false, error: 'Немає доступу до чату' };
    const denial = await this.streams.chatDenial(body.streamId, user.id);
    if (denial) return { ok: false, error: denial };
    const msg = await this.streams.addMessage(body.streamId, user.id, text);
    this.server.to(this.room(body.streamId)).emit('message', msg);
    return { ok: true };
  }

  private room(streamId: string) {
    return `stream:${streamId}`;
  }
}
