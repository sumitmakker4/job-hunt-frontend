import { useState } from "react";
import { api } from "../api";
import { useToast } from "../components/Toast";

export const STATUSES = [
  { key: "saved", label: "Saved", icon: "★", pill: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-400" },
  { key: "applied", label: "Applied", icon: "➤", pill: "bg-indigo-50 text-indigo-700 ring-indigo-200", dot: "bg-indigo-500" },
  { key: "interview", label: "Interview", icon: "☎", pill: "bg-violet-50 text-violet-700 ring-violet-200", dot: "bg-violet-500" },
  { key: "offer", label: "Offer", icon: "✓", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  { key: "rejected", label: "Rejected", icon: "✕", pill: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-400" },
];

export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

/** Status + notes changes for one job, with toasts. Status only changes when you pick one. */
export function useJobActions(job, onUpdated) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function setStatus(status, notes = job.notes ?? "", resume = job.app_resume) {
    setBusy(true);
    try {
      if (!status) {
        await api.clearStatus(job.id);
        onUpdated({ ...job, status: null, notes: null, app_resume: null, app_updated_at: null });
        toast("Removed from your applications");
      } else {
        onUpdated(await api.setStatus(job.id, status, notes, resume));
        toast(status === job.status ? "Notes saved" : `Marked as ${STATUS[status].label}`);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const toggleSaved = () => (job.status === "saved" ? setStatus(null) : !job.status ? setStatus("saved") : null);

  return { busy, setStatus, toggleSaved };
}
