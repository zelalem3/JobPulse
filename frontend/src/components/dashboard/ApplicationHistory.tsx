import { useCallback, useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  Clock3,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import api from "../../services/axios";

interface FilledField {
  label: string;
  name?: string | null;
  value: string;
}

interface JobSnapshot {
  title?: string | null;
  company?: string | null;
  description?: string | null;
  location?: string | null;
  source?: string | null;
  url?: string | null;
}

interface ApplicationAttempt {
  id: number;
  status: string;
  source?: string | null;
  site?: string | null;
  message?: string | null;
  created_at: string;
  completed_at?: string | null;
  job_snapshot?: JobSnapshot | null;
  filled_fields?: FilledField[] | null;
  job?: {
    title?: string | null;
    description?: string | null;
    location?: string | null;
    company?: { name?: string | null } | null;
  } | null;
}

interface HistoryResponse {
  data: ApplicationAttempt[];
  next_page_url: string | null;
}

const statusLabels: Record<string, string> = {
  starting: "In progress",
  submitted: "Submitted",
  submitted_unverified: "Submitted — unverified",
  blocked: "Blocked",
  failed: "Failed",
};

const statusStyles: Record<string, string> = {
  starting: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  submitted: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  submitted_unverified: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  blocked: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  failed: "border-slate-500/30 bg-slate-500/10 text-slate-300",
};

function ApplicationRecord({ attempt }: { attempt: ApplicationAttempt }) {
  const job = attempt.job_snapshot;
  const title = job?.title || attempt.job?.title || "Job application";
  const company = job?.company || attempt.job?.company?.name;
  const description = job?.description || attempt.job?.description;
  const location = job?.location || attempt.job?.location;
  const fields = attempt.filled_fields ?? [];

  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="break-words text-base font-bold text-white">{title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
            {company && (
              <span className="inline-flex items-center gap-1.5">
                <BriefcaseBusiness size={14} aria-hidden="true" />
                {company}
              </span>
            )}
            {location && <span>{location}</span>}
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={14} aria-hidden="true" />
              {new Date(attempt.created_at).toLocaleString()}
            </span>
            {attempt.site && <span>{attempt.site}</span>}
            <span>{attempt.source === "manual" ? "Started manually" : "Job alert"}</span>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
            statusStyles[attempt.status] ?? statusStyles.failed
          }`}
        >
          {statusLabels[attempt.status] ?? attempt.status}
        </span>
      </div>

      {attempt.message && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-400">
          {attempt.message}
        </p>
      )}

      <details className="group mt-4 border-t border-slate-800 pt-4">
        <summary className="cursor-pointer list-none text-sm font-semibold text-indigo-300 marker:hidden">
          <span className="inline-flex items-center gap-2">
            <FileText size={15} aria-hidden="true" />
            Inspect saved application details
            <span className="font-normal text-slate-500">
              ({fields.length} fields)
            </span>
          </span>
        </summary>
        <div className="mt-4 space-y-5">
          {description && (
            <section>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Job description saved at application time
              </h4>
              <p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-4 text-sm leading-6 text-slate-300">
                {description}
              </p>
            </section>
          )}

          <section>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Information JobPulse filled
            </h4>
            {fields.length ? (
              <dl className="divide-y divide-slate-800 rounded-xl border border-slate-800">
                {fields.map((field, index) => (
                  <div
                    className="grid gap-1 p-3 sm:grid-cols-[minmax(10rem,0.7fr)_minmax(0,1.3fr)] sm:gap-4"
                    key={`${field.name ?? field.label}-${index}`}
                  >
                    <dt className="break-words text-sm font-semibold text-slate-300">
                      {field.label}
                    </dt>
                    <dd className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm text-slate-400">
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-slate-500">
                No form fields were recorded for this attempt.
              </p>
            )}
          </section>
        </div>
      </details>
    </article>
  );
}

export default function ApplicationHistory() {
  const [attempts, setAttempts] = useState<ApplicationAttempt[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);

      try {
        const response = await api.get<HistoryResponse>(
          "/api/auto-apply/attempts",
          { params: { page: targetPage } }
        );
        const rows = response.data.data;
        setAttempts((current) => (append ? [...current, ...rows] : rows));
        setPage(targetPage);
        setHasMore(Boolean(response.data.next_page_url));
      } catch (requestError) {
        console.error("Could not load application history:", requestError);
        setError("Application history could not be loaded. Please try again.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadPage(1, false);
  }, [loadPage]);

  useEffect(() => {
    const handleApplicationReport = (event: MessageEvent) => {
      if (
        event.source === window &&
        event.origin === window.location.origin &&
        event.data?.source === "jobpulse-extension" &&
        event.data?.type === "AUTO_APPLY_REPORT"
      ) {
        void loadPage(1, false);
      }
    };

    window.addEventListener("message", handleApplicationReport);
    return () => window.removeEventListener("message", handleApplicationReport);
  }, [loadPage]);

  return (
    <section className="space-y-5" aria-labelledby="application-history-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id="application-history-title"
            className="text-xl font-black tracking-tight text-white"
          >
            Application history
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Review each job and the form values JobPulse inserted. CV files are not copied into this history.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-sm font-semibold text-slate-300 transition hover:border-indigo-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          onClick={() => void loadPage(1, false)}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-slate-400">
          <Loader2 className="animate-spin text-indigo-400" size={18} />
          Loading application history...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5 text-sm text-rose-200">
          <p>{error}</p>
          <button
            type="button"
            className="mt-3 font-semibold underline underline-offset-4"
            onClick={() => void loadPage(1, false)}
          >
            Try again
          </button>
        </div>
      ) : attempts.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
          No application attempts yet. Applications started from JobPulse will appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {attempts.map((attempt) => (
            <ApplicationRecord key={attempt.id} attempt={attempt} />
          ))}
          {hasMore && (
            <button
              type="button"
              disabled={loadingMore}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-indigo-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void loadPage(page + 1, true)}
            >
              {loadingMore && <Loader2 className="animate-spin" size={16} />}
              Load older applications
            </button>
          )}
        </div>
      )}
    </section>
  );
}
