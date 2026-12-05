export default function Loading() {
  return (
    <div className="container py-12">
      <div className="h-4 w-32 animate-pulse rounded bg-line" />
      <div className="mt-5 h-10 w-2/3 max-w-lg animate-pulse rounded bg-line" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="aspect-square animate-pulse rounded-2xl bg-line/70" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-line" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
