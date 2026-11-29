/** Dashed green card showing the live / final transcript. */
export function TranscriptCard({
  label,
  text,
  interim,
}: {
  label: string;
  text: string;
  interim?: string;
}) {
  const finalPart =
    interim && text.endsWith(interim) ? text.slice(0, -interim.length).trim() : text;
  return (
    <div
      aria-live="polite"
      data-testid="transcript"
      className="w-full rounded-card border-2 border-dashed border-green/50 bg-green-tint px-4 py-3"
    >
      <p className="text-xs font-bold uppercase tracking-wider text-green">{label}</p>
      <p className="mt-1 min-h-[1.5em] break-words text-lg leading-snug text-ink">
        {finalPart}
        {interim && <span className="text-muted"> {interim}</span>}
      </p>
    </div>
  );
}
