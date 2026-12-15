import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, ListFilter, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import LoadingState from '../../components/ui/LoadingState';
import Pagination from '../../components/ui/Pagination';
import RequestTable from '../../components/requests/RequestTable';
import RequestFilters from '../../components/requests/RequestFilters';
import { useDebouncedValue, usePageTitle } from '../../hooks';
import { useAuth } from '../../context/AuthContext';
import { listRequests } from '../../services/requestApi';
import { listCategories, listTeams } from '../../services/catalogApi';
import { getErrorMessage } from '../../utils/errors';
import { OVERSIGHT_ROLES, REQUESTER_ROLES, ROLES } from '../../utils/constants';

const INITIAL_FILTERS = {
  search: '',
  status: '',
  categoryId: '',
  priority: '',
  teamId: '',
  dateFrom: '',
  dateTo: '',
  unassigned: false,
  page: 1,
  limit: 10,
};

const HEADINGS = {
  [ROLES.STUDENT]: {
    title: 'My service requests',
    description: 'Track every campus service request you have submitted and follow its full history.',
  },
  [ROLES.REQUEST_COORDINATOR]: {
    title: 'Request queue',
    description: 'Search, filter and review service requests moving through the campus workflow.',
  },
  [ROLES.SERVICE_TECHNICIAN]: {
    title: 'My assigned work',
    description: 'Service requests assigned to you, with their current workflow status and priority.',
  },
  [ROLES.SERVICE_SUPERVISOR]: {
    title: 'Service requests',
    description: 'Monitor service delivery, team workload and requests awaiting closure.',
  },
  [ROLES.SYSTEM_ADMINISTRATOR]: {
    title: 'Service requests',
    description: 'Read-only operational visibility across all campus service requests.',
  },
};

export default function RequestListPage() {
  usePageTitle('Service requests');
  const { role } = useAuth();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const debouncedSearch = useDebouncedValue(filters.search, 400);
  const [categories, setCategories] = useState([]);
  const [teams, setTeams] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [listState, setListState] = useState({
    loadedKey: '',
    requests: [],
    meta: null,
    error: '',
  });

  const isRequester = REQUESTER_ROLES.includes(role);
  const isOversight = OVERSIGHT_ROLES.includes(role);
  const heading = HEADINGS[role] || {
    title: 'Service requests',
    description: 'Requests visible to your university role.',
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      listCategories().catch(() => []),
      isOversight ? listTeams().catch(() => []) : Promise.resolve([]),
    ]).then(([categoryRows, teamRows]) => {
      if (!active) return;
      setCategories(categoryRows || []);
      setTeams(teamRows || []);
    });
    return () => {
      active = false;
    };
  }, [isOversight]);

  const queryParams = useMemo(() => {
    const params = {
      page: filters.page,
      limit: filters.limit,
      sortBy: 'createdAt',
      order: 'DESC',
    };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.status) params.status = filters.status;
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (filters.priority) params.priority = filters.priority;
    if (filters.teamId) params.teamId = filters.teamId;
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.unassigned) params.unassigned = 'true';
    return params;
  }, [filters, debouncedSearch]);

  const requestKey = `${JSON.stringify(queryParams)}|${refreshTick}`;

  useEffect(() => {
    let active = true;
    listRequests(queryParams)
      .then((result) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            requests: result.items,
            meta: result.meta,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            requests: [],
            meta: null,
            error: getErrorMessage(requestError, 'Unable to load service requests.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [queryParams, requestKey]);

  const handleRefresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = listState.loadedKey !== requestKey;
  const { requests, meta, error } = listState;

  const handleFilterChange = (patch) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={isRequester ? 'Requester workspace' : 'Campus service operations'}
        title={heading.title}
        description={heading.description}
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} loading={loading}>
              Refresh
            </Button>
            {isRequester ? (
              <Link to="/requests/new">
                <Button icon={FilePlus2}>New service request</Button>
              </Link>
            ) : null}
          </>
        }
      />

      <RequestFilters
        filters={filters}
        onChange={handleFilterChange}
        onReset={() => setFilters({ ...INITIAL_FILTERS })}
        categories={categories}
        teams={teams}
        showPriority={!isRequester}
        showTeam={isOversight}
        showDates={!isRequester}
        showUnassigned={role === ROLES.REQUEST_COORDINATOR || role === ROLES.SERVICE_SUPERVISOR}
      />

      {error ? (
        <Alert type="error" title="Requests could not be loaded">
          {error}
        </Alert>
      ) : null}

      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <ListFilter className="h-4 w-4 text-inu-700" aria-hidden="true" />
            {meta ? `${meta.total} request${meta.total === 1 ? '' : 's'} match your filters` : 'Request records'}
          </p>
          <p className="hidden text-[11px] text-slate-400 sm:block">
            Visibility is automatically limited to your assigned role.
          </p>
        </div>

        {loading ? (
          <LoadingState label="Loading service requests…" />
        ) : (
          <>
            <RequestTable
              requests={requests}
              showRequester={!isRequester}
              emptyTitle="No service requests match your filters"
              emptyDescription={
                isRequester
                  ? 'Submit a new service request or adjust your filters.'
                  : 'Try clearing filters, widening the date range or searching for a different reference.'
              }
              emptyAction={
                isRequester ? (
                  <Link to="/requests/new">
                    <Button size="sm" icon={FilePlus2}>
                      Submit a request
                    </Button>
                  </Link>
                ) : null
              }
            />
            <Pagination
              meta={meta}
              page={filters.page}
              onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
              itemLabel="requests"
            />
          </>
        )}
      </Card>
    </div>
  );
}