import Badge from './Badge';
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from '../../utils/constants';

export function StatusBadge({ status, className }) {
  return (
    <Badge tone={STATUS_TONES[status] || 'slate'} dot className={className}>
      {STATUS_LABELS[status] || status || 'Unknown'}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }) {
  if (!priority) return <span className="text-sm text-slate-400">—</span>;
  return (
    <Badge tone={PRIORITY_TONES[priority] || 'slate'} className={className}>
      {PRIORITY_LABELS[priority] || priority}
    </Badge>
  );
}
