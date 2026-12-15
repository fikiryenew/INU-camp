import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Megaphone, Plus, RefreshCw, UserRound } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Pagination from '../../components/ui/Pagination';
import NoticeForm from '../../components/notices/NoticeForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import { createNotice, listNotices } from '../../services/noticeApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';
import { canManageNotices } from '../../utils/constants';

const NOTICE_TONES = {
  Active: 'emerald',
  Scheduled: 'sky',
  Expired: 'slate',
  Unpublished: 'amber',
};

export default function NoticesListPage() {
  usePageTitle('Campus notices');
  const { role } = useAuth();
  const toast = useToast();
  const canManage = canManageNotices(role);

  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [listState, setListState] = useState({
    loadedKey: '',
    notices: [],
    meta: null,
    error: '',
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const requestKey = `${canManage}|${page}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    listNotices({
      page,
      limit: 8,
      includeUnpublished: canManage ? 'true' : undefined,
    })
      .then((result) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            notices: result.items,
            meta: result.meta,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            notices: [],
            meta: null,
            error: getErrorMessage(requestError, 'Unable to load campus notices.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [canManage, page, requestKey]);

  const handleRefresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = listState.loadedKey !== requestKey;
  const { notices, meta, error } = listState;

  const handleCreate = async (payload) => {
    setCreating(true);
    try {
      await createNotice(payload);
      toast.success('The campus notice was created.');
      setCreateOpen(false);
      setPage(1);
      handleRefresh();
      return true;
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to create the notice.'));
      return false;
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Campus communication"
        title="Campus notices"
        description={
          canManage
            ? 'Publish official service notices and manage scheduled or unpublished announcements.'
            : 'Official service announcements published by the university service teams.'
        }
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh} loading={loading}>
              Refresh
            </Button>
            {canManage ? (
              <Button icon={Plus} onClick={() => setCreateOpen(true)}>
                New notice
              </Button>
            ) : null}
          </>
        }
      />

      {error ? (
        <Alert type="error" title="Notices unavailable">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Card>
          <LoadingState label="Loading campus notices…" />
        </Card>
      ) : notices.length === 0 ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No campus notices"
            description={
              canManage
                ? 'Publish the first notice to inform the campus community about service changes.'
                : 'There are no active notices at the moment. Check back later.'
            }
            action={
              canManage ? (
                <Button icon={Plus} onClick={() => setCreateOpen(true)}>
                  Publish a notice
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {notices.map((notice) => (
              <Card key={notice.id} className="flex flex-col transition hover:border-inu-200 hover:shadow-lift">
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Badge tone={NOTICE_TONES[notice.status] || 'slate'} dot>
                      {notice.status}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDate(notice.postedDate)} – {formatDate(notice.expiryDate)}
                    </span>
                  </div>
                  <Link to={`/notices/${notice.id}`} className="mt-3 block">
                    <h2 className="line-clamp-2 text-base font-bold text-slate-900 transition hover:text-inu-700">
                      {notice.title}
                    </h2>
                  </Link>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">{notice.description}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                      {notice.postedByName}
                    </span>
                    <Link to={`/notices/${notice.id}`} className="link text-xs">
                      Read full notice
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <Pagination meta={meta} page={page} onPageChange={setPage} itemLabel="notices" />
          </Card>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish a campus notice"
        description="Notices are visible to signed-in students and staff while published and within their dates."
        size="lg"
      >
        <NoticeForm
          submitting={creating}
          onSubmit={handleCreate}
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>
    </div>
  );
}