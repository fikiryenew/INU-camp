import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Database,
  Clock3,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
  Tags,
  Users,
  UsersRound,
  Wifi,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/FormField';
import { usePageTitle } from '../../hooks';
import { getSystemHealth } from '../../services/adminApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatHours } from '../../utils/format';
import { roleLabel } from '../../utils/constants';

const REFRESH_OPTIONS = [
  { value: '0', label: 'Manual refresh' },
  { value: '30', label: 'Every 30 seconds' },
  { value: '60', label: 'Every minute' },
];

function formatUptime(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total < 0) return '—';
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function AdminSystemHealthPage() {
  usePageTitle('System health');
  const [refreshTick, setRefreshTick] = useState(0);
  const [healthState, setHealthState] = useState({
    loadedTick: -1,
    health: null,
    error: '',
    lastUpdated: null,
  });
  const [refreshSeconds, setRefreshSeconds] = useState('60');

  useEffect(() => {
    let active = true;

    getSystemHealth()
      .then((data) => {
        if (active) {
          setHealthState({
            loadedTick: refreshTick,
            health: data,
            error: '',
            lastUpdated: new Date(),
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setHealthState((current) => ({
            loadedTick: refreshTick,
            health: current.health,
            error: getErrorMessage(requestError, 'Unable to load system health.'),
            lastUpdated: current.lastUpdated,
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [refreshTick]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const seconds = Number(refreshSeconds);
    if (!seconds) return undefined;
    const timer = window.setInterval(() => {
      setRefreshTick((tick) => tick + 1);
    }, seconds * 1000);
    return () => window.clearInterval(timer);
  }, [refreshSeconds]);

  const refreshing = healthState.loadedTick !== refreshTick;
  const loading = refreshing && !healthState.health;
  const { health, error, lastUpdated } = healthState;

  const roleRows = useMemo(() => health?.users?.byRole || [], [health]);

  const statusOk = health?.status === 'ok';
  const databaseConnected = health?.database?.status === 'connected';

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="System health"
        description="Live service status, database connectivity and platform totals. Request figures are aggregate counts only."
        actions={
          <>
            <div className="flex items-center gap-2">
              <label htmlFor="health-refresh" className="sr-only">
                Auto-refresh interval
              </label>
              <Select
                id="health-refresh"
                value={refreshSeconds}
                onChange={(event) => setRefreshSeconds(event.target.value)}
                className="h-9 w-44 text-xs"
              >
                {REFRESH_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={refreshing}>
              Refresh
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {health ? (
          <Badge tone={statusOk ? 'emerald' : 'rose'} dot icon={Activity}>
            Service {statusOk ? 'operational' : health.status || 'unknown'}
          </Badge>
        ) : null}
        {health ? (
          <Badge tone={databaseConnected ? 'emerald' : 'rose'} dot icon={Database}>
            Database {databaseConnected ? 'connected' : health.database?.status || 'unknown'}
          </Badge>
        ) : null}
        {lastUpdated ? (
          <Badge tone="slate" icon={Clock3}>
            Updated {formatDateTime(lastUpdated)}
          </Badge>
        ) : null}
        {Number(refreshSeconds) > 0 ? (
          <Badge tone="sky" icon={RefreshCw}>
            Auto-refresh {refreshSeconds}s
          </Badge>
        ) : null}
      </div>

      {error ? (
        <Alert type="error" title="Health check failed">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Card>
          <LoadingState label="Checking system health…" />
        </Card>
      ) : !health ? (
        <Card>
          <EmptyState
            icon={Server}
            title="Health data unavailable"
            description="Retry the check. If the problem persists, confirm the backend and database are running."
            action={
              <Button icon={RefreshCw} onClick={load}>
                Run check again
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Database latency"
              value={`${health.database?.latencyMs ?? '—'} ms`}
              hint={`Database status: ${health.database?.status || 'unknown'}`}
              icon={Database}
              tone={databaseConnected ? 'green' : 'rose'}
            />
            <StatCard
              label="Process uptime"
              value={formatUptime(health.uptimeSeconds)}
              hint={`Node.js ${health.nodeVersion || 'version unavailable'}`}
              icon={Server}
              tone="sky"
            />
            <StatCard
              label="Active assignments"
              value={health.activeAssignments ?? 0}
              hint="Requests currently held by a technician"
              icon={UsersRound}
              tone="amber"
            />
            <StatCard
              label="Audit events today"
              value={health.auditEventsToday ?? 0}
              hint={`${health.unreadNotifications ?? 0} unread notifications across all users`}
              icon={ShieldCheck}
              tone="violet"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="User accounts"
                description="Account totals and distribution by role."
                icon={Users}
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">{health.users?.total ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 px-3 py-2.5 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Active</p>
                    <p className="mt-1 text-xl font-extrabold text-emerald-900">{health.users?.active ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Inactive</p>
                    <p className="mt-1 text-xl font-extrabold text-amber-900">{health.users?.inactive ?? 0}</p>
                  </div>
                </div>

                {roleRows.length ? (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {roleRows.map((role) => (
                      <li key={role.roleName} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <span className="text-xs font-medium text-slate-600">
                          {role.roleDisplayName || roleLabel(role.roleName)}
                        </span>
                        <Badge tone={Number(role.total) > 0 ? 'slate' : 'amber'}>
                          {Number(role.total)} {Number(role.total) === 1 ? 'account' : 'accounts'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">No role distribution was returned.</p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Platform totals"
                description="Catalogue and request volume recorded by the backend."
                icon={Layers}
              />
              <CardBody className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" /> Requests
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">{health.requests?.total ?? 0}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {health.requests?.active ?? 0} active · {health.requests?.unassigned ?? 0} unassigned
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Completed
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">
                      {(health.requests?.resolved ?? 0) + (health.requests?.closed ?? 0)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {health.requests?.resolved ?? 0} resolved · {health.requests?.closed ?? 0} closed
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <Tags className="h-3.5 w-3.5" aria-hidden="true" /> Categories
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">{health.categories?.total ?? 0}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{health.categories?.active ?? 0} active</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <UsersRound className="h-3.5 w-3.5" aria-hidden="true" /> Teams
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900">{health.teams?.total ?? 0}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{health.teams?.active ?? 0} active</p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-5 text-slate-500">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-600">
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> Resolution performance
                  </p>
                  <p className="mt-1">
                    Average resolution time:{' '}
                    <span className="font-semibold text-slate-700">
                      {formatHours(health.requests?.averageResolutionHours)}
                    </span>
                  </p>
                </div>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Runtime checks"
              description="Connectivity and environment details reported by the API process."
              icon={Wifi}
            />
            <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">API status</p>
                <div className="mt-1.5">
                  <Badge tone={statusOk ? 'emerald' : 'rose'} dot>
                    {statusOk ? 'Operational' : health.status || 'Unknown'}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Database</p>
                <div className="mt-1.5">
                  <Badge tone={databaseConnected ? 'emerald' : 'rose'} dot>
                    {databaseConnected ? 'Connected' : health.database?.status || 'Unknown'}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Node.js</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{health.nodeVersion || '—'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 px-3.5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Uptime</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{formatUptime(health.uptimeSeconds)}</p>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}