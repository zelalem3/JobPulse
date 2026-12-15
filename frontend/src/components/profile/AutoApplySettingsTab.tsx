import { useEffect, useState, type FormEvent } from 'react';
import api from '../../services/axios';

const sites = [
  { id: 'linkedin', name: 'LinkedIn' },
  { id: 'hahu', name: 'Hahu' },
  { id: 'ethiojobs', name: 'EthioJobs' },
] as const;

type Site = (typeof sites)[number]['id'];

interface CredentialSummary {
  site: Site;
  login_identifier: string;
  configured: true;
}

type CredentialDraft = {
  loginIdentifier: string;
  password: string;
};

const emptyDraft = (): CredentialDraft => ({ loginIdentifier: '', password: '' });

export default function AutoApplySettingsTab() {
  const [enabled, setEnabled] = useState(false);
  const [credentials, setCredentials] = useState<Partial<Record<Site, CredentialSummary>>>({});
  const [drafts, setDrafts] = useState<Record<Site, CredentialDraft>>({
    linkedin: emptyDraft(),
    hahu: emptyDraft(),
    ethiojobs: emptyDraft(),
  });
  const [loading, setLoading] = useState(true);
  const [savingSite, setSavingSite] = useState<Site | null>(null);
  const [savingToggle, setSavingToggle] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;

    api.get('/api/auto-apply/settings')
      .then(({ data }) => {
        if (!active) return;
        setEnabled(Boolean(data.enabled));
        setCredentials(
          Object.fromEntries(
            (data.credentials as CredentialSummary[]).map((credential) => [
              credential.site,
              credential,
            ]),
          ),
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        const responseMessage = (error as { response?: { data?: { message?: string } } })
          .response?.data?.message;
        setMessage({ type: 'error', text: responseMessage || 'Could not load auto-apply settings.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateDraft = (site: Site, field: keyof CredentialDraft, value: string) => {
    setDrafts((previous) => ({
      ...previous,
      [site]: { ...previous[site], [field]: value },
    }));
  };

  const saveCredential = async (site: Site, event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingSite(site);
    setMessage(null);

    try {
      const { data } = await api.put(`/api/auto-apply/credentials/${site}`, {
        login_identifier: drafts[site].loginIdentifier,
        password: drafts[site].password,
      });
      setCredentials((previous) => ({ ...previous, [site]: data.credential }));
      setDrafts((previous) => ({ ...previous, [site]: emptyDraft() }));
      setMessage({ type: 'success', text: `${data.credential.site} credentials saved securely.` });
    } catch (error: unknown) {
      const responseMessage = (error as { response?: { data?: { message?: string } } })
        .response?.data?.message;
      setMessage({ type: 'error', text: responseMessage || 'Could not save credentials.' });
    } finally {
      setSavingSite(null);
    }
  };

  const removeCredential = async (site: Site) => {
    if (!window.confirm(`Remove your ${sites.find((item) => item.id === site)?.name} credentials?`)) {
      return;
    }

    setMessage(null);
    try {
      const { data } = await api.delete(`/api/auto-apply/credentials/${site}`);
      setCredentials((previous) => {
        const next = { ...previous };
        delete next[site];
        return next;
      });
      setEnabled(Boolean(data.enabled));
      setMessage({ type: 'success', text: data.message });
    } catch (error: unknown) {
      const responseMessage = (error as { response?: { data?: { message?: string } } })
        .response?.data?.message;
      setMessage({ type: 'error', text: responseMessage || 'Could not remove credentials.' });
    }
  };

  const updateEnabled = async (nextEnabled: boolean) => {
    setSavingToggle(true);
    setMessage(null);
    try {
      const { data } = await api.put('/api/auto-apply/settings', { enabled: nextEnabled });
      setEnabled(Boolean(data.enabled));
      setMessage({
        type: 'success',
        text: data.enabled
          ? 'Background auto-apply is enabled.'
          : 'Background auto-apply is disabled.',
      });
    } catch (error: unknown) {
      const responseMessage = (error as { response?: { data?: { message?: string } } })
        .response?.data?.message;
      setMessage({ type: 'error', text: responseMessage || 'Could not update auto-apply settings.' });
    } finally {
      setSavingToggle(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-400">Loading auto-apply settings...</p>;
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <h2 className="text-xl font-black text-white">Background auto-apply</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          The scheduled worker checks saved job alerts and uses your CV and profile. It is
          opt-in and limited to five alert-based attempts per day. Upload a CV and save
          credentials for all three sites before enabling it.
        </p>
        <label className="mt-6 flex items-center gap-3 text-sm font-bold text-slate-200">
          <input
            type="checkbox"
            checked={enabled}
            disabled={savingToggle}
            onChange={(event) => updateEnabled(event.target.checked)}
            className="h-5 w-5 accent-emerald-500"
          />
          {savingToggle ? 'Saving...' : 'Enable background auto-apply'}
        </label>
        <p className="mt-4 text-xs leading-5 text-amber-200/80">
          CAPTCHA, verification codes/MFA, blocked sites, or questions that need an answer
          not present in your profile will stop the attempt for you to handle manually.
          Job-site passwords are encrypted at rest and are never sent back by the settings API.
        </p>
      </div>

      <div className="grid gap-5">
        {sites.map(({ id, name }) => (
          <form
            key={id}
            onSubmit={(event) => saveCredential(id, event)}
            className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">{name}</h3>
                {credentials[id] ? (
                  <p className="mt-1 text-xs text-emerald-300">
                    Connected as {credentials[id]?.login_identifier}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">No credentials saved</p>
                )}
              </div>
              {credentials[id] && (
                <button
                  type="button"
                  onClick={() => removeCredential(id)}
                  className="rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/10"
                >
                  Remove
                </button>
              )}
            </div>

            <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
              <span>Email or username</span>
              <input
                type="text"
                required
                autoComplete="username"
                value={drafts[id].loginIdentifier}
                onChange={(event) => updateDraft(id, 'loginIdentifier', event.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>

            <label className="block space-y-2 text-xs font-bold uppercase tracking-wide text-slate-400">
              <span>{credentials[id] ? 'New password' : 'Password'}</span>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={drafts[id].password}
                onChange={(event) => updateDraft(id, 'password', event.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm font-semibold normal-case text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>

            <button
              type="submit"
              disabled={savingSite === id}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingSite === id ? 'Saving...' : credentials[id] ? 'Update credentials' : 'Save credentials'}
            </button>
          </form>
        ))}
      </div>

      {message && (
        <p
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            message.type === 'success'
              ? 'border-emerald-800 bg-emerald-950/60 text-emerald-300'
              : 'border-rose-800 bg-rose-950/60 text-rose-300'
          }`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
