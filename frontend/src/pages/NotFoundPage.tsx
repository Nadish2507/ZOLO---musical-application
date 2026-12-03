import { Link } from 'react-router-dom'
import { buttonClassName } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="page-enter flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border border-line bg-surface/75 px-6 py-12 text-center">
      <p className="text-xs font-semibold tracking-[0.24em] text-accent-soft uppercase">404</p>
      <h1 className="mt-3 font-display text-3xl font-bold text-ink sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The route you requested does not exist on ZOLO. Return to discovery or search the catalogue.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className={buttonClassName('primary')}>
          Back to Home
        </Link>
        <Link to="/search" className={buttonClassName('ghost')}>
          Search Music
        </Link>
      </div>
    </div>
  )
}
