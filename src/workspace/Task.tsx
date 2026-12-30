import { useRef, useEffect, useState, type ReactNode } from 'react';
export function Task({
  children,
  run,
  disabled = false,
  primary = false,
}: {
  children: ReactNode;
  run: (signal: AbortSignal) => Promise<unknown>;
  disabled?: boolean;
  primary?: boolean;
}) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => () => active.current?.abort(), []);
  return (
    <>
      <button
        type="button"
        className={primary ? 'primary' : ''}
        disabled={busy || disabled}
        onClick={async () => {
          if (active.current) return;
          const job = new AbortController();
          active.current = job;
          setBusy(true);
          setError('');
          try {
            await run(job.signal);
          } catch (e) {
            setError(
              job.signal.aborted
                ? 'Stopped. Your earlier work is still here.'
                : e instanceof Error
                  ? e.message.slice(0, 220)
                  : 'Unable to finish. Try again.',
            );
          } finally {
            active.current = null;
            setBusy(false);
          }
        }}
      >
        {busy ? 'Working…' : children}
      </button>
      {busy && run.length > 0 && (
        <button onClick={() => active.current?.abort()}>Stop waiting</button>
      )}
      {error && (
        <span className="wi-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
export function go(path: string) {
  location.hash = path;
}
export function study(id: string, tab: string, source?: string, page?: number) {
  return ['study', id, tab, ...(source ? [source, String(page ?? 1)] : [])].join('/');
}
