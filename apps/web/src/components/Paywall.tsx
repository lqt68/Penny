import { formatMoney, type PostDto } from '@penny/shared';
import { Lock } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from './ui';

/** Paywall: автоматичне приховування платного контенту з пропозицією підвищити рівень (вимога 12). */
export function Paywall({ tier, creatorUsername, kind = 'публікація' }: { tier: PostDto['requiredTier']; creatorUsername: string; kind?: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-brand-100 bg-gradient-to-b from-brand-50 to-white p-6 text-center">
      <div className="pointer-events-none absolute inset-x-6 top-4 space-y-2 opacity-40 blur-[3px]" aria-hidden>
        <div className="h-3 rounded bg-slate-300" />
        <div className="h-3 w-5/6 rounded bg-slate-300" />
        <div className="h-3 w-4/6 rounded bg-slate-300" />
      </div>
      <div className="relative pt-10">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-brand-500 text-white">
          <Lock className="size-5" />
        </div>
        <p className="font-semibold">Ця {kind} доступна з рівня «{tier?.name}»</p>
        {tier && <p className="mt-1 text-sm text-slate-600">від {formatMoney(tier.priceCents, tier.currency)} на місяць</p>}
        <Link to={`/c/${creatorUsername}#tiers`}>
          <Button className="mt-4">Підвищити рівень</Button>
        </Link>
      </div>
    </div>
  );
}
