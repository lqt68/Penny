import { forgotPasswordSchema, loginSchema, passwordSchema, registerSchema } from '@penny/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Button, Card, Field, Input } from '@/components/ui';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Errors = Record<string, string>;

/** Валідація форми тією ж Zod-схемою, що й на бекенді. */
function validate<T extends z.ZodType>(schema: T, data: unknown): { data?: z.infer<T>; errors: Errors } {
  const r = schema.safeParse(data);
  if (r.success) return { data: r.data, errors: {} };
  const errors: Errors = {};
  for (const i of r.error.issues) errors[String(i.path[0])] ??= i.message;
  return { errors };
}

function serverErrors(e: unknown): Errors {
  if (e instanceof ApiError && e.details) return Object.fromEntries(e.details.map((d) => [d.path, d.message]));
  return {};
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  );
}

const formData = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = validate(loginSchema, formData(e));
    setErrors(v.errors);
    if (!v.data) return;
    setLoading(true);
    try {
      await login(v.data);
      toast.success('З поверненням!');
      navigate((location.state as { from?: string } | null)?.from ?? '/');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Вхід" subtitle={<>Немає акаунта? <Link className="text-brand-600 underline" to="/register">Зареєструватися</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Email" error={errors.email}><Input name="email" type="email" autoComplete="email" /></Field>
        <Field label="Пароль" error={errors.password}><Input name="password" type="password" autoComplete="current-password" /></Field>
        <div className="text-right text-sm"><Link to="/forgot-password" className="text-brand-600 hover:underline">Забули пароль?</Link></div>
        <Button type="submit" className="w-full" loading={loading}>Увійти</Button>
      </form>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = validate(registerSchema, formData(e));
    setErrors(v.errors);
    if (!v.data) return;
    setLoading(true);
    try {
      await register(v.data);
      toast.success('Акаунт створено! Ви можете підтримувати авторів і створювати власний контент.');
      navigate('/explore');
    } catch (err) {
      setErrors(serverErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Реєстрація" subtitle={<>Вже є акаунт? <Link className="text-brand-600 underline" to="/login">Увійти</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Ім'я" error={errors.displayName}><Input name="displayName" autoComplete="name" /></Field>
        <Field label="Нікнейм" error={errors.username} hint="Адреса сторінки: /c/нікнейм"><Input name="username" autoComplete="username" /></Field>
        <Field label="Email" error={errors.email}><Input name="email" type="email" autoComplete="email" /></Field>
        <Field label="Пароль" error={errors.password} hint="Мінімум 8 символів, літера і цифра"><Input name="password" type="password" autoComplete="new-password" /></Field>
        <Button type="submit" className="w-full" loading={loading}>Створити акаунт</Button>
      </form>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = validate(forgotPasswordSchema, formData(e));
    setErrors(v.errors);
    if (!v.data) return;
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', v.data);
      setSent(true);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Відновлення доступу" subtitle="Надішлемо посилання для встановлення нового пароля">
      {sent ? (
        <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
          Якщо такий email зареєстрований, лист уже в дорозі. Перевірте пошту (у dev-режимі — Mailpit на http://localhost:8025).
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="Email" error={errors.email}><Input name="email" type="email" /></Field>
          <Button type="submit" className="w-full" loading={loading}>Надіслати посилання</Button>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const token = params.get('token') ?? '';

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { password, confirm } = formData(e);
    const r = passwordSchema.safeParse(password);
    if (!r.success) return setError(r.error.issues[0].message);
    if (password !== confirm) return setError('Паролі не збігаються');
    setError(undefined);
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      toast.success('Пароль змінено. Увійдіть з новим паролем.');
      navigate('/login');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (!token) return <AuthCard title="Посилання недійсне">Запросіть нове посилання на сторінці <Link className="text-brand-600 underline" to="/forgot-password">відновлення</Link>.</AuthCard>;
  return (
    <AuthCard title="Новий пароль">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Новий пароль" error={error}><Input name="password" type="password" autoComplete="new-password" /></Field>
        <Field label="Повторіть пароль"><Input name="confirm" type="password" autoComplete="new-password" /></Field>
        <Button type="submit" className="w-full" loading={loading}>Зберегти пароль</Button>
      </form>
    </AuthCard>
  );
}
