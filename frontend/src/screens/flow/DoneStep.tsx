import { useEffect, useState } from 'react';
import { DocumentList } from '../../components/DocumentList';
import { ErrorBanner } from '../../components/ErrorBanner';
import { InfoNote } from '../../components/InfoNote';
import { CheckIcon, DownloadIcon, SpinnerIcon } from '../../components/icons';
import { ProgressBar } from '../../components/ProgressBar';
import { useVoice } from '../../hooks/voiceContext';
import { ComplaintLink } from '../../components/ComplaintLink';
import { useI18n } from '../../i18n/context';
import { photoToJpeg } from '../../lib/image';
import { ApiError, downloadPdf, type PdfField } from '../../services/api';
import type { SchemeInfo } from '../../services/types';

/** Not papers you can photograph. */
const NO_PHOTO = new Set(['doc.mobile_number']);

/** Step 5: form ready — documents to carry, PDF download, next scheme. */
export function DoneStep({
  scheme,
  fields,
  nextScheme,
  onNext,
  onStartOver,
  onDownloaded,
  onComplaint,
}: {
  scheme: SchemeInfo;
  fields: PdfField[];
  nextScheme: SchemeInfo | null;
  onNext: () => void;
  onStartOver: () => void;
  onDownloaded?: () => void;
  onComplaint: () => void;
}) {
  const { t, lang } = useI18n();
  const voice = useVoice();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const docs = scheme.documents.map((d) => t(d));
  // Photos live only in this screen's memory; they're sent once, to build the PDF.
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoKeys = scheme.documents.map((d) => (NO_PHOTO.has(d) ? '' : d));
  const onPick = async (key: string, file: File) => {
    setPhotoError(null);
    try {
      const url = await photoToJpeg(file);
      setPhotos((p) => ({ ...p, [key]: url }));
    } catch {
      setPhotoError(t('doc.photo_failed'));
    }
  };
  const onRemove = (key: string) =>
    setPhotos((p) => {
      const next = { ...p };
      delete next[key];
      return next;
    });
  const needsAadhaar = scheme.documents.some((d) => d.startsWith('doc.aadhaar'));
  const spoken = `${t('done.spoken')} ${docs.join(', ')}.`;

  useEffect(() => {
    voice.speak(spoken);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per scheme
  }, [scheme.id]);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const attachments = scheme.documents
        .filter((d) => photos[d])
        .map((d) => ({ doc: d, dataUrl: photos[d] }));
      await downloadPdf({
        type: 'application',
        lang,
        scheme: scheme.id,
        fields,
        ...(attachments.length ? { attachments } : {}),
      });
      onDownloaded?.();
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.pdf_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex flex-1 flex-col" data-testid="done">
      <ProgressBar current={5} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 framed:gap-2 framed:pb-3">
        <section className="flex flex-col items-center rounded-card-lg bg-white px-5 py-6 text-center shadow-soft framed:flex-row framed:gap-3 framed:px-4 framed:py-3 framed:text-start">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-green text-white framed:h-11 framed:w-11 framed:[&_svg]:h-6 framed:[&_svg]:w-6">
            <CheckIcon size={48} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <h2 className="mt-4 break-words text-2xl font-extrabold text-ink framed:mt-0 framed:text-lg framed:leading-tight">
              {t('done.title')}
            </h2>
            <p className="mt-1 break-words text-base text-ink-2 framed:mt-0 framed:text-sm">
              {t('done.subtitle', { scheme: t(scheme.nameKey), n: fields.length })}
            </p>
          </div>
        </section>

        <DocumentList
          title={t('done.docs_title')}
          items={docs}
          speakText={spoken}
          attach={{ keys: photoKeys, photos, onPick, onRemove }}
        />
        <InfoNote testId="photo-note">
          {t('doc.photo_note')}
          {needsAadhaar && <span className="mt-1 block">{t('doc.mask_aadhaar')}</span>}
        </InfoNote>
        {photoError && <ErrorBanner message={photoError} onDismiss={() => setPhotoError(null)} />}

        {error && (
          <ErrorBanner message={error} onRetry={download} onDismiss={() => setError(null)} />
        )}

        <button
          type="button"
          onClick={download}
          disabled={busy}
          data-testid="download-pdf"
          className="inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-green framed:min-h-[50px] px-6 text-lg font-extrabold text-white shadow-soft hover:bg-green-dark disabled:opacity-70"
        >
          {busy ? <SpinnerIcon size={26} /> : <DownloadIcon size={26} />}
          <span className="break-words">{busy ? t('done.downloading') : t('done.download')}</span>
        </button>

        {nextScheme && (
          <button
            type="button"
            onClick={onNext}
            data-testid="next-scheme"
            className="min-h-[56px] break-words rounded-full border-[2.5px] border-saffron framed:min-h-[46px] framed:text-base bg-saffron-tint px-6 text-lg font-bold text-saffron-text"
          >
            {t('done.next_scheme', { scheme: t(nextScheme.nameKey) })}
          </button>
        )}
        {/* Side by side inside the laptop phone frame, stacked on phones. */}
        <div className="flex flex-col items-center gap-4 framed:flex-row-reverse framed:justify-between framed:gap-2">
          <button
            type="button"
            onClick={onStartOver}
            className="min-h-touch px-4 text-base font-semibold text-muted underline underline-offset-4 framed:px-2 framed:text-sm"
          >
            {t('done.start_over')}
          </button>
          <ComplaintLink onClick={onComplaint} />
        </div>
        <InfoNote>{t('common.disclaimer')}</InfoNote>
      </div>
    </main>
  );
}
