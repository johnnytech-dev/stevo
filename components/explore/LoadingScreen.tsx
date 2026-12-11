interface LoadingBarProps {
  progress: number;
  label: string;
}

/** Accessible progress bar for the 3D world while it downloads and builds. */
export function LoadingBar({ progress, label }: LoadingBarProps) {
  const value = Math.round(progress);
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Loading the 3D island"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value}%: ${label}`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
      >
        <div
          className="h-full rounded-full bg-cyan-400 motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-slate-400">
        {label} <span className="font-mono text-slate-300">{value}%</span>
      </p>
    </div>
  );
}

/** Full-screen loader, shown when the start screen is skipped (deep links) or the visitor starts early. */
export function LoadingScreen({ progress, label }: LoadingBarProps) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-slate-950/80 p-6">
      <div className="w-full max-w-xs text-center">
        <p className="mb-4 text-sm font-medium text-slate-200">Getting the island ready…</p>
        <LoadingBar progress={progress} label={label} />
      </div>
    </div>
  );
}
