export function DashboardSkeleton() {
  return (
    <div className="pt-10" aria-busy="true">
      <span className="sr-only">Loading dashboard data...</span>
      <div aria-hidden="true" className="animate-pulse">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="space-y-3">
            <div className="h-3 w-24 rounded bg-[#E5E7E2]" />
            <div className="h-9 w-64 rounded bg-[#E5E7E2]" />
            <div className="h-4 w-36 rounded bg-[#E5E7E2]" />
          </div>
          <div className="h-8 w-28 rounded-full bg-[#E5E7E2]" />
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <article
              key={index}
              className="rounded-2xl border border-[#E7E8E3] bg-white p-5"
            >
              <div className="flex justify-between">
                <div className="h-4 w-32 rounded bg-[#E5E7E2]" />
                <div className="h-9 w-9 rounded-xl bg-[#E5E7E2]" />
              </div>
              <div className="mt-5 h-8 w-24 rounded bg-[#E5E7E2]" />
              <div className="mt-2 h-3 w-36 rounded bg-[#E5E7E2]" />
            </article>
          ))}
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
          <section className="rounded-2xl border border-[#E7E8E3] bg-white p-5 sm:p-7">
            <div className="h-5 w-40 rounded bg-[#E5E7E2]" />
            <div className="mt-2 h-3 w-56 rounded bg-[#E5E7E2]" />
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="h-24 rounded-xl bg-[#F0F1EE] p-4"
                >
                  <div className="h-3 w-16 rounded bg-[#E1E3DE]" />
                  <div className="mt-3 h-5 w-24 rounded bg-[#E1E3DE]" />
                  <div className="mt-2 h-3 w-20 rounded bg-[#E1E3DE]" />
                </div>
              ))}
            </div>
            <div className="mt-8 flex h-52 items-end gap-3 border-b border-[#ECEDE9] px-1 sm:gap-5">
              {[42, 64, 50, 76, 58, 88].map((height, index) => (
                <div key={index} className="flex h-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-md bg-[#E5E7E2]"
                    style={{ height: `${height}%` }}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E7E8E3] bg-white p-5 sm:p-7">
            <div className="h-5 w-36 rounded bg-[#E5E7E2]" />
            <div className="mt-2 h-3 w-48 rounded bg-[#E5E7E2]" />
            <div className="mt-5 space-y-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex gap-3">
                  <div className="mt-1 h-3 w-3 rounded-full bg-[#E5E7E2]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-36 rounded bg-[#E5E7E2]" />
                    <div className="h-3 w-28 rounded bg-[#E5E7E2]" />
                  </div>
                  <div className="h-3 w-14 rounded bg-[#E5E7E2]" />
                </div>
              ))}
            </div>
            <div className="mt-6 h-24 rounded-xl bg-[#F0F1EE]" />
          </section>
        </div>
      </div>
    </div>
  );
}
