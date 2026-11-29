import { useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { ReplayButton } from './ReplayButton';
import { CheckIcon, DocumentIcon, SpinnerIcon, XIcon } from './icons';

export interface DocumentPhotos {
  /** Document keys that can take a photo (e.g. 'doc.aadhaar'). */
  keys: string[];
  /** doc key → image data URL. */
  photos: Record<string, string>;
  onPick: (key: string, file: File) => Promise<void>;
  onRemove: (key: string) => void;
}

/**
 * "Take these papers" card: icon + document name rows. With `attach`, each
 * row can also take a photo of that paper (camera or gallery) for the PDF.
 */
export function DocumentList({
  title,
  items,
  speakText,
  attach,
}: {
  title: string;
  /** Display names; with `attach`, in the same order as attach.keys. */
  items: string[];
  speakText?: string;
  attach?: DocumentPhotos;
}) {
  return (
    <section
      className="rounded-card bg-white p-4 shadow-soft framed:py-3"
      data-testid="document-list"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 break-words text-lg font-extrabold text-ink framed:text-base">
          {title}
        </h3>
        {/* In the laptop phone frame, "listen again" sits on the title row to save height. */}
        {speakText && (
          <ReplayButton
            text={speakText}
            className="hidden shrink-0 framed:inline-flex framed:min-h-[36px] framed:py-1"
          />
        )}
      </div>
      <ul className="mt-2 divide-y divide-border framed:mt-1">
        {items.map((d, i) => {
          const key = attach?.keys[i];
          return (
            <li
              key={d}
              className="flex flex-wrap items-center gap-3 py-3 framed:gap-2 framed:py-0.5"
            >
              {key && attach?.photos[key] ? (
                <img
                  src={attach.photos[key]}
                  alt={d}
                  className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover framed:h-8 framed:w-8"
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone text-ink-2 framed:h-8 framed:w-8 framed:[&_svg]:h-5 framed:[&_svg]:w-5">
                  <DocumentIcon size={22} />
                </span>
              )}
              <span className="min-w-0 flex-1 break-words text-base text-ink framed:text-sm">
                {d}
              </span>
              {key && attach && <PhotoControls docKey={key} name={d} attach={attach} />}
            </li>
          );
        })}
      </ul>
      {speakText && <ReplayButton text={speakText} className="mt-2 framed:hidden" />}
    </section>
  );
}

function PhotoControls({
  docKey,
  name,
  attach,
}: {
  docKey: string;
  name: string;
  attach: DocumentPhotos;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const has = Boolean(attach.photos[docKey]);
  const id = docKey.replace(/\./g, '-');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await attach.onPick(docKey, file);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = ''; // allow picking the same file again
    }
  };

  return (
    <div className="flex items-center gap-1">
      {/* No `capture`: phones offer both camera and gallery. */}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid={`photo-input-${id}`}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {has && (
        <span className="sr-only" data-testid={`photo-added-${id}`}>
          {t('doc.photo_added')}
        </span>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        data-testid={`photo-add-${id}`}
        aria-label={`${has ? t('doc.change_photo') : t('doc.add_photo')}: ${name}`}
        className={`inline-flex min-h-touch items-center gap-1.5 rounded-full px-3 text-sm font-semibold framed:min-h-[34px] framed:text-xs ${
          has ? 'text-green' : 'border-2 border-green/60 text-green'
        }`}
      >
        {busy ? <SpinnerIcon size={16} /> : has ? <CheckIcon size={16} /> : null}
        {has ? t('doc.change_photo') : t('doc.add_photo')}
      </button>
      {has && (
        <button
          type="button"
          onClick={() => attach.onRemove(docKey)}
          data-testid={`photo-remove-${id}`}
          aria-label={`${t('doc.remove_photo')}: ${name}`}
          className="inline-flex min-h-touch min-w-touch items-center justify-center rounded-full text-muted framed:min-h-[34px] framed:min-w-[34px]"
        >
          <XIcon size={18} />
        </button>
      )}
    </div>
  );
}
