import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCheck,
  ClipboardList,
  Info,
  RefreshCw,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import LoadingState from '../components/ui/LoadingState';
import EmptyState from '../components/ui/EmptyState';
import { WorkspaceRail } from '../components/ui/WorkspaceMeta';
import Pagination from '../components/ui/Pagination';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationApi';
import { getErrorMessage } from '../utils/errors';
import { formatTimeAgo } from '../utils/format';
import { humanize } from '../utils/constants';

const INITIAL_FILTERS = { unreadOnly: false, page: 1, limit: 10 };

const ACCOUNT_TYPES = ['ACCOUNT_CREATED', 'ACCOUNT_STATUS_CHANGED', 'ACCOUNT_ROLE_CHANGED'];

function TypeBadge({ type }) {
  if (type === 'STATUS_CHANGED') return <Badge tone="sky">{humanize(type)}</Badge>;
  if (type === 'REQUEST_ESCALATED' || type === 'REQUEST_REJECTED') {
    return <Badge tone="rose">{humanize(type)}</Badge>;
  }
  if (type === 'REQUEST_RESOLVED' || type === 'REQUEST_CLOSED' || type === 'FEEDBACK_RECEIVED') {
    return <Badge tone="emerald">{humanize(type)}</Badge>;
  }
  if (type === 'CLARIFICATION_REQUESTED' || type === 'CLARIFICATION_RESPONDED') {
    return <Badge tone="amber">{humanize(type)}</Badge>;
  }
  if (ACCOUNT_TYPES.includes(type)) return <Badge tone="violet">{humanize(type)}</Badge>;
  return <Badge tone="slate">{humanize(type)}</Badge>;
}

export default function NotificationsPage() {
  usePageTitle('Notifications');
  const toast = useToast();
  const { unreadCount, notifyChanged, refreshUnread } = useNotifications();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [refreshTick, setRefreshTick] = useState(0);
  const [listState, setListState] = useState({
    loadedKey: '',
    notifications: [],
    meta: null,
    error: '',
  });
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  const requestKey = `${filters.page}|${filters.limit}|${filters.unreadOnly}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    listNotifications({
      page: filters.page,
      limit: filters.limit,
      unreadOnly: filters.unreadOnly ? 'true' : undefined,
    })
      .then((result) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            notifications: result.items,
            meta: result.meta,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            notifications: [],
            meta: null,
            error: getErrorMessage(requestError, 'Unable to load your notifications.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [filters.limit, filters.page, filters.unreadOnly, requestKey]);

  const handleRefresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = listState.loadedKey !== requestKey;
  const { notifications, meta, error } = listState;

  const unreadOnPage = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );

  const handleMarkRead = async (notification) => {
    if (notification.isRead) return;
    setMarkingId(notification.id);
    try {
      await markNotificationRead(notification.id);
      setListState((current) => ({
        ...current,
        notifications: current.notifications.map((item) =>
          item.id === notification.id
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item
        ),
      }));
      notifyChanged();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to mark the notification as read.'));
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      toast.success('All notifications were marked as read.');
      handleRefresh();
      await refreshUnread();
      notifyChanged();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to mark all notifications as read.'));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <PageHeader
          eyebrow="Your account"
          title="Notifications"
          description="In-application updates on workflow changes, clarification requests, assignments and account activity."
          actions={
            <>
              <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} loading={loading}>
                Refresh
              </Button>
              <Button
                icon={CheckCheck}
                onClick={handleMarkAll}
                loading={markingAll}
                disabled={unreadCount === 0}
              >
                Mark all read
              </Button>
            </>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={unreadCount > 0 ? 'gold' : 'slate'} icon={BellRing} dot>
            {unreadCount} unread
          </Badge>
          <Badge tone="slate" icon={ClipboardList}>
            {meta?.total ?? 0} matching notifications
          </Badge>
          {unreadOnPage > 0 ? <Badge tone="sky">{unreadOnPage} unread on this page</Badge> : null}
        </div>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1" role="group" aria-label="Notification filter">
              <button
                type="button"
                onClick={() => setFilters((current) => ({ ...current, unreadOnly: false, page: 1 }))}
                aria-pressed={!filters.unreadOnly}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  !filters.unreadOnly ? 'bg-white text-inu-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                All notifications
              </button>
              <button
                type="button"
                onClick={() => setFilters((current) => ({ ...current, unreadOnly: true, page: 1 }))}
                aria-pressed={filters.unreadOnly}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filters.unreadOnly ? 'bg-white text-inu-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Unread only
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Notifications refresh automatically every minute while you are signed in.
            </p>
          </div>

          {error ? (
            <div className="px-4 py-4">
              <Alert type="error" title="Notifications unavailable">
                {error}
              </Alert>
            </div>
          ) : null}

          {loading ? (
            <LoadingState label="Loading your notifications…" />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={filters.unreadOnly ? 'No unread notifications' : 'No notifications yet'}
              description={
                filters.unreadOnly
                  ? 'Everything has been read. Switch to all notifications to review earlier activity.'
                  : 'Workflow updates about your service requests and account will appear here.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={`flex flex-col gap-3 px-4 py-4 transition sm:flex-row sm:items-start ${
                    notification.isRead ? 'bg-white' : 'bg-inu-50/40'
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      notification.isRead ? 'bg-slate-100 text-slate-400' : 'bg-inu-100 text-inu-700'
                    }`}
                  >
                    {notification.isRead ? (
                      <Bell className="h-4.5 w-4.5" aria-hidden="true" />
                    ) : (
                      <BellRing className="h-4.5 w-4.5" aria-hidden="true" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm ${notification.isRead ? 'font-semibold text-slate-700' : 'font-bold text-slate-900'}`}>
                        {notification.title}
                      </p>
                      {!notification.isRead ? <Badge tone="gold">Unread</Badge> : null}
                      <TypeBadge type={notification.type} />
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{notification.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span>{formatTimeAgo(notification.createdAt)}</span>
                      {notification.requestId ? (
                        <Link to={`/requests/${notification.requestId}`} className="link font-semibold">
                          Open related request
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                    {!notification.isRead ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={markingId === notification.id}
                        onClick={() => handleMarkRead(notification)}
                      >
                        Mark read
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        Read
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <Pagination
            meta={meta}
            page={filters.page}
            onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
            itemLabel="notifications"
          />
        </Card>
      </div>

      <aside className="space-y-3" aria-label="Workspace summary">
        <WorkspaceRail />
        <Card className="px-4 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Staying informed</p>
          <p className="mt-2 text-xs leading-6 text-slate-600">
            Every status change on a service request raises an in-application notification. Open a
            notification to jump straight to the related request timeline.
          </p>
          <Link to="/requests" className="link mt-3 inline-flex text-xs font-semibold">
            View my requests
          </Link>
        </Card>
      </aside>
    </div>
  );
}