import { useEffect, useRef, useState } from "react";

/**
 * Small dropdown menu.
 * <Menu button={(open) => <span>…</span>} buttonClass="btn" align="right">
 *   {(close) => <MenuItem onClick={() => { …; close(); }}>…</MenuItem>}
 * </Menu>
 */
export default function Menu({ button, buttonClass = "btn", align = "left", width = "w-56", title, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={buttonClass}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        {button(open)}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1 ${width} ${align === "right" ? "right-0" : "left-0"} overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5`}
          onClick={(e) => e.stopPropagation()}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onClick, href, download, target, active, children, hint, danger }) {
  const cls = `flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 ${
    active ? "font-semibold text-slate-900" : danger ? "text-rose-600" : "text-slate-700"
  }`;
  const inner = (
    <>
      <span className="flex-1">{children}</span>
      {hint && <span className="text-xs text-slate-400">{hint}</span>}
    </>
  );
  if (href)
    return (
      <a role="menuitem" className={cls} href={href} download={download} target={target} rel="noreferrer" onClick={onClick}>
        {inner}
      </a>
    );
  return (
    <button role="menuitem" type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

export function MenuLabel({ children }) {
  return <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{children}</div>;
}

export function MenuDivider() {
  return <div className="my-1 border-t border-slate-100" />;
}
