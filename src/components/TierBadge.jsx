import { useEffect, useRef, useState } from "react";
import { TIER_LABEL, TIER_STYLE } from "../lib/format";

export default function TierBadge({ tier, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);

    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <span className="relative" ref={ref}>
      <button
        type="button"
        className={`chip ring-1 ring-inset ${TIER_STYLE[tier]} ${onChange ? "cursor-pointer hover:brightness-95" : "cursor-default"}`}
        onClick={() => onChange && setOpen((o) => !o)}
        title={onChange ? "Click to change this company's tier" : undefined}
      >
        {TIER_LABEL[tier]}
        {onChange && <span className="ml-0.5 opacity-60">▾</span>}
      </button>
      {open && onChange && (
        <div className="absolute left-0 z-20 mt-1 w-36 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
          {Object.keys(TIER_LABEL).map((t) => (
            <button
              key={t}
              className={`block w-full px-3 py-1 text-left text-sm hover:bg-slate-50 ${t === tier ? "font-semibold" : ""}`}
              onClick={() => {
                setOpen(false);
                if (t !== tier) onChange(t);
              }}
            >
              {TIER_LABEL[t]}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
