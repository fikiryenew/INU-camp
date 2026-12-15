import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  ShieldCheck,
  Star,
  Tags,
  TrendingUp,
  UsersRound,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../components/ui/Card';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import LoadingState from '../components/ui/LoadingState';
import EmptyState from '../components/ui/EmptyState';
import { Field, Input, Select } from '../components/ui/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks';
import {
  exportReport,
  getCategoryReport,
  getOverview,
  getTeamReport,
  getTrendReport,
} from '../services/reportApi';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatHours } from '../utils/format';
import { PRIORITY_TONES, ROLES, STATUS_TONES, statusLabel } from '../utils/constants';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'teams', label: 'Teams', icon: UsersRound },
  { id: 'trends', label: 'Trends', icon: TrendingUp },
];

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: isoDate(from), to: isoDate(to) };
}

function DistributionList({ rows, labelFor, toneFor }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.total) || 0));
  if (!rows.length) {
    return <p className="py-6 text-center text-sm text-slate-500">No distribution data for this period.</p>;
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const total = Number(row.total) || 0;
        const key = row.status || row.priority;
        return (
          <div key={key}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-600">{labelFor(row)}</span>
              <span className="font-bold text-slate-900">{total}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  toneFor === 'status'
                    ? {
                        emerald: 'bg-emerald-500',
                        sky: 'bg-sky-500',
                        amber: 'bg-amber-500',
                        orange: 'bg-orange-500',
                        indigo: 'bg-indigo-500',
                        blue: 'bg-blue-500',
                        red: 'bg-red-500',
                        violet: 'bg-violet-500',
                        rose: 'bg-rose-500',
                        slate: 'bg-slate-400',
                      }[STATUS_TONES[key]] || 'bg-inu-500'
                    : { low: 'bg-slate-400', medium: 'bg-amber-500', high: 'bg-rose-500' }[PRIORITY_TONES[key]] ||
                      'bg-inu-500'
                }`}
                style={{ width: `${Math.max(2, Math.round((total / max) * 100))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TrendChart({ points }) {
  if (!points.length) {
    return <EmptyState title="No trend data" description="Trend points appear once requests fall within the reporting period." />;
  }
  const max = Math.max(1, ...points.map((point) => Math.max(point.submitted, point.resolved)));
  return (
    <div>
      <div className="flex items-end gap-1.5 overflow-x-auto pb-2" style={{ minHeight: 190 }}>
        {points.map((point) => (
          <div key={point.period} className="flex min-w-[42px] flex-1 flex-col items-center justify-end gap-1">
            <div className="flex w-full items-end justify-center gap-0.5" style={{ height: 150 }}>
              <div className="flex h-full w-1/2 items-end justify-center" title={`Submitted: ${point.submitted}`}>
                <div
                  className="w-full rounded-t bg-inu-500"
                  style={{ height: `${Math.max(2, (point.submitted / max) * 100)}%` }}
                />
              </div>
              <div className="flex h-full w-1/2 items-end justify-center" title={`Resolved: ${point.resolved}`}>
                <div
                  className="w-full rounded-t bg-gold-400"
                  style={{ height: `${Math.max(2, (point.resolved / max) * 100)}%` }}
                />
              </div>
            </div>
            <span className="max-w-[64px] truncate text-[10px] font-medium text-slate-500" title={point.period}>
              {point.period}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-inu-500" aria-hidden="true" /> Submitted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-gold-400" aria-hidden="true" /> Resolved
        </span>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  usePageTitle('Reports & analytics');
  const { role } = useAuth();
  const toast = useToast();
  const isManagement = role === ROLES.UNIVERSITY_MANAGEMENT;

  const [range, setRange] = useState(defaultRange);
  const [groupBy, setGroupBy] = useState('day');
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshTick, setRefreshTick] = useState(0);
  const [exporting, setExporting] = useState('');
  const [reportState, setReportState] = useState({
    loadedKey: '',
    overview: null,
    categories: [],
    teams: [],
    points: [],
    error: '',
  });

  const params = useMemo(
    () => ({
      from: range.from || undefined,
      to: range.to || undefined,
      groupBy,
    }),
    [range, groupBy]
  );

  const requestKey = `${range.from}|${range.to}|${groupBy}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    if (range.from && range.to && range.from > range.to) {
      Promise.resolve().then(() => {
        if (active) {
          setReportState({
            loadedKey: requestKey,
            overview: null,
            categories: [],
            teams: [],
            points: [],
            error: 'The start date must not be later than the end date.',
          });
        }
      });
      return () => {
        active = false;
      };
    }

    Promise.all([
      getOverview(params),
      getCategoryReport(params),
      getTeamReport(params),
      getTrendReport(params),
    ])
      .then(([overviewData, categoryData, teamData, trendData]) => {
        if (active) {
          setReportState({
            loadedKey: requestKey,
            overview: overviewData,
            categories: categoryData.categories || [],
            teams: teamData.teams || [],
            points: trendData.points || [],
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setReportState({
            loadedKey: requestKey,
            overview: null,
            categories: [],
            teams: [],
            points: [],
            error: getErrorMessage(requestError, 'Unable to load service reports.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [params, range.from, range.to, requestKey]);

  const handleRefresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = reportState.loadedKey !== requestKey;
  const { overview, categories, teams, points, error } = reportState;

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const filename = await exportReport(params, format);
      toast.success(`Report downloaded as ${filename}.`);
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to export the report.'));
    } finally {
      setExporting('');
    }
  };

  const totals = overview?.totals || {};
  const feedback = overview?.feedback || {};
  const rangeStart = overview?.range?.from ? formatDate(overview.range.from) : 'Beginning';
  const rangeEnd = overview?.range?.to ? formatDate(overview.range.to) : 'Today';
  const rangeLabel =
    overview?.range?.from || overview?.range?.to ? `${rangeStart} – ${rangeEnd}` : 'All recorded dates';

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={isManagement ? 'Institutional insight' : 'Service analytics'}
        title="Reports & analytics"
        description="Aggregate service performance by status, priority, category, team and period. Reports contain no individual request records."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} loading={loading}>
              Refresh
            </Button>
            <Button
              variant="secondary"
              icon={FileSpreadsheet}
              loading={exporting === 'csv'}
              disabled={Boolean(exporting)}
              onClick={() => handleExport('csv')}
            >
              Export CSV
            </Button>
            <Button
              icon={FileText}
              loading={exporting === 'pdf'}
              disabled={Boolean(exporting)}
              onClick={() => handleExport('pdf')}
            >
              Export PDF
            </Button>
          </>
        }
      />

      <Card>
        <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="From date" htmlFor="report-from">
            <Input
              id="report-from"
              type="date"
              value={range.from}
              onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))}
            />
          </Field>
          <Field label="To date" htmlFor="report-to">
            <Input
              id="report-to"
              type="date"
              value={range.to}
              onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
            />
          </Field>
          <Field label="Trend grouping" htmlFor="report-group">
            <Select id="report-group" value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            <Button variant="secondary" onClick={() => setRange(defaultRange())} className="w-full">
              Last 30 days
            </Button>
            <Button variant="ghost" onClick={() => setRange({ from: '', to: '' })} className="w-full">
              All time
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="slate" icon={Clock3}>
          Reporting period: {rangeLabel}
        </Badge>
        <Badge tone="slate" icon={ClipboardList}>
          {totals.total ?? 0} requests
        </Badge>
        {isManagement ? (
          <Badge tone="gold" icon={ShieldCheck}>
            Read-only institutional access
          </Badge>
        ) : null}
      </div>

      {error ? (
        <Alert type="error" title="Reports unavailable">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Card>
          <LoadingState label="Generating service reports…" />
        </Card>
      ) : !overview ? (
        <Card>
          <EmptyState
            icon={BarChart3}
            title="No report data available"
            description="Adjust the reporting period and try again."
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total requests" value={totals.total ?? 0} icon={ClipboardList} tone="green" />
            <StatCard label="Active requests" value={totals.active ?? 0} icon={Activity} tone="amber" />
            <StatCard label="Resolved" value={totals.resolved ?? 0} icon={CheckCircle2} tone="sky" />
            <StatCard label="Closed" value={totals.closed ?? 0} icon={ShieldCheck} tone="violet" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Unassigned" value={totals.unassigned ?? 0} icon={AlertTriangle} tone="rose" />
            <StatCard
              label="Average resolution"
              value={formatHours(totals.averageResolutionHours)}
              icon={Clock3}
              tone="gold"
            />
            <StatCard
              label="Average rating"
              value={feedback.averageRating ?? '—'}
              hint={`${feedback.totalFeedback ?? 0} feedback responses`}
              icon={Star}
              tone="gold"
            />
            <StatCard
              label="Positive feedback"
              value={feedback.positiveFeedback ?? 0}
              hint="Ratings of 4 or 5"
              icon={CheckCircle2}
              tone="emerald"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-panel">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'bg-inu-700 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <tab.icon className="h-4 w-4" aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'overview' ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Requests by status" description="Current position of every request in the workflow." icon={BarChart3} />
                <CardBody>
                  <DistributionList
                    rows={overview.statusDistribution || []}
                    labelFor={(row) => statusLabel(row.status)}
                    toneFor="status"
                  />
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Requests by priority" description="Distribution across the approved priority levels." icon={AlertTriangle} />
                <CardBody>
                  <DistributionList
                    rows={overview.priorityDistribution || []}
                    labelFor={(row) => `${row.priority?.charAt(0)?.toUpperCase() || ''}${row.priority?.slice(1) || ''}`}
                    toneFor="priority"
                  />
                </CardBody>
              </Card>
            </div>
          ) : null}

          {activeTab === 'categories' ? (
            <Card>
              <CardHeader
                title="Performance by service category"
                description="Volumes and resolution performance for each approved service category."
                icon={Tags}
              />
              <CardBody className="p-0">
                {categories.length ? (
                  <div className="overflow-x-auto">
                    <table className="table-shell">
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col">Total</th>
                          <th scope="col">Active</th>
                          <th scope="col">Resolved</th>
                          <th scope="col">Closed</th>
                          <th scope="col">Avg. resolution</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((row) => (
                          <tr key={row.categoryId}>
                            <td>
                              <p className="font-semibold text-slate-800">{row.categoryName}</p>
                              <p className="text-[11px] text-slate-400">{row.categoryCode}</p>
                            </td>
                            <td className="font-semibold">{row.total}</td>
                            <td>{row.active}</td>
                            <td>{row.resolved}</td>
                            <td>{row.closed}</td>
                            <td>{formatHours(row.averageResolutionHours)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="No category performance" description="Category data appears once requests are recorded." />
                )}
              </CardBody>
            </Card>
          ) : null}

          {activeTab === 'teams' ? (
            <Card>
              <CardHeader
                title="Team workload and performance"
                description="Assigned volumes, completions and escalations for each service team."
                icon={UsersRound}
              />
              <CardBody className="p-0">
                {teams.length ? (
                  <div className="overflow-x-auto">
                    <table className="table-shell">
                      <thead>
                        <tr>
                          <th scope="col">Team</th>
                          <th scope="col">Category</th>
                          <th scope="col">Total</th>
                          <th scope="col">Active</th>
                          <th scope="col">Completed</th>
                          <th scope="col">Escalated</th>
                          <th scope="col">Avg. resolution</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teams.map((row) => (
                          <tr key={row.teamId}>
                            <td className="font-semibold text-slate-800">{row.teamName}</td>
                            <td className="text-slate-600">{row.categoryName}</td>
                            <td className="font-semibold">{row.total}</td>
                            <td>{row.active}</td>
                            <td>{row.completed}</td>
                            <td>{row.escalated}</td>
                            <td>{formatHours(row.averageResolutionHours)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="No team performance" description="Team data appears once requests are assigned." />
                )}
              </CardBody>
            </Card>
          ) : null}

          {activeTab === 'trends' ? (
            <Card>
              <CardHeader
                title="Submission and resolution trend"
                description={`Requests submitted and resolved per ${groupBy}.`}
                icon={TrendingUp}
              />
              <CardBody>
                <TrendChart points={points} />
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-slate-500">
                Exports contain the same aggregate figures shown above for the selected reporting period. No
                personal request details are included.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  loading={exporting === 'csv'}
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport('csv')}
                >
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Download}
                  loading={exporting === 'pdf'}
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport('pdf')}
                >
                  PDF
                </Button>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}