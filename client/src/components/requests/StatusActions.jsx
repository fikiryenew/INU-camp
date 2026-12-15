import {
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
  SearchCheck,
  XCircle,
} from 'lucide-react';
import { ROLES } from '../../utils/constants';
import Button from '../ui/Button';

const REVIEW_REQUIRED = ['SUBMITTED', 'REOPENED'];
const ESCALATABLE = ['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'];
const REJECTABLE = ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_INFORMATION', 'REOPENED'];
const REOPENABLE = ['RESOLVED', 'CLOSED', 'REJECTED'];

export function getAvailableStatusActions(role, status) {
  const actions = [];

  if (role === ROLES.REQUEST_COORDINATOR) {
    if (REVIEW_REQUIRED.includes(status)) {
      actions.push({
        status: 'UNDER_REVIEW',
        title: 'Move to under review',
        description: 'Begin formal review of this request.',
        requiresNote: false,
        variant: 'secondary',
        icon: SearchCheck,
      });
    }
    if (ESCALATABLE.includes(status)) {
      actions.push({
        status: 'ESCALATED',
        title: 'Escalate request',
        description: 'Flag the request for supervisor support.',
        requiresNote: true,
        noteLabel: 'Escalation reason',
        variant: 'gold',
        icon: ArrowUpRight,
      });
    }
    if (REJECTABLE.includes(status)) {
      actions.push({
        status: 'REJECTED',
        title: 'Reject request',
        description: 'Reject the request with a documented reason.',
        requiresNote: true,
        noteLabel: 'Rejection reason',
        variant: 'danger',
        icon: XCircle,
      });
    }
    if (REOPENABLE.includes(status)) {
      actions.push({
        status: 'REOPENED',
        title: 'Reopen request',
        description: 'Return the request to active handling.',
        requiresNote: true,
        noteLabel: 'Reopening reason',
        variant: 'secondary',
        icon: RotateCcw,
      });
    }
  }

  if (role === ROLES.SERVICE_SUPERVISOR) {
    if (status === 'RESOLVED') {
      actions.push({
        status: 'CLOSED',
        title: 'Close resolved request',
        description: 'Confirm completion and close the request.',
        requiresNote: false,
        variant: 'primary',
        icon: CheckCircle2,
      });
    }
    if (REOPENABLE.includes(status)) {
      actions.push({
        status: 'REOPENED',
        title: 'Reopen request',
        description: 'Return the request to active handling.',
        requiresNote: true,
        noteLabel: 'Reopening reason',
        variant: 'secondary',
        icon: RotateCcw,
      });
    }
    if (REJECTABLE.includes(status)) {
      actions.push({
        status: 'REJECTED',
        title: 'Reject request',
        description: 'Reject the request with a documented reason.',
        requiresNote: true,
        noteLabel: 'Rejection reason',
        variant: 'danger',
        icon: XCircle,
      });
    }
  }

  return actions;
}

export default function StatusActions({ role, status, onAction }) {
  const actions = getAvailableStatusActions(role, status);
  if (!actions.length) {
    return <p className="text-sm text-slate-500">No workflow actions are available for this request right now.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.status}
            type="button"
            variant={action.variant || 'secondary'}
            size="sm"
            icon={Icon}
            onClick={() => onAction?.(action)}
          >
            {action.title}
          </Button>
        );
      })}
    </div>
  );
}
