export function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[45vh] flex-col items-center justify-center gap-3 rounded-3xl border border-line bg-surface/60 p-8 text-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      <p className="text-sm text-muted">Loading ZOLO view...</p>
    </div>
  )
}
