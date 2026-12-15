import { UserRound } from 'lucide-react';
import { roleLabel } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';

export default function PriorityTimeline({ items = [] }) {
  if (!items.length) {
    return <p className="text-sm text-slate-500">No priority changes have been recorded.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800">
              {item.oldPriority} → {item.newPriority}
            </p>
            <p className="text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</p>
          </div>
          {item.reason ? <p className="mt-1 text-xs text-slate-600">{item.reason}</p> : null}
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <UserRound className="h-3 w-3" aria-hidden="true" />
            {item.changedByName} · {roleLabel(item.changedByRole)}
          </p>
        </li>
      ))}
    </ul>
  );
}