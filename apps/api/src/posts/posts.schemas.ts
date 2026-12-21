import { REACTION_TYPES } from '@penny/shared';
import { z } from 'zod';

const tiptapDoc = z
  .looseObject({ type: z.literal('doc'), content: z.array(z.unknown()).optional() })
  .refine((d) => JSON.stringify(d).length < 500_000, 'Публікація завелика');

export const postSchema = z.object({
  title: z.string().min(1, 'Вкажіть заголовок').max(200),
  excerpt: z.string().max(300).default(''),
  content: tiptapDoc,
  minTierId: z.string().nullable().default(null),
  mediaIds: z.array(z.string()).max(30).default([]),
});
export type PostInput = z.infer<typeof postSchema>;
export const postUpdateSchema = postSchema.partial();

export const commentSchema = z.object({ body: z.string().trim().min(1).max(2000) });
export const reactionSchema = z.object({ type: z.enum(REACTION_TYPES) });
