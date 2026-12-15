import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  EyeOff,
  Megaphone,
  Pencil,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import NoticeForm from '../../components/notices/NoticeForm';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import { deleteNotice, getNotice, updateNotice } from '../../services/noticeApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDate, formatDateTime } from '../../utils/format';
import { canManageNotices } from '../../utils/constants';

const NOTICE_TONES = {
  Active: 'emerald',
  Scheduled: 'sky',
  Expired: 'slate',
  Unpublished: 'amber',
};

export default function NoticeDetailPage() {
  usePageTitle('Campus notice');
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { role } = useAuth();
  const canManage = canManageNotices(role);

  const [refreshTick, setRefreshTick] = useState(0);
  const [detailState, setDetailState] = useState({
    loadedKey: '',
    notice: null,
    error: '',
  });
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);

  const requestKey = `${id}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    getNotice(id)
      .then((result) => {
        if (active) {
          setDetailState({
            loadedKey: requestKey,
            notice: result,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setDetailState({
            loadedKey: requestKey,
            notice: null,
            error: getErrorMessage(requestError, 'Unable to load this notice.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [id, requestKey]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = detailState.loadedKey !== requestKey;
  const { notice, error } = detailState;

  const handleUpdate = async (payload) => {
    setSaving(true);
    try {
      const updated = await updateNotice(id, payload);
      setDetailState((current) => ({
        ...current,
        notice: updated,
        error: '',
      }));
      setEditOpen(false);
      toast.success('The notice was updated.');
      return true;
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to update the notice.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    setUnpublishing(true);
    try {
      await deleteNotice(id);
      toast.success('The notice was unpublished.');
      load();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to unpublish the notice.'));
    } finally {
      setUnpublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Campus notice" title="Loading notice…" />
        <Card>
          <LoadingState label="Loading the campus notice…" />
        </Card>
      </div>
    );
  }

  if (error || !notice) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Campus notice"
          title="Notice unavailable"
          actions={
            <Link to="/notices">
              <Button variant="secondary" icon={ArrowLeft}>
                Back to notices
              </Button>
            </Link>
          }
        />
        <Alert type="error" title="Unable to open this notice">
          {error || 'The notice was not found or is not available.'}
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Campus communication"
        title={notice.title}
        description={`Published ${formatDate(notice.postedDate)} · Expires ${formatDate(notice.expiryDate)}`}
        actions={
          <>
            {canManage ? (
              <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                Edit notice
              </Button>
            ) : null}
            {canManage && notice.isPublished ? (
              <Button
                variant="secondary"
                icon={EyeOff}
                loading={unpublishing}
                onClick={handleUnpublish}
                className="text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                Unpublish
              </Button>
            ) : null}
            <Button variant="secondary" icon={RefreshCw} onClick={load}>
              Refresh
            </Button>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/notices')}>
              Back
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={NOTICE_TONES[notice.status] || 'slate'} dot>
          {notice.status}
        </Badge>
        <Badge tone="slate" icon={CalendarClock}>
          {formatDate(notice.postedDate)} – {formatDate(notice.expiryDate)}
        </Badge>
        <Badge tone="sky" icon={UserRound}>
          {notice.postedByName}
        </Badge>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <CardHeader title="Notice details" icon={Megaphone} />
          <CardBody>
            <p className="whitespace-pre-line text-sm leading-7 text-slate-700">{notice.description}</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notice information" icon={CalendarClock} />
          <CardBody>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-500">Status</dt>
                <dd>
                  <Badge tone={NOTICE_TONES[notice.status] || 'slate'}>{notice.status}</Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-500">Posted by</dt>
                <dd className="text-right font-semibold text-slate-800">{notice.postedByName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-500">Posting date</dt>
                <dd className="text-right text-slate-700">{formatDate(notice.postedDate)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-500">Expiry date</dt>
                <dd className="text-right text-slate-700">{formatDate(notice.expiryDate)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-500">Last updated</dt>
                <dd className="text-right text-slate-700">{formatDateTime(notice.updatedAt)}</dd>
              </div>
            </dl>
            {!notice.isPublished ? (
              <Alert type="warning" title="Unpublished" className="mt-4">
                This notice is hidden from regular campus users until it is published again.
              </Alert>
            ) : null}
          </CardBody>
        </Card>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit campus notice"
        description="Update the notice content, dates or publication state."
        size="lg"
      >
        <NoticeForm
          initial={notice}
          submitting={saving}
          onSubmit={handleUpdate}
          onCancel={() => setEditOpen(false)}
        />
      </Modal>
    </div>
  );
}