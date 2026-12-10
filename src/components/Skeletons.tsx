export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Загрузка финансовых данных">
      {/* KPI row matching 4-column summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-white border border-[#E2E8F0] rounded-lg p-5">
            <div className="h-3.5 w-28 bg-[#E2E8F0] rounded" />
            <div className="mt-3 h-7 w-36 bg-[#CBD5E1] rounded" />
            <div className="mt-2.5 h-3 w-24 bg-[#E2E8F0] rounded" />
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="h-5 w-48 bg-[#CBD5E1] rounded" />
            <div className="h-4 w-32 bg-[#E2E8F0] rounded" />
          </div>
          <div className="mt-6 h-56 bg-[#F1F5F9] rounded-md" />
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
          <div className="h-5 w-40 bg-[#CBD5E1] rounded" />
          <div className="mt-6 flex items-center justify-center">
            <div className="w-40 h-40 rounded-full border-[18px] border-[#E2E8F0]" />
          </div>
          <div className="mt-5 space-y-2.5">
            {[0, 1, 2].map((r) => (
              <div key={r} className="flex justify-between">
                <div className="h-3.5 w-28 bg-[#E2E8F0] rounded" />
                <div className="h-3.5 w-16 bg-[#CBD5E1] rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Table skeleton */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="h-5 w-44 bg-[#CBD5E1] rounded" />
          <div className="h-8 w-28 bg-[#E2E8F0] rounded" />
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 flex-1">
                <div className="h-4 w-20 bg-[#E2E8F0] rounded" />
                <div className="h-4 w-36 bg-[#CBD5E1] rounded" />
                <div className="h-4 w-28 bg-[#E2E8F0] rounded hidden sm:block" />
              </div>
              <div className="h-4 w-24 bg-[#CBD5E1] rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
