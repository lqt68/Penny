import { Compass, Home, LayoutDashboard, LogOut, Menu, Radio, Settings, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Avatar, Button } from './ui';

const nav = [
  { to: '/', label: 'Стрічка', icon: Home, auth: true },
  { to: '/explore', label: 'Автори', icon: Compass },
  { to: '/live', label: 'Ефіри', icon: Radio },
  { to: '/subscriptions', label: 'Підписки', icon: Wallet, auth: true },
  { to: '/studio', label: 'Студія', icon: LayoutDashboard, auth: true },
];

export function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const items = nav.filter((n) => !n.auth || user);

  const link = ({ isActive }: { isActive: boolean }) =>
    cn('flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100');

  return (
    <div className="min-h-screen pb-16 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="flex size-8 items-center justify-center rounded-full bg-brand-500 text-white">P</span>
            Penny
          </Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {items.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>
                <n.icon className="size-4" /> {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <div className="relative">
                <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100">
                  <Avatar src={user.avatarUrl} name={user.displayName} size={32} />
                  {open ? <X className="size-4 md:hidden" /> : <Menu className="size-4 md:hidden" />}
                </button>
                {open && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg" onMouseLeave={() => setOpen(false)}>
                    <div className="px-3 py-2">
                      <p className="font-medium">{user.displayName}</p>
                      <p className="text-xs text-slate-500">@{user.username}</p>
                    </div>
                    <MenuLink to={`/c/${user.username}`} onClick={() => setOpen(false)}>Моя сторінка</MenuLink>
                    <MenuLink to="/settings" onClick={() => setOpen(false)}><Settings className="size-4" /> Налаштування</MenuLink>
                    <MenuLink to="/transactions" onClick={() => setOpen(false)}><Wallet className="size-4" /> Платежі</MenuLink>
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                      onClick={async () => {
                        setOpen(false);
                        await logout();
                        navigate('/explore');
                      }}
                    >
                      <LogOut className="size-4" /> Вийти
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login"><Button variant="ghost" size="sm">Увійти</Button></Link>
                <Link to="/register"><Button size="sm">Реєстрація</Button></Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>

      {/* Нижня навігація для мобільних (вимога 15) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white md:hidden">
        {items.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) => cn('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]', isActive ? 'text-brand-600' : 'text-slate-500')}
          >
            <n.icon className="size-5" />
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function MenuLink({ to, children, onClick }: { to: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-100">
      {children}
    </Link>
  );
}
