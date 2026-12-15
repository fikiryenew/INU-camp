import { UserRound } from 'lucide-react';
import { roleLabel, statusLabel } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';

export default function RequestTimeline({ history = [] }) {
  if (!history.length) {
    return <p className="text-sm text-slate-500">No status changes have been recorded.</p>;
  }
  return (
    <ul className="space-y-3">
      {history.map((entry) => (
        <li key={entry.id} className="relative border-l-2 border-inu-200 pl-4 pb-1">
          <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-inu-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">{statusLabel(entry.toStatus)}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {formatDateTime(entry.createdAt)}
            {entry.actorName ? ` · ${entry.actorName}` : ''}
            {entry.actorRole ? ` · ${roleLabel(entry.actorRole)}` : ''}
          </p>
          {entry.note ? <p className="mt-1.5 text-xs leading-6 text-slate-600">{entry.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export function PriorityTimeline({ items = [] }) {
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
