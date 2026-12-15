import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileClock,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { Field, Input, Select } from '../../components/ui/FormField';
import { useDebouncedValue, usePageTitle } from '../../hooks';
import { listAuditLogs } from '../../services/adminApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, prettyJson } from '../../utils/format';
import { humanize } from '../../utils/constants';

const INITIAL_FILTERS = {
  search: '',
  action: '',
  entityType: '',
  dateFrom: '',
  dateTo: '',
  page: 1,
  limit: 25,
};

const ACTIONS = [
  'USER_REGISTERED',
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'PROFILE_UPDATED',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET_COMPLETED',
  'USER_CREATED',
  'USER_UPDATED',
  'USER_STATUS_CHANGED',
  'USER_ROLE_CHANGED',
  'CATEGORY_CREATED',
  'CATEGORY_UPDATED',
  'CATEGORY_DEACTIVATED',
  'TEAM_CREATED',
  'TEAM_UPDATED',
  'TEAM_DEACTIVATED',
  'LOCATION_CREATED',
  'LOCATION_UPDATED',
  'LOCATION_DEACTIVATED',
  'REQUEST_CREATED',
  'REQUEST_PRIORITY_CHANGED',
  'REQUEST_STATUS_CHANGED',
  'REQUEST_ASSIGNED',
  'REQUEST_REASSIGNED',
  'WORK_UPDATE_RECORDED',
  'CLARIFICATION_REQUESTED',
  'CLARIFICATION_RESPONDED',
  'FEEDBACK_SUBMITTED',
  'NOTICE_CREATED',
  'NOTICE_UPDATED',
  'NOTICE_DEACTIVATED',
  'SETTING_UPDATED',
  'ATTACHMENT_UPLOADED',
  'ATTACHMENT_DELETED',
];

const ENTITY_TYPES = [
  'USER',
  'SERVICE_REQUEST',
  'SERVICE_CATEGORY',
  'SERVICE_TEAM',
  'CAMPUS_LOCATION',
  'SERVICE_NOTICE',
  'SYSTEM_SETTING',
  'ATTACHMENT',
];

function actionTone(action) {
  if (action === 'LOGIN_FAILED' || action?.includes('DEACTIVATED')) return 'rose';
  if (action?.startsWith('USER_') || action?.startsWith('LOGIN') || action === 'LOGOUT') return 'violet';
  if (action?.startsWith('REQUEST_') || action?.startsWith('WORK_') || action?.includes('CLARIFICATION')) {
    return 'sky';
  }
  if (action?.startsWith('PASSWORD') || action === 'PROFILE_UPDATED') return 'amber';
  return 'slate';
}

function DetailPanel({ label, value }) {
  const text = prettyJson(value);
  return (
    <div>
      <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      {text ? (
        <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 px-3.5 py-3 text-[11px] leading-5 text-slate-100">
          {text}
        </pre>
      ) : (
        <p className="text-xs text-slate-400">Not recorded</p>
      )}
    </div>
  );
}

