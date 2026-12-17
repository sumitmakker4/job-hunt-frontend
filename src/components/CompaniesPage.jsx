import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { TIER_LABEL } from "../lib/format";
import TierBadge from "./TierBadge";

const EMPTY = { name: "", tier: "startup", careers_url: "", ats: "", ats_slug: "" };

export default function CompaniesPage({ onChanged }) {
  const [companies, setCompanies] = useState([]);
  const [q, setQ] = useState("");
  const [tier, setTier] = useState("all");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const load = () =>
    api
      .companies()
      .then(setCompanies)
      .catch((e) => setError(String(e)));

  useEffect(() => {
    load();
  }, []);
  const shown = useMemo(
    () =>
      companies.filter(
        (c) =>
          (tier === "all" || c.tier === tier) &&
          (!q || `${c.name} ${c.aliases.join(" ")}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [companies, q, tier],
  );

  async function changeTier(c, t) {
    await api.saveCompany({ key: c.key, name: c.name, tier: t });
    await load();
    onChanged();
  }

  async function add(e) {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) return;
    try {
      await api.saveCompany({
        name: form.name.trim(),
        tier: form.tier,
        careers_url: form.careers_url || null,
        ats: form.ats || null,
        ats_slug: form.ats_slug || null,
      });
      setForm(EMPTY);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function remove(c) {
    if (!confirm(`Remove ${c.name} from your list?`)) return;
    await api.deleteCompany(c.key);
    await load();
    onChanged();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2 font-semibold">Add a company</div>
        <div className="flex flex-wrap items-end gap-2">
          <input
            className="input w-48"
            placeholder="Company name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <select className="input" value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
            {["top", "mid", "startup"].map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]}
              </option>
            ))}
          </select>
          <input
            className="input w-64"
            placeholder="Careers page URL (optional)"
            value={form.careers_url}
            onChange={(e) => setForm({ ...form, careers_url: e.target.value })}
          />
          <select
            className="input"
            value={form.ats}
            onChange={(e) => setForm({ ...form, ats: e.target.value })}
            title="If the company's job board runs on one of these, its jobs get fetched automatically"
          >
            <option value="">Job board: none</option>
            <option value="greenhouse">Greenhouse</option>
            <option value="lever">Lever</option>
            <option value="ashby">Ashby</option>
            <option value="workday">Workday</option>
          </select>
          {form.ats && (
            <input
              className="input w-56"
              placeholder={form.ats === "workday" ? "host|tenant|site" : "board slug, e.g. razorpay"}
              value={form.ats_slug}
              onChange={(e) => setForm({ ...form, ats_slug: e.target.value })}
            />
          )}
          <button className="btn-primary">Add</button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Tip: if a careers page URL looks like{" "}
          <code>
            boards.greenhouse.io/<b>slug</b>
          </code>
          ,{" "}
          <code>
            jobs.lever.co/<b>slug</b>
          </code>{" "}
          or{" "}
          <code>
            jobs.ashbyhq.com/<b>slug</b>
          </code>
          , add that slug and its jobs will be pulled on every fetch.
        </p>
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      </form>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <input
            className="input w-64"
            placeholder="Search companies…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="input" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {Object.keys(TIER_LABEL).map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]}
              </option>
            ))}
          </select>
          <span className="ml-auto text-sm text-slate-500">{shown.length} companies</span>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Company</th>
              <th className="px-3 py-2">Tier</th>
              <th className="px-3 py-2">Jobs saved</th>
              <th className="px-3 py-2">Auto-fetched</th>
              <th className="px-3 py-2">Apply / search</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.key} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="px-3 py-2 font-medium">{c.name}</td>
                <td className="px-3 py-2">
                  <TierBadge tier={c.tier} onChange={(t) => changeTier(c, t)} />
                </td>
                <td className="px-3 py-2 text-slate-600">{c.job_count || ""}</td>
                <td className="px-3 py-2 text-xs text-slate-500">{c.ats ? `${c.ats}` : ""}</td>
                <td className="space-x-3 px-3 py-2 text-xs">
                  {c.careers_url && (
                    <a
                      className="font-medium text-indigo-600 hover:underline"
                      href={c.careers_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Careers page
                    </a>
                  )}
                  {Object.entries(c.links).map(([name, url]) =>
                    name === "Google" && c.careers_url ? null : (
                      <a
                        key={name}
                        className="text-slate-600 hover:text-indigo-600 hover:underline"
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {name === "Google" ? "Find careers page" : name}
                      </a>
                    ),
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  {c.custom ? (
                    <button className="text-xs text-rose-500 hover:underline" onClick={() => remove(c)}>
                      Remove
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
