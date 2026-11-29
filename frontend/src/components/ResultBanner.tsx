/** Green banner: big number + "schemes you are eligible for" + sub line. */
export function ResultBanner({
  count,
  title,
  sub,
}: {
  count: number;
  title: string;
  sub?: string;
}) {
  return (
    <section
      data-testid="result-banner"
      className="flex items-center gap-4 rounded-card-lg bg-green p-5 text-white shadow-soft framed:px-4 framed:py-3"
    >
      <span className="text-6xl font-extrabold leading-none tabular-nums framed:text-5xl">
        {count}
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-xl font-extrabold leading-tight framed:text-lg">{title}</p>
        {sub && <p className="mt-1 break-words text-sm leading-snug text-green-soft">{sub}</p>}
      </div>
    </section>
  );
}
