export function PortalPageSkeleton({
  cards = 4,
  rows = 2,
}: {
  cards?: number;
  rows?: number;
}) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-6 p-6 sm:p-8" aria-busy="true">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-6 w-32 rounded bg-slate-200/80" />
            <div className="mt-2 h-2.5 w-20 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-56 animate-pulse rounded-2xl border border-slate-200/60 bg-white p-6 shadow-xs"
        >
          <div className="h-4 w-44 rounded bg-slate-200" />
          <div className="mt-2 h-3 w-64 rounded bg-slate-100" />
          <div className="mt-5 space-y-3">
            <div className="h-8 w-full rounded-xl bg-slate-100" />
            <div className="h-8 w-full rounded-xl bg-slate-100/80" />
            <div className="h-8 w-3/4 rounded-xl bg-slate-100/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function InlineTableSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="space-y-3 p-6" aria-busy="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-10 w-full animate-pulse rounded-xl bg-slate-100"
        />
      ))}
    </div>
  );
}
