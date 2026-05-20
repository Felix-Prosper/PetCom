// app/products/[id]/loading.tsx
export default function Loading() {
  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-zinc-200">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <div className="h-4 w-40 bg-zinc-200 rounded animate-pulse" />
          <div className="h-8 w-16 bg-zinc-200 rounded-lg animate-pulse" />
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto p-4 pt-16 md:pt-20">
        <div className="grid lg:grid-cols-12 gap-8 max-w-7xl mx-auto">
          <section className="lg:col-span-5 space-y-4">
            <div className="rounded-xl bg-white border border-zinc-200 shadow-sm overflow-hidden">
              <div className="aspect-square bg-zinc-200 animate-pulse" />
            </div>
            <div className="flex gap-2">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="w-16 h-16 rounded-lg bg-zinc-200 animate-pulse"
                />
              ))}
            </div>
          </section>

          <section className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-6 w-20 bg-zinc-200 rounded-full animate-pulse" />
                <div className="h-6 w-24 bg-zinc-200 rounded-full animate-pulse" />
              </div>
              <div className="h-7 w-2/3 bg-zinc-200 rounded animate-pulse" />
              <div className="h-4 w-3/4 bg-zinc-200 rounded animate-pulse" />
            </div>

            <div className="rounded-xl bg-white border border-zinc-200 shadow-sm p-5 space-y-4">
              <div className="h-8 w-40 bg-zinc-200 rounded animate-pulse" />
              <div className="h-5 w-56 bg-zinc-200 rounded animate-pulse" />
              <div className="h-10 w-32 bg-zinc-200 rounded-lg animate-pulse" />
              <div className="h-9 w-36 bg-zinc-200 rounded-lg animate-pulse" />
            </div>

            <div className="rounded-xl bg-white border border-zinc-200 shadow-sm p-5 space-y-3">
              <div className="h-5 w-48 bg-zinc-200 rounded animate-pulse" />
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-4 w-full bg-zinc-200 rounded animate-pulse"
                />
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
