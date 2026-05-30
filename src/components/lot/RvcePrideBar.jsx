import { useState } from 'react'

/**
 * Showpiece band for competition demos — RVCE, Bengaluru.
 */
export default function RvcePrideBar() {
  const [open, setOpen] = useState(true)
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-sky-500/20 bg-sky-500/10 py-1 text-center text-xs font-semibold text-sky-200"
      >
        Show RVCE Smart Lot band ▾
      </button>
    )
  }
  return (
    <div className="relative overflow-hidden rounded-2xl border border-sky-400/30 bg-gradient-to-r from-slate-900 via-sky-950/90 to-indigo-950/90 p-4 text-sky-50 shadow-lg shadow-sky-900/30">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, #fff, #fff 1px, transparent 1px, transparent 6px)',
          backgroundSize: '8px 8px'
        }}
      />
      <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.35em] text-sky-200/80">
            Rashtreeya Vidyalaya College of Engineering
          </p>
          <h1 className="mt-0.5 font-['Outfit',sans-serif] text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            RVCE <span className="text-amber-300/95">Bengaluru</span> · Smart Park Command
          </h1>
          <p className="mt-0.5 max-w-2xl text-sm text-sky-200/80">
            Wireless sensor slots · live guidance · per-bay camera intelligence — built for a safer, faster campus
            lot on Mysore Road. <span className="font-mono text-xs">Nimma car · Nimma slot</span> — in real time.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <a
            href="https://www.rvce.edu.in"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-bold text-amber-200/95 ring-1 ring-amber-400/30 transition hover:bg-white/15"
          >
            rvce.edu.in
          </a>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-[10px] text-sky-200/50 underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}
