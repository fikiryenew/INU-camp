import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Copy,
  FileText,
  History,
  Info,
  MapPin,
  MessageSquareText,
  Printer,
  RefreshCw,
  ShieldCheck,
  Star,
  Tags,
  UsersRound,
  Wrench,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { PriorityBadge, StatusBadge } from '../../components/ui/StatusBadge';
import { Field, Textarea } from '../../components/ui/FormField';
import RequestTimeline, { PriorityTimeline } from '../../components/requests/RequestTimeline';
import AttachmentList from '../../components/requests/AttachmentList';
import ClarificationSection from '../../components/requests/ClarificationSection';
import ClarificationRequestForm from '../../components/requests/ClarificationRequestForm';
import AssignmentForm from '../../components/requests/AssignmentForm';
import PriorityForm from '../../components/requests/PriorityForm';
import WorkUpdateForm from '../../components/requests/WorkUpdateForm';
import { getAvailableStatusActions } from '../../components/requests/StatusActions';
import FeedbackSection from '../../components/requests/FeedbackSection';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import {
  assignRequest,
  changeStatus,
  createWorkUpdate,
  getRequest,
  requestClarification,
  respondToClarification,
  submitFeedback,
  updatePriority,
} from '../../services/requestApi';
import { listTeams, listTechnicians } from '../../services/catalogApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatDate, formatHours } from '../../utils/format';
import {
  PROGRESS_LABELS,
  REQUESTER_ROLES,
  ROLES,
  priorityLabel,
  statusLabel,
} from '../../utils/constants';

function DetailItem({ label, children, className }) {
  return (
    <div className={className}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{children || '—'}</dd>
    </div>
  );
}

function AssignmentHistory({ assignments = [] }) {
  if (!assignments.length) {
    return <p className="text-sm text-slate-500">No assignments have been recorded.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {assignments.map((assignment) => (
        <li key={assignment.id} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={assignment.isActive ? 'emerald' : 'slate'}>
                {assignment.action || 'Assignment'}
              </Badge>
              <span className="text-xs font-semibold text-slate-800">{assignment.teamName}</span>
            </div>
            <span className="text-[11px] text-slate-400">{formatDateTime(assignment.assignedAt)}</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {assignment.technicianName ? `Technician: ${assignment.technicianName}` : 'Technician not selected'}
          </p>
          {assignment.reason ? <p className="mt-1 text-xs leading-5 text-slate-500">{assignment.reason}</p> : null}
          <p className="mt-1 text-[11px] text-slate-400">Assigned by {assignment.assignedByName}</p>
        </li>
      ))}
    </ul>
  );
}

