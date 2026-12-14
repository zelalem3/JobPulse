import type { ChangeEvent, FormEvent } from "react";
import { ShieldCheck } from "lucide-react";

interface PasswordFields {
  current_password: string;
  password: string;
  password_confirmation: string;
}

interface PasswordMessage {
  type: "success" | "error";
  text: string;
}

interface ProfileSecurityTabProps {
  passwords: PasswordFields;
  passLoading: boolean;
  passMessage: PasswordMessage | null;
  onPasswordChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (event: FormEvent) => void;
}

export default function ProfileSecurityTab({
  passwords,
  passLoading,
  passMessage,
  onPasswordChange,
  onSubmit,
}: ProfileSecurityTabProps) {
  return (
    <div className="max-w-xl space-y-6 rounded-3xl border border-slate-800/80 bg-slate-900/60 p-8 shadow-2xl">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl border border-emerald-800/60 bg-emerald-950/80 p-3 text-emerald-400">
          <ShieldCheck size={24} />
        </div>
        <div>
          <h3 className="text-lg font-black text-white">Change Password</h3>
          <p className="mt-0.5 text-xs font-semibold text-slate-400">
            Ensure your account is using a secure password.
          </p>
        </div>
      </div>

      {passMessage && (
        <div
          className={`rounded-2xl border p-4 text-xs font-bold ${
            passMessage.type === "success"
              ? "border-emerald-800/80 bg-emerald-950/80 text-emerald-300"
              : "border-rose-800/80 bg-rose-950/80 text-rose-300"
          }`}
        >
          {passMessage.text}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-400">
            Current Password
          </span>
          <input
            type="password"
            name="current_password"
            required
            value={passwords.current_password}
            onChange={onPasswordChange}
            className="w-full rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 font-semibold text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-400">
            New Password
          </span>
          <input
            type="password"
            name="password"
            required
            value={passwords.password}
            onChange={onPasswordChange}
            className="w-full rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 font-semibold text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-400">
            Confirm New Password
          </span>
          <input
            type="password"
            name="password_confirmation"
            required
            value={passwords.password_confirmation}
            onChange={onPasswordChange}
            className="w-full rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 font-semibold text-slate-200 outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>

        <button
          type="submit"
          disabled={passLoading}
          className="rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white transition-all hover:bg-emerald-500 disabled:opacity-50"
        >
          {passLoading ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
