import { useCallback, useEffect, useState } from 'react';
import { getLanguage } from '../i18n/languages';
import { getMetrics, type MetricsSnapshot } from '../services/api';

function fmtMs(ms: number | null): string {
  if (ms === null) return '—';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** Hidden page (/metrics): anonymous, aggregate, in-memory counters. No personal data. */
export default function MetricsScreen() {
  const [m, setM] = useState<MetricsSnapshot | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    getMetrics()
      .then((d) => {
        setM(d);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const rows: Array<[string, string | number]> = m
    ? [
        ['Sessions started', m.sessionsStarted],
        ['Extractions (speak / type)', m.extractions],
        ['Fields extracted', m.fieldsExtracted],
        ['Follow-up questions asked', m.followupsAsked],
        ['Fields confirmed in read-back', m.fieldsConfirmed],
        ['Fields corrected in read-back', m.fieldsCorrected],
        [
          'Correction rate (accuracy before read-back)',
          m.correctionRate === null ? '—' : `${(m.correctionRate * 100).toFixed(1)}%`,
        ],
        [
          'Median time: first utterance → PDF',
          `${fmtMs(m.medianMsFirstUtteranceToPdf)} (n=${m.timeToPdfSamples})`,
        ],
        ['PDFs generated', m.pdfsGenerated],
        ['Complaints drafted', m.complaintsDrafted],
      ]
    : [];

  return (
    <main className="mx-auto max-w-[720px] px-5 py-8" data-testid="metrics">
      <h1 className="text-2xl font-extrabold text-ink">Haq Saathi · Metrics</h1>
      <p className="mt-1 text-sm text-muted">
        Anonymous counters kept in server memory only (reset on restart). No transcripts, names or
        answers are recorded.{m && ` Since ${new Date(m.since).toLocaleString()}.`}
      </p>
      <button
        type="button"
        onClick={load}
        className="mt-4 min-h-touch rounded-full border border-border bg-white px-5 font-semibold text-ink shadow-soft hover:bg-stone"
      >
        Refresh
      </button>
      {failed && <p className="mt-4 text-danger">Could not load metrics.</p>}
      {m && (
        <>
          <table className="mt-6 w-full border-collapse overflow-hidden rounded-card bg-white text-start shadow-soft">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-3 text-start text-sm font-semibold text-ink-2">
                    {k}
                  </th>
                  <td
                    className="px-4 py-3 text-end font-bold tabular-nums text-ink"
                    data-testid={`metric-${k}`}
                  >
                    {v}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2 className="mt-8 text-lg font-extrabold text-ink">Languages</h2>
          <table className="mt-2 w-full border-collapse rounded-card bg-white shadow-soft">
            <tbody>
              {Object.entries(m.languages)
                .sort((a, b) => b[1] - a[1])
                .map(([code, n]) => (
                  <tr key={code} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-2 text-start font-semibold text-ink-2">
                      {getLanguage(code)?.native ?? code}{' '}
                      <span className="text-muted">({code})</span>
                    </th>
                    <td className="px-4 py-2 text-end font-bold tabular-nums">{n}</td>
                  </tr>
                ))}
              {Object.keys(m.languages).length === 0 && (
                <tr>
                  <td className="px-4 py-3 text-muted">No sessions yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
