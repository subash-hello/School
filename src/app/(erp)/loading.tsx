export default function ErpLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="border-b border-slate-200 pb-3 space-y-2">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="h-3.5 w-72 bg-slate-200 rounded" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="erp-card p-4 space-y-2">
            <div className="h-3.5 w-24 bg-slate-200 rounded" />
            <div className="h-6 w-20 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
      <div className="erp-card p-4 space-y-3">
        <div className="h-4 w-40 bg-slate-200 rounded" />
        <div className="h-8 w-full bg-slate-100 rounded" />
        <div className="h-8 w-full bg-slate-100 rounded" />
        <div className="h-8 w-full bg-slate-100 rounded" />
      </div>
    </div>
  );
}
