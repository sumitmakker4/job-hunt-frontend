import { useState } from "react";
import { api } from "../api";

export default function AuthPage({ onLoggedIn }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.login(form.email, form.password);
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-indigo-50 p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2 text-2xl font-bold tracking-tight">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-base text-white">JH</span>
          <span>
            Job<span className="text-indigo-600">Hunt</span>
          </span>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-lg font-semibold">Log in</h1>
            <p className="text-sm text-slate-500">Jobs from all over, big companies first.</p>
          </div>

          <Field label="Email">
            <input
              className="input w-full"
              type="email"
              value={form.email}
              onChange={set("email")}
              required
              autoComplete="email"
              autoCapitalize="none"
              autoFocus
            />
          </Field>
          <Field label="Password">
            <input
              className="input w-full"
              type="password"
              value={form.password}
              onChange={set("password")}
              required
              autoComplete="current-password"
            />
          </Field>

          {error && <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

          <button className="btn-primary w-full justify-center py-2" disabled={busy}>
            {busy ? "Logging in…" : "Log in"}
          </button>
          <p className="text-center text-xs text-slate-400">No account? Ask whoever runs this site to make one for you.</p>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}
