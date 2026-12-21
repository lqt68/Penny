import { BarChart3, FileText, Layers, Palette, Radio } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { DesignEditor } from '@/features/design/DesignEditor';
import { cn } from '@/lib/utils';

const tabs = [
  { to: '/studio', label: 'Огляд', icon: BarChart3, end: true },
  { to: '/studio/posts', label: 'Публікації', icon: FileText },
  { to: '/studio/tiers', label: 'Рівні', icon: Layers },
  { to: '/studio/streams', label: 'Трансляції', icon: Radio },
  { to: '/studio/design', label: 'Дизайн', icon: Palette },
];

/** Студія автора. Доступна будь-якому користувачу — єдиний акаунт (вимога 2). */
export function StudioLayout() {
  return (
    <div className="space-y-5">
      <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cn('flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium', isActive ? 'border-brand-500 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800')
            }
          >
            <t.icon className="size-4" /> {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}

export function StudioDesignPage() {
  return <DesignEditor />;
}
