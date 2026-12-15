import { Layers, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { roleLabel, STATUS_ORDER } from '../../utils/constants';
import { cn } from '../../utils/cn';

const ITEMS = [
  {
    key: 'status',
    label: 'Workspace Status',
    icon: ShieldCheck,
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    value: () => 'Ready',
    hint: 'Signed in securely',
    dot: true,
  },
  {
    key: 'role',
    label: 'Active Role',
    icon: UserRound,
    tone: 'bg-inu-50 text-inu-700 ring-inu-100',
    value: (role) => roleLabel(role),
    hint: 'Permissions follow this role',
  },
  {
    key: 'workflow',
    label: 'Workflow Support',
    icon: Layers,
    tone: 'bg-gold-50 text-gold-700 ring-gold-100',
    value: () => `${STATUS_ORDER.length} Statuses`,
    hint: 'Full request lifecycle',
  },
];

export function WorkspaceStatusStrip({ className }) {
  const { role } = useAuth();

  return (
    <div className={cn('grid gap-3 sm:grid-cols-3', className)}>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.key}
            className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-panel"
          >
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset', item.tone)}>
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{item.label}</p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-bold text-slate-900">
                {item.dot ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> : null}
                {item.value(role)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WorkspaceRail({ className }) {
  const { role } = useAuth();

  return (
    <div className={cn('space-y-3', className)}>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.key} className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-panel">
            <div className="flex items-center gap-2">
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg ring-1 ring-inset', item.tone)}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{item.label}</p>
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-slate-900">
              {item.dot ? <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" /> : null}
              {item.value(role)}
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">{item.hint}</p>
          </div>
        );
      })}
    </div>
  );
}

export default WorkspaceStatusStrip;
