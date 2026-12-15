export default function ManagerLoading() {
  return (
    <div className="p-6 sm:p-8">
      <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
      <div className="mt-2 h-4 w-80 animate-pulse rounded bg-slate-100" />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-2xl bg-slate-200/70"
          />
        ))}
      </div>

      <div className="mt-6 h-72 animate-pulse rounded-2xl bg-slate-200/60" />
    </div>
  );
}
