import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FilePlus2,
  Layers,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Star,
  Tags,
  Users,
  UsersRound,
  Wrench,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../components/ui/Card';
import StatCard from '../components/ui/StatCard';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import LoadingState from '../components/ui/LoadingState';
import EmptyState from '../components/ui/EmptyState';
import { WorkspaceStatusStrip } from '../components/ui/WorkspaceMeta';
import RequestTable from '../components/requests/RequestTable';
import { usePageTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { getDashboard } from '../services/dashboardApi';
import { getErrorMessage } from '../utils/errors';
import { formatHours, formatDate } from '../utils/format';
import {
  REQUESTER_ROLES,
  ROLES,
  roleLabel,
} from '../utils/constants';

function ManagementSummary({ data }) {
  const summary = data.summary || {};
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total requests" value={summary.total ?? 0} icon={ClipboardList} tone="green" />
        <StatCard label="Active requests" value={summary.active ?? 0} icon={Activity} tone="amber" />
        <StatCard label="Resolved" value={summary.resolved ?? 0} icon={CheckCircle2} tone="sky" />
        <StatCard label="Closed" value={summary.closed ?? 0} icon={ShieldCheck} tone="violet" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Unassigned" value={summary.unassigned ?? 0} icon={AlertTriangle} tone="rose" />
        <StatCard
          label="Average resolution"
          value={formatHours(summary.averageResolutionHours)}
          icon={Clock3}
          tone="gold"
        />
        <StatCard
          label="Average service rating"
          value={data.feedback?.averageRating ?? '—'}
          hint={`${data.feedback?.totalFeedback ?? 0} feedback responses`}
          icon={Star}
          tone="gold"
        />
        <StatCard
          label="Feedback received"
          value={data.feedback?.totalFeedback ?? 0}
          hint={`${data.feedback?.positiveFeedback ?? 0} rated 4 or 5`}
          icon={Sparkles}
          tone="green"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Requests by service category"
            description="Aggregate request volumes across the approved service categories."
            icon={Tags}
          />
          <CardBody className="p-0">
            {data.byCategory?.length ? (
              <div className="overflow-x-auto">
                <table className="table-shell">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      <th scope="col">Total</th>
                      <th scope="col">Active</th>
                      <th scope="col">Resolved</th>
                      <th scope="col">Avg. hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCategory.map((row) => (
                      <tr key={row.categoryId}>
                        <td className="font-semibold text-slate-800">{row.categoryName}</td>
                        <td>{row.total}</td>
                        <td>{row.active}</td>
                        <td>{row.resolved}</td>
                        <td>{formatHours(row.averageResolutionHours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No category data yet" description="Category performance appears once requests are submitted." />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Status distribution"
            description="Current service request position across the approved workflow."
            icon={BarChart3}
          />
          <CardBody className="space-y-2.5">
            {[
              ['submitted', 'Submitted'],
              ['underReview', 'Under review'],
              ['awaitingInformation', 'Awaiting information'],
              ['assigned', 'Assigned'],
              ['inProgress', 'In progress'],
              ['escalated', 'Escalated'],
              ['resolved', 'Resolved'],
              ['closed', 'Closed'],
              ['reopened', 'Reopened'],
              ['rejected', 'Rejected'],
            ].map(([key, label]) => {
              const total = Number(summary[key] || 0);
              return (
                <div key={key} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-semibold text-slate-900">{total}</span>
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <Alert type="info" title="Read-only institutional oversight">
        University Management has aggregate reporting access only. Individual request records are not
        available to this role.
      </Alert>
    </div>
  );
}

function DashboardBody({ data, role }) {
  if (role === ROLES.UNIVERSITY_MANAGEMENT) {
    return <ManagementSummary data={data} />;
  }

  const summary = data.summary || {};
  const recent = data.recent || [];
  const isRequester = REQUESTER_ROLES.includes(role);
  const isTechnician = role === ROLES.SERVICE_TECHNICIAN;
  const isCoordinator = role === ROLES.REQUEST_COORDINATOR;
  const isSupervisor = role === ROLES.SERVICE_SUPERVISOR;
  const isAdmin = role === ROLES.SYSTEM_ADMINISTRATOR;

  return (
    <div className="space-y-6">
      {isRequester ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="My requests" value={summary.total ?? 0} icon={ClipboardList} tone="green" to="/requests" />
            <StatCard label="Active" value={summary.active ?? 0} icon={Activity} tone="sky" to="/requests" />
            <StatCard label="Awaiting information" value={summary.awaitingInformation ?? 0} icon={CalendarClock} tone="amber" to="/requests" />
            <StatCard
              label="Completed"
              value={(summary.resolved ?? 0) + (summary.closed ?? 0)}
              icon={CheckCircle2}
              tone="violet"
              to="/requests"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned" value={summary.assigned ?? 0} icon={UsersRound} tone="indigo" />
            <StatCard label="In progress" value={summary.inProgress ?? 0} icon={Wrench} tone="blue" />
            <StatCard label="Escalated" value={summary.escalated ?? 0} icon={AlertTriangle} tone="rose" />
            <StatCard label="Resolved" value={summary.resolved ?? 0} icon={ShieldCheck} tone="green" />
          </div>
        </>
      ) : null}

      {isTechnician ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned work" value={summary.assigned ?? 0} icon={ClipboardList} tone="sky" to="/requests" />
            <StatCard label="In progress" value={summary.inProgress ?? 0} icon={Wrench} tone="blue" to="/requests" />
            <StatCard label="Escalated" value={summary.escalated ?? 0} icon={AlertTriangle} tone="rose" to="/requests" />
            <StatCard label="Resolved" value={summary.resolved ?? 0} icon={CheckCircle2} tone="green" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active workload"
              value={(summary.assigned ?? 0) + (summary.inProgress ?? 0) + (summary.escalated ?? 0)}
              icon={Activity}
              tone="amber"
            />
            <StatCard label="Awaiting closure" value={summary.resolved ?? 0} icon={ShieldCheck} tone="gold" />
            <StatCard label="Closed" value={summary.closed ?? 0} icon={CheckCircle2} tone="slate" />
            <StatCard label="Total assignments" value={summary.total ?? 0} icon={Layers} tone="green" />
          </div>
        </>
      ) : null}

      {isCoordinator || isSupervisor ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total requests" value={summary.total ?? 0} icon={ClipboardList} tone="green" to="/requests" />
            <StatCard label={isSupervisor ? 'Awaiting review' : 'Awaiting review'} value={summary.awaitingReview ?? 0} icon={CalendarClock} tone="amber" to="/requests" />
            <StatCard label="Unassigned" value={summary.unassigned ?? 0} icon={AlertTriangle} tone="rose" to="/requests" />
            <StatCard label="Active work" value={summary.activeWork ?? 0} icon={Wrench} tone="sky" to="/requests" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Awaiting information" value={summary.awaitingInformation ?? 0} icon={Bell} tone="orange" />
            <StatCard label="Escalated" value={summary.escalated ?? 0} icon={AlertTriangle} tone="red" to="/requests" />
            <StatCard label="Completed" value={summary.completed ?? 0} icon={CheckCircle2} tone="emerald" />
            <StatCard label="Assigned requests" value={summary.activeWork ?? 0} icon={UsersRound} tone="indigo" />
          </div>
        </>
      ) : null}

      {isAdmin ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="User accounts" value={summary.totalUsers ?? 0} icon={Users} tone="green" to="/admin/users" />
            <StatCard label="Active accounts" value={summary.activeUsers ?? 0} icon={CheckCircle2} tone="sky" />
            <StatCard label="Service requests" value={summary.totalRequests ?? 0} icon={ClipboardList} tone="amber" to="/requests" />
            <StatCard label="Active requests" value={summary.activeRequests ?? 0} icon={Activity} tone="gold" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Service categories" value={summary.activeCategories ?? 0} icon={Tags} tone="violet" to="/admin/categories" />
            <StatCard label="Service teams" value={summary.activeTeams ?? 0} icon={UsersRound} tone="indigo" to="/admin/teams" />
            <StatCard label="Audit events today" value={summary.auditEventsToday ?? 0} icon={ShieldCheck} tone="slate" to="/admin/audit-logs" />
            <StatCard label="Resolved requests" value={summary.resolvedRequests ?? 0} icon={Wrench} tone="emerald" />
          </div>
        </>
      ) : null}

      {isAdmin && data.usersByRole?.length ? (
        <Card>
          <CardHeader title="Accounts by role" description="Active and inactive accounts across the eight university roles." icon={Users} />
          <CardBody className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {data.usersByRole.map((row) => (
              <div key={row.roleName} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-600">{row.roleDisplayName || roleLabel(row.roleName)}</span>
                <span className="text-sm font-bold text-slate-900">{row.total}</span>
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}

      {(isRequester || isTechnician) ? (
        <Card>
          <CardHeader
            title={isRequester ? 'My recent requests' : 'My recent assigned work'}
            description="The latest requests you are directly involved with."
            icon={ClipboardList}
            actions={
              <Link to={isRequester ? '/requests/new' : '/requests'}>
                <Button size="sm" variant="secondary" icon={isRequester ? FilePlus2 : ArrowRight}>
                  {isRequester ? 'New request' : 'View all work'}
                </Button>
              </Link>
            }
          />
          <CardBody className="p-0">
            <RequestTable
              requests={recent}
              showRequester={isTechnician}
              emptyTitle={isRequester ? 'No service requests yet' : 'No assigned work yet'}
              emptyDescription={
                isRequester
                  ? 'Submit your first request to begin tracking a campus service issue.'
                  : 'Assigned service work will appear here once a coordinator dispatches a request.'
              }
            />
          </CardBody>
        </Card>
      ) : null}

      {isCoordinator || isSupervisor ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader
              title={isCoordinator ? 'Requests needing review' : 'Recent escalations'}
              description="Open the request queue to review, assign and track work."
              icon={ClipboardList}
              actions={
                <Link to="/requests" className="link text-xs">
                  Open queue
                </Link>
              }
            />
            <CardBody className="p-0">
              <RequestTable
                requests={recent}
                showRequester
                emptyTitle="No records to show"
                emptyDescription="Requests will appear here as they enter the service workflow."
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={isCoordinator ? 'Escalated requests' : 'Resolved requests awaiting closure'}
              description={
                isCoordinator
                  ? 'Requests that need supervisor attention or extra coordination.'
                  : 'Resolved requests requiring supervisor verification before closure.'
              }
              icon={isSupervisor ? CheckCircle2 : AlertTriangle}
            />
            <CardBody className="p-0">
              <RequestTable
                requests={isSupervisor ? data.awaitingClosure || [] : data.escalated || []}
                showRequester
                emptyTitle={isSupervisor ? 'Nothing awaiting closure' : 'No escalated requests'}
                emptyDescription={
                  isSupervisor
                    ? 'Resolved work will appear here for final verification and closure.'
                    : 'Escalated requests will be highlighted here.'
                }
              />
            </CardBody>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export default function DashboardPage() {
  usePageTitle('Dashboard');
  const { user, role } = useAuth();
  const [dashboardState, setDashboardState] = useState({
    loadedRole: null,
    data: null,
    error: '',
  });

  useEffect(() => {
    let active = true;
    getDashboard()
      .then((result) => {
        if (active) {
          setDashboardState({ loadedRole: role, data: result, error: '' });
        }
      })
      .catch((requestError) => {
        if (active) {
          setDashboardState({
            loadedRole: role,
            data: null,
            error: getErrorMessage(requestError, 'Unable to load your dashboard.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [role]);

  const loading = dashboardState.loadedRole !== role;
  const { data, error } = dashboardState;

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campus Services Portal"
        title={`${greeting}, ${user?.fullName?.split(' ')[0] || 'there'}`}
        description={`Signed in as ${roleLabel(role)}. Your dashboard shows only the work your role is authorised to access.`}
        actions={
          <>
            <Link to="/notices">
              <Button variant="secondary" icon={Megaphone}>
                Service notices
              </Button>
            </Link>
            {REQUESTER_ROLES.includes(role) ? (
              <Link to="/requests/new">
                <Button icon={FilePlus2}>Submit Request</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <WorkspaceStatusStrip />

      {loading ? (
        <Card>
          <LoadingState label="Loading your role dashboard…" />
        </Card>
      ) : error ? (
        <Alert type="error" title="Dashboard unavailable">
          {error}
        </Alert>
      ) : data ? (
        <DashboardBody data={data} role={role} />
      ) : (
        <EmptyState title="No dashboard data" description="The dashboard returned no information for this account." />
      )}

      {data && role !== ROLES.UNIVERSITY_MANAGEMENT ? (
        <p className="text-[11px] text-slate-400">
          Last loaded {formatDate(new Date())}. Access is enforced by your assigned university role and the
          CampServe API.
        </p>
      ) : null}
    </div>
  );
}