function WorkUpdateHistory({ updates = [] }) {
  if (!updates.length) {
    return <p className="text-sm text-slate-500">No work updates have been recorded.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {updates.map((update) => (
        <li key={update.id} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={update.progressStatus === 'RESOLVED' ? 'emerald' : update.progressStatus === 'ESCALATED' ? 'red' : 'blue'}>
                {PROGRESS_LABELS[update.progressStatus] || update.progressStatus}
              </Badge>
              <span className="text-xs font-semibold text-slate-700">{update.technicianName}</span>
            </div>
            <span className="text-[11px] text-slate-400">{formatDateTime(update.createdAt)}</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-xs leading-6 text-slate-600">{update.workLog}</p>
          {update.resolutionDetails ? (
            <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Resolution details</p>
              <p className="mt-0.5 whitespace-pre-line text-xs leading-6 text-emerald-900">{update.resolutionDetails}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function RequestDetailPage() {
  usePageTitle('Request details');
  const { id } = useParams();
  const location = useLocation();
  const toast = useToast();
  const { user, role } = useAuth();

  const [refreshTick, setRefreshTick] = useState(0);
  const [detailState, setDetailState] = useState({
    loadedKey: '',
    request: null,
    error: '',
  });
  const [teams, setTeams] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');

  const requestKey = `${id}|${refreshTick}`;
  const loading = detailState.loadedKey !== requestKey;
  const { request, error } = detailState;

  const isCoordinator = role === ROLES.REQUEST_COORDINATOR;
  const isSupervisor = role === ROLES.SERVICE_SUPERVISOR;
  const isTechnician = role === ROLES.SERVICE_TECHNICIAN;
  const isRequester = REQUESTER_ROLES.includes(role);
  const isOwner = Boolean(request && Number(request.requesterId) === Number(user?.id));
  const isAssignedTechnician = Boolean(
    request && isTechnician && Number(request.assignedTechnicianId) === Number(user?.id)
  );
  const locked = request ? ['CLOSED', 'REJECTED'].includes(request.status) : false;

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let active = true;
    getRequest(id)
      .then((detail) => {
        if (active) {
          setDetailState({ loadedKey: requestKey, request: detail, error: '' });
        }
      })
      .catch((requestError) => {
        if (active) {
          setDetailState({
            loadedKey: requestKey,
            request: null,
            error: getErrorMessage(requestError, 'Unable to load this service request.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [id, requestKey]);

  useEffect(() => {
    if (!isCoordinator) return undefined;
    let active = true;
    Promise.all([listTeams().catch(() => []), listTechnicians().catch(() => [])]).then(
      ([teamRows, technicianRows]) => {
        if (!active) return;
        setTeams(teamRows || []);
        setTechnicians(technicianRows || []);
      }
    );
    return () => {
      active = false;
    };
  }, [isCoordinator]);

  const applyResult = (updated, message) => {
    if (updated && updated.referenceNo) {
      setDetailState((current) => ({ ...current, request: updated, error: '' }));
    } else {
      load();
    }
    if (message) toast.success(message);
  };

  const guarded = (key, handler) => async (...args) => {
    setBusy(key);
    try {
      return await handler(...args);
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'The action could not be completed.'));
      return false;
    } finally {
      setBusy('');
    }
  };

  const handleStatusAction = (action) => {
    setPendingAction(action);
    setActionNote('');
    setActionError('');
  };

  const submitStatusAction = async (event) => {
    event.preventDefault();
    if (!pendingAction) return;
    if (pendingAction.requiresNote && actionNote.trim().length < 5) {
      setActionError('Provide a reason of at least 5 characters.');
      return;
    }
    setBusy('status');
    try {
      const updated = await changeStatus(id, {
        status: pendingAction.status,
        note: actionNote.trim() || undefined,
      });
      applyResult(updated, `Request is now ${statusLabel(pendingAction.status)}.`);
      setPendingAction(null);
      setActionNote('');
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, 'Unable to change the request status.'));
    } finally {
      setBusy('');
    }
  };

  const handleAssign = guarded('assign', async (payload) => {
    const updated = await assignRequest(id, payload);
    applyResult(updated, 'Service work assigned.');
    return true;
  });

  const handlePriority = guarded('priority', async (payload) => {
    const updated = await updatePriority(id, payload);
    applyResult(updated, 'Request priority updated.');
    return true;
  });

  const handleClarification = guarded('clarification', async (payload) => {
    const updated = await requestClarification(id, payload);
    applyResult(updated, 'Clarification requested from the requester.');
    return true;
  });

  const handleClarificationResponse = guarded('respond', async (clarificationId, message) => {
    const updated = await respondToClarification(id, clarificationId, { message });
    applyResult(updated, 'Your clarification response was submitted.');
    return true;
  });

  const handleWorkUpdate = guarded('work', async (payload) => {
    const updated = await createWorkUpdate(id, payload);
    applyResult(updated, 'Work update recorded.');
    return true;
  });

  const handleFeedback = guarded('feedback', async (payload) => {
    const feedback = await submitFeedback(id, payload);
    setDetailState((current) =>
      current.request
        ? {
            ...current,
            request: { ...current.request, feedback, hasFeedback: true, canSubmitFeedback: false },
          }
        : current
    );
    toast.success('Thank you. Your feedback has been recorded.');
    return true;
  });

  const canUploadEvidence =
    Boolean(request) &&
    !locked &&
    (isCoordinator || isSupervisor || (isRequester && isOwner) || isAssignedTechnician);

  const canDeleteAttachment = (attachment) =>
    isCoordinator || isSupervisor || Number(attachment.uploadedBy) === Number(user?.id);

  const copyReference = async () => {
    if (!request?.referenceNo) return;
    try {
      await navigator.clipboard.writeText(request.referenceNo);
      toast.success('Reference number copied to the clipboard.');
    } catch {
      toast.error('Copying is not available in this browser. Select the reference manually.');
    }
  };

  const resolutionSummary = useMemo(() => {
    if (!request) return null;
    const resolvedUpdate = [...(request.workUpdates || [])]
      .reverse()
      .find((update) => update.progressStatus === 'RESOLVED' && update.resolutionDetails);
    return resolvedUpdate?.resolutionDetails || null;
  }, [request]);

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Service request" title="Loading request…" />
        <Card>
          <LoadingState label="Loading request details, history and evidence…" />
        </Card>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Service request"
          title="Request unavailable"
          actions={
            <Link to="/requests">
              <Button variant="secondary" icon={ArrowLeft}>
                Back to requests
              </Button>
            </Link>
          }
        />
        <Alert type="error" title="Unable to open this request">
          {error || 'The service request was not found or is not available to your role.'}
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={request.categoryName || 'Service request'}
        title={request.title}
        description={`Reference ${request.referenceNo} · Submitted ${formatDateTime(request.createdAt)}`}
        actions={
          <>
            <Button variant="secondary" icon={Copy} onClick={copyReference}>
              Copy reference
            </Button>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              Print
            </Button>
            <Button variant="secondary" icon={RefreshCw} onClick={load}>
              Refresh
            </Button>
            <Link to="/requests">
              <Button variant="ghost" icon={ArrowLeft}>
                Back
              </Button>
            </Link>
          </>
        }
      />

      {location.state?.created ? (
        <Alert type="success" title="Request submitted successfully">
          Your reference number is <span className="font-mono font-bold">{request.referenceNo}</span>. Keep it
          for follow-up, or track progress from “My service requests”.
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={request.status} />
        <PriorityBadge priority={request.priority} />
        <Badge tone="slate" icon={Tags}>
          {request.categoryName}
        </Badge>
        {request.attachmentCount > 0 ? (
          <Badge tone="sky" icon={FileText}>
            {request.attachmentCount} evidence file{request.attachmentCount === 1 ? '' : 's'}
          </Badge>
        ) : null}
        {request.hasFeedback ? (
          <Badge tone="gold" icon={Star}>
            Feedback received
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Request information" description="Submitted details and current assignment." icon={ClipboardList} />
            <CardBody>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DetailItem label="Reference number">
                  <span className="font-mono font-semibold text-inu-700">{request.referenceNo}</span>
                </DetailItem>
                <DetailItem label="Service category">{request.categoryName}</DetailItem>
                <DetailItem label="Campus location">
                  <span className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    {request.locationText}
                  </span>
                </DetailItem>
                <DetailItem label="Priority">{priorityLabel(request.priority)}</DetailItem>
                <DetailItem label="Requester">
                  {request.requesterName}
                  {request.requesterUniversityId ? (
                    <span className="block text-xs text-slate-500">{request.requesterUniversityId}</span>
                  ) : null}
                </DetailItem>
                <DetailItem label="Contact">
                  <span className="block text-sm">{request.requesterEmail}</span>
                  <span className="block text-xs text-slate-500">{request.requesterPhone || 'No phone recorded'}</span>
                </DetailItem>
                <DetailItem label="Department">{request.requesterDepartment}</DetailItem>
                <DetailItem label="Last updated">{formatDateTime(request.updatedAt)}</DetailItem>
              </dl>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Description</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-slate-700">{request.description}</p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Status history" description="Every workflow transition is permanently recorded." icon={History} />
            <CardBody>
              <RequestTimeline history={request.history || []} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Clarification thread" description="Information exchanged between the coordination team and the requester." icon={MessageSquareText} />
            <CardBody>
              <ClarificationSection
                messages={request.messages || []}
                request={request}
                canRespond={isRequester && isOwner}
                responding={busy === 'respond'}
                onRespond={handleClarificationResponse}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Evidence & documents" description="Photos and documents attached to this request." icon={FileText} />
            <CardBody>
              <AttachmentList
                requestId={request.id}
                attachments={request.attachments || []}
                canUpload={canUploadEvidence}
                canDelete={canDeleteAttachment}
                onChanged={load}
                locked={locked}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Work updates" description="Field progress, escalation reasons and resolution details." icon={Wrench} />
            <CardBody>
              <WorkUpdateHistory updates={request.workUpdates || []} />
            </CardBody>
          </Card>

          {resolutionSummary ? (
            <Card>
              <CardHeader title="Resolution summary" description="The recorded resolution for this service request." icon={CheckCircle2} />
              <CardBody>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <p className="whitespace-pre-line text-sm leading-7 text-emerald-900">{resolutionSummary}</p>
                </div>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Service feedback" description="Post-resolution feedback from the requester." icon={Star} />
            <CardBody>
              <FeedbackSection
                feedback={request.feedback}
                canSubmit={Boolean(request.canSubmitFeedback)}
                onSubmit={handleFeedback}
                submitting={busy === 'feedback'}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Assignment history" description="Teams and technicians selected to deliver the service." icon={UsersRound} />
            <CardBody>
              <AssignmentHistory assignments={request.assignments || []} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Priority history" description="Documented priority changes and reasons." icon={Clock3} />
            <CardBody>
              <PriorityTimeline items={request.priorityHistory || []} />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Current position" description="Live workflow and assignment summary." icon={ShieldCheck} />
            <CardBody className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="text-xs font-medium text-slate-500">Status</span>
                <StatusBadge status={request.status} />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                <span className="text-xs font-medium text-slate-500">Priority</span>
                <PriorityBadge priority={request.priority} />
              </div>
              <dl className="space-y-2.5 px-1 pt-1 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Assigned team</dt>
                  <dd className="text-right font-semibold text-slate-800">{request.assignedTeamName || 'Unassigned'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Technician</dt>
                  <dd className="text-right font-semibold text-slate-800">
                    {request.assignedTechnicianName || 'Unassigned'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Assigned</dt>
                  <dd className="text-right text-slate-700">{formatDate(request.assignedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Started</dt>
                  <dd className="text-right text-slate-700">{formatDate(request.startedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Resolved</dt>
                  <dd className="text-right text-slate-700">{formatDate(request.resolvedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Closed</dt>
                  <dd className="text-right text-slate-700">{formatDate(request.closedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Resolution</dt>
                  <dd className="text-right text-slate-700">
                    {request.resolvedAt
                      ? formatHours(
                          (new Date(request.resolvedAt).getTime() - new Date(request.createdAt).getTime()) /
                            (1000 * 60 * 60)
                        )
                      : 'In progress'}
                  </dd>
                </div>
              </dl>
              {request.rejectionReason ? (
                <Alert type="error" title="Rejection reason">
                  {request.rejectionReason}
                </Alert>
              ) : null}
            </CardBody>
          </Card>

          {isCoordinator ? (
            <Card>
              <CardHeader title="Coordinator actions" description="Review and direct the request through the approved workflow." icon={ClipboardList} />
              <CardBody className="space-y-4">
                <StatusActions role={role} status={request.status} onAction={handleStatusAction} />
                {['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REOPENED'].includes(request.status) ? (
                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <p className="mb-2.5 text-xs font-bold text-slate-700">
                      {request.assignedTeamId ? 'Reassign service work' : 'Assign service work'}
                    </p>
                    <AssignmentForm
                      teams={teams}
                      technicians={technicians}
                      currentTeamId={request.assignedTeamId}
                      currentTechnicianId={request.assignedTechnicianId}
                      submitting={busy === 'assign'}
                      onSubmit={handleAssign}
                      isReassignment={Boolean(request.assignedTeamId)}
                    />
                  </div>
                ) : null}
                {!locked ? (
                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <p className="mb-2.5 text-xs font-bold text-slate-700">Change priority</p>
                    <PriorityForm
                      currentPriority={request.priority}
                      submitting={busy === 'priority'}
                      onSubmit={handlePriority}
                    />
                  </div>
                ) : null}
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="mb-2.5 text-xs font-bold text-slate-700">Request clarification</p>
                  <ClarificationRequestForm
                    request={request}
                    submitting={busy === 'clarification'}
                    onSubmit={handleClarification}
                  />
                </div>
              </CardBody>
            </Card>
          ) : null}

          {isSupervisor ? (
            <Card>
              <CardHeader title="Supervisor actions" description="Verify completion or return work to active handling." icon={ShieldCheck} />
              <CardBody>
                <StatusActions role={role} status={request.status} onAction={handleStatusAction} />
              </CardBody>
            </Card>
          ) : null}

          {isTechnician ? (
            <Card>
              <CardHeader title="Record work progress" description="Only the assigned technician can update field work." icon={Wrench} />
              <CardBody>
                {isAssignedTechnician ? (
                  <WorkUpdateForm request={request} submitting={busy === 'work'} onSubmit={handleWorkUpdate} />
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
                    This request is not assigned to you. Work updates are limited to the assigned technician.
                  </p>
                )}
              </CardBody>
            </Card>
          ) : null}

          {isRequester && isOwner ? (
            <Card>
              <CardHeader title="Need to add information?" description="Use the clarification thread when coordination asks for details." icon={Info} />
              <CardBody className="space-y-2 text-xs leading-6 text-slate-600">
                <p>
                  You may attach additional photos or documents while the request is open. The service team is
                  notified of every workflow change.
                </p>
                <p>
                  For urgent campus safety concerns, contact the responsible university office directly in
                  addition to using CampServe.
                </p>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Recorded timeline" description="Summary of key workflow events." icon={CalendarClock} />
            <CardBody className="space-y-3">
              {(request.history || []).slice(-4).reverse().map((entry) => (
                <div key={entry.id} className="border-l-2 border-inu-200 pl-3">
                  <p className="text-xs font-semibold text-slate-800">{statusLabel(entry.toStatus)}</p>
                  <p className="text-[11px] text-slate-500">{formatDateTime(entry.createdAt)} · {entry.actorName || 'System'}</p>
                </div>
              ))}
              {!request.history?.length ? (
                <EmptyState title="No history yet" description="Workflow events will be recorded here." />
              ) : null}
            </CardBody>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title={pendingAction?.title || 'Confirm status change'}
        description={pendingAction?.description}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingAction(null)}>
              Cancel
            </Button>
            <Button
              variant={pendingAction?.variant || 'primary'}
              loading={busy === 'status'}
              onClick={submitStatusAction}
            >
              Confirm {pendingAction ? statusLabel(pendingAction.status) : 'change'}
            </Button>
          </>
        }
      >
        {pendingAction ? (
          <form onSubmit={submitStatusAction} className="space-y-4">
            <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              Request <span className="font-mono font-semibold text-slate-800">{request.referenceNo}</span> will move
              from <span className="font-semibold">{statusLabel(request.status)}</span> to{' '}
              <span className="font-semibold">{statusLabel(pendingAction.status)}</span>.
            </div>
            <Field
              label={pendingAction.noteLabel || 'Status note'}
              htmlFor="status-note"
              required={pendingAction.requiresNote}
              error={actionError}
              hint={
                pendingAction.requiresNote
                  ? 'A reason of 5–1000 characters is required and recorded in the audit trail.'
                  : 'Optional, up to 1000 characters.'
              }
            >
              <Textarea
                id="status-note"
                value={actionNote}
                onChange={(event) => {
                  setActionNote(event.target.value);
                  setActionError('');
                }}
                rows={3}
                maxLength={1000}
                invalid={Boolean(actionError)}
                placeholder={
                  pendingAction.requiresNote
                    ? 'Explain the reason for this workflow change…'
                    : 'Add an optional note for the record…'
                }
              />
            </Field>
            <button type="submit" className="sr-only" tabIndex={-1}>
              Submit
            </button>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}