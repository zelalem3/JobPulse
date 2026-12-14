import { useState } from "react";
import { Download, Puzzle, ShieldAlert } from "lucide-react";

const sourceArchiveUrl =
  "https://github.com/zelalem3/JobPulse/archive/refs/heads/main.zip";

export default function BrowserExtensionInstallCard() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-violet-400/15 bg-gradient-to-r from-violet-950/50 via-slate-900 to-slate-900 p-5 shadow-lg sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="rounded-xl border border-violet-300/15 bg-violet-400/10 p-3 text-violet-300">
            <Puzzle size={22} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              JobPulse Auto Apply for your browser
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-300">
              Fill supported application forms from your saved profile and CV.
              Install the extension to use alert-based applications while your
              browser is open.
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="browser-extension-install-steps"
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-violet-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
        >
          <Download size={16} aria-hidden="true" />
          {isOpen ? "Hide install steps" : "Install extension"}
        </button>
      </div>

      <div
        id="browser-extension-install-steps"
        hidden={!isOpen}
        className="mt-5 border-t border-white/10 pt-5"
      >
        <p className="text-sm text-slate-300">
          The extension is not published in the browser stores yet, so setup is
          manual:
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-400">
          <li>
            <a
              href={sourceArchiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-violet-300 underline decoration-violet-300/40 underline-offset-4 hover:text-violet-200"
            >
              Download the JobPulse source ZIP
            </a>{" "}
            and extract it.
          </li>
          <li>
            In Brave open <code className="text-slate-200">brave://extensions</code>;
            in Chrome open <code className="text-slate-200">chrome://extensions</code>.
          </li>
          <li>
            Turn on <strong className="text-slate-200">Developer mode</strong>,
            choose <strong className="text-slate-200">Load unpacked</strong>,
            and select the extracted <code className="text-slate-200">browser-extension</code>{" "}
            folder.
          </li>
          <li>
            Sign in to JobPulse and keep the browser open for alert matching.
          </li>
        </ol>
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200/90">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Review your profile and job alerts first: auto-apply may submit
          applications automatically when a supported form passes its checks.
        </p>
      </div>
    </section>
  );
}
