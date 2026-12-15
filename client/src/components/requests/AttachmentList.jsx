import { useRef, useState } from 'react';
import { Download, FileText, Image, Paperclip, Trash2, Upload } from 'lucide-react';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { useToast } from '../../context/ToastContext';
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
} from '../../utils/constants';
import { formatDateTime, formatFileSize } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';
import { deleteAttachment, downloadAttachment, uploadAttachment } from '../../services/requestApi';

const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx'];

function FileIcon({ mimeType }) {
  if (mimeType?.startsWith('image/')) return <Image className="h-4 w-4" aria-hidden="true" />;
  return <FileText className="h-4 w-4" aria-hidden="true" />;
}

export default function AttachmentList({
  requestId,
  attachments = [],
  canUpload = false,
  canDelete = () => false,
  onChanged,
  locked = false,
}) {
  const toast = useToast();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!ATTACHMENT_TYPES.includes(file.type) && !EXTENSIONS.includes(extension)) {
      toast.error('Upload a JPG, PNG, WebP, PDF, DOC or DOCX file.', 'Unsupported file type');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error('The maximum evidence file size is 5 MB.', 'File too large');
      return;
    }

    setUploading(true);
    try {
      await uploadAttachment(requestId, file);
      toast.success('Evidence file uploaded.');
      await onChanged?.();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to upload the evidence file.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (attachment) => {
    setDownloadingId(attachment.id);
    try {
      await downloadAttachment(requestId, attachment);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to download the evidence file.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (attachment) => {
    setDeletingId(attachment.id);
    try {
      await deleteAttachment(requestId, attachment.id);
      toast.success('Evidence file removed.');
      setPendingDeleteId(null);
      await onChanged?.();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to remove the evidence file.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3">
      {attachments.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
          <Paperclip className="h-4 w-4 text-slate-400" aria-hidden="true" />
          No evidence files have been attached.
        </div>
      ) : (
        <ul className="space-y-2">
          {attachments.map((attachment) => {
            const deletable = canDelete(attachment);
            return (
              <li
                key={attachment.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-inu-50 text-inu-700">
                  <FileIcon mimeType={attachment.mimeType} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">{attachment.originalName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {formatFileSize(attachment.sizeBytes)} · {attachment.uploadedByName} ·{' '}
                    {formatDateTime(attachment.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleDownload(attachment)}
                    loading={downloadingId === attachment.id}
                    icon={downloadingId === attachment.id ? undefined : Download}
                  >
                    Download
                  </Button>
                  {deletable && pendingDeleteId !== attachment.id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPendingDeleteId(attachment.id)}
                      aria-label={`Remove ${attachment.originalName}`}
                      className="text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                  {deletable && pendingDeleteId === attachment.id ? (
                    <div className="flex items-center gap-1">
                      <Badge tone="rose">Remove?</Badge>
                      <Button
                        size="sm"
                        variant="danger"
                        loading={deletingId === attachment.id}
                        onClick={() => handleDelete(attachment)}
                      >
                        Yes
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPendingDeleteId(null)}>
                        No
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canUpload && !locked ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={ATTACHMENT_ACCEPT}
            onChange={handleFile}
            className="sr-only"
            id={`attachment-upload-${requestId}`}
          />
          <Button
            variant="secondary"
            size="sm"
            loading={uploading}
            icon={uploading ? undefined : Upload}
            onClick={() => fileInputRef.current?.click()}
          >
            Upload evidence
          </Button>
          <span className="text-[11px] text-slate-400">JPG, PNG, WebP, PDF, DOC or DOCX · max 5 MB</span>
        </div>
      ) : null}

      {canUpload && locked ? (
        <p className="text-[11px] text-slate-400">Evidence cannot be added to a closed or rejected request.</p>
      ) : null}
    </div>
  );
}