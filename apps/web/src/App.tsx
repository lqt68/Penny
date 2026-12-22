import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { EmptyState, PageLoader } from './components/ui';
import { useAuth } from './lib/auth';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/auth/AuthPages';
import { CreatorPage } from './pages/CreatorPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { PostPage } from './pages/PostPage';
import { SettingsPage } from './pages/SettingsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { PostEditorPage } from './pages/studio/PostEditorPage';
import { StudioDesignPage, StudioLayout } from './pages/studio/StudioLayout';
import { StudioOverviewPage } from './pages/studio/StudioOverviewPage';
import { StudioPostsPage } from './pages/studio/StudioPostsPage';
import { StudioStreamsPage } from './pages/studio/StudioStreamsPage';
import { StudioTiersPage } from './pages/studio/StudioTiersPage';

// Важкі сторінки (відео LiveKit, редактор дизайну) вантажаться окремими чанками
const LiveListPage = lazy(() => import('./pages/LivePage').then((m) => ({ default: m.LiveListPage })));
const LivePage = lazy(() => import('./pages/LivePage').then((m) => ({ default: m.LivePage })));

export default function App() {
  const { loading } = useAuth();
  // Чекаємо відновлення сесії: інакше після F5 перші запити підуть без токена і сервер відповість як гостю (paywall)
  if (loading) return <PageLoader />;
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="live" element={<LiveListPage />} />
        <Route path="live/:id" element={<LivePage />} />
        <Route path="c/:username" element={<CreatorPage />} />
        <Route path="p/:id" element={<PostPage />} />

        <Route element={<RequireAuth />}>
          <Route path="subscriptions" element={<SubscriptionsPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="studio" element={<StudioLayout />}>
            <Route index element={<StudioOverviewPage />} />
            <Route path="posts" element={<StudioPostsPage />} />
            <Route path="posts/new" element={<PostEditorPage />} />
            <Route path="posts/:id/edit" element={<PostEditorPage />} />
            <Route path="tiers" element={<StudioTiersPage />} />
            <Route path="streams" element={<StudioStreamsPage />} />
            <Route path="design" element={<StudioDesignPage />} />
          </Route>
        </Route>

        <Route path="*" element={<EmptyState title="Сторінку не знайдено" text="Перевірте адресу або поверніться на головну." />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
