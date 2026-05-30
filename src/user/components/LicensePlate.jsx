export default function LicensePlate({ number, className = '' }) {
  return (
    <div className={`relative flex overflow-hidden rounded-lg border-2 border-black bg-white shadow ${className}`}>
      <div className="flex w-9 shrink-0 flex-col items-center justify-center bg-blue-700 text-[8px] font-bold text-white">
        <span>IND</span>
        <span className="text-[12px] leading-none">◉</span>
      </div>
      <div className="relative grid h-12 flex-1 place-items-center">
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-2xl text-slate-200/60">
          ☸
        </span>
        <span className="z-10 font-mono text-base font-black tracking-widest text-black">
          {String(number || '—').toUpperCase()}
        </span>
      </div>
    </div>
  )
}