export default function AdminAuditLogsPage() {
  usePageTitle('Audit logs');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [refreshTick, setRefreshTick] = useState(0);
  const [logState, setLogState] = useState({
    loadedKey: '',
    logs: [],
    meta: null,
    error: '',
  });
  const [expandedId, setExpandedId] = useState(null);

  const debouncedSearch = useDebouncedValue(filters.search, 400);
  const invalidDateRange = Boolean(
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
  );

  const queryParams = useMemo(() => {
    const params = { page: filters.page, limit: filters.limit, sortBy: 'createdAt', order: 'DESC' };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.action) params.action = filters.action;
    if (filters.entityType) params.entityType = filters.entityType;
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    return params;
  }, [filters, debouncedSearch]);

  const requestKey = `${JSON.stringify(queryParams)}|${refreshTick}`;

  useEffect(() => {
    if (invalidDateRange) return undefined;
    let active = true;

    listAuditLogs(queryParams)
      .then((result) => {
        if (active) {
          setLogState({
            loadedKey: requestKey,
            logs: result.items,
            meta: result.meta,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setLogState({
            loadedKey: requestKey,
            logs: [],
            meta: null,
            error: getErrorMessage(requestError, 'Unable to load audit logs.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [queryParams, requestKey, invalidDateRange]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = !invalidDateRange && logState.loadedKey !== requestKey;
  const { logs, meta } = logState;
  const error = invalidDateRange
    ? 'The start date must not be later than the end date.'
    : logState.error;

  const setFilter = (field) => (event) => {
    const value = event.target.value;
    setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    setExpandedId(null);
  };

  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.action) ||
    Boolean(filters.entityType) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Audit logs"
        description="A complete, read-only trail of security and workflow events recorded by the backend."
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="slate" icon={ShieldCheck}>
          Backend-recorded events
        </Badge>
        <Badge tone="slate" icon={FileClock}>
          {meta?.total ?? 0} matching events
        </Badge>
      </div>

      <Card>
        <div className="grid gap-3 border-b border-slate-100 px-4 py-4 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="Search" htmlFor="audit-search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                id="audit-search"
                value={filters.search}
                onChange={setFilter('search')}
                placeholder="Actor, email or action"
                className="pl-10"
              />
            </div>
          </Field>
          <Field label="Action" htmlFor="audit-action">
            <Select id="audit-action" value={filters.action} onChange={setFilter('action')}>
              <option value="">All actions</option>
              {ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {humanize(action)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Entity type" htmlFor="audit-entity">
            <Select id="audit-entity" value={filters.entityType} onChange={setFilter('entityType')}>
              <option value="">All entities</option>
              {ENTITY_TYPES.map((entity) => (
                <option key={entity} value={entity}>
                  {humanize(entity)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="From date" htmlFor="audit-from">
            <Input id="audit-from" type="date" value={filters.dateFrom} onChange={setFilter('dateFrom')} />
          </Field>
          <Field label="To date" htmlFor="audit-to">
            <Input id="audit-to" type="date" value={filters.dateTo} onChange={setFilter('dateTo')} />
          </Field>
        </div>

        {hasFilters ? (
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Filters are applied to the audit trail.</p>
            <Button size="sm" variant="ghost" onClick={() => setFilters({ ...INITIAL_FILTERS })}>
              Clear filters
            </Button>
          </div>
        ) : null}

        {error ? (
          <div className="px-4 py-4">
            <Alert type="error" title="Audit logs unavailable">
              {error}
            </Alert>
          </div>
        ) : null}

        {loading ? (
          <LoadingState label="Loading audit trail…" />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={FileClock}
            title="No audit events found"
            description={
              hasFilters
                ? 'No events match the current filters. Adjust the criteria and try again.'
                : 'Security and workflow events will appear here as activity happens.'
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {logs.map((log) => {
                const expanded = expandedId === log.id;
                return (
                  <li key={log.id}>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : log.id)}
                      aria-expanded={expanded}
                      className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
                    >
                      <span className="mt-0.5 text-slate-400">
                        {expanded ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone={actionTone(log.action)}>{humanize(log.action)}</Badge>
                          <span className="text-xs font-semibold text-slate-700">
                            {log.actorName || 'System / unknown actor'}
                          </span>
                          {log.actorEmail ? (
                            <span className="text-[11px] text-slate-400">{log.actorEmail}</span>
                          ) : null}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          <span>
                            Entity: <span className="font-medium text-slate-600">{humanize(log.entityType)}</span>
                            {log.entityId ? ` #${log.entityId}` : ''}
                          </span>
                          <span>{formatDateTime(log.createdAt)}</span>
                          {log.ipAddress ? <span>IP {log.ipAddress}</span> : null}
                        </span>
                      </span>
                    </button>

                    {expanded ? (
                      <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:grid-cols-2 lg:pl-11">
                        <DetailPanel label="Previous values" value={log.oldValues} />
                        <DetailPanel label="New values" value={log.newValues} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <Pagination
              meta={meta}
              page={filters.page}
              onPageChange={(page) => {
                setFilters((current) => ({ ...current, page }));
                setExpandedId(null);
              }}
              itemLabel="events"
            />
          </>
        )}
      </Card>

      <Alert type="info" title="Immutable trail">
        Audit entries are written by the backend and cannot be edited or deleted from the interface. Values shown
        here are recorded exactly as they were changed.
      </Alert>
    </div>
  );
}