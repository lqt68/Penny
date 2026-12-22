import { z } from 'zod';

export const usernameSchema = z
  .string()
  .min(3, 'Мінімум 3 символи')
  .max(30, 'Максимум 30 символів')
  .regex(/^[a-z0-9_.]+$/, 'Лише малі латинські літери, цифри, _ та .');

export const passwordSchema = z
  .string()
  .min(8, 'Мінімум 8 символів')
  .max(128)
  .regex(/[A-Za-z]/, 'Має містити літеру')
  .regex(/\d/, 'Має містити цифру');

export const displayNameSchema = z.string().trim().min(1, "Вкажіть ім'я").max(60, 'Максимум 60 символів');

export const registerSchema = z.object({
  email: z.email('Некоректний email'),
  username: usernameSchema,
  displayName: displayNameSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email('Некоректний email'),
  password: z.string().min(1, 'Введіть пароль'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: z.email('Некоректний email') });
export const resetPasswordSchema = z.object({ token: z.string().min(10), password: passwordSchema });

export const externalLinkSchema = z.object({
  label: z.string().min(1).max(40),
  // Лише http(s): інакше можна зберегти javascript: та інші небезпечні адреси
  url: z.url({ protocol: /^https?$/, error: 'Некоректне посилання: потрібна адреса з http:// або https://' }),
});
export type ExternalLink = z.infer<typeof externalLinkSchema>;

export const updateProfileSchema = z.object({
  displayName: displayNameSchema.optional(),
  username: usernameSchema.optional(),
  bio: z.string().max(2000).optional(),
  avatarUrl: z.url().nullable().optional(),
  coverUrl: z.url().nullable().optional(),
  links: z.array(externalLinkSchema).max(10).optional(),
  categorySlug: z.string().nullable().optional(),
  isCreator: z.boolean().optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
