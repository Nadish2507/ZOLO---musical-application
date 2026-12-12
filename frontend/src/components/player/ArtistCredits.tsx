import { Fragment, memo } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import type { TrackArtistCredit } from '@/player/types'

interface ArtistCreditsProps {
  artists?: TrackArtistCredit[]
  fallbackName: string
  fallbackId?: string
  className?: string
  onNavigate?: () => void
}

export const ArtistCredits = memo(function ArtistCredits({
  artists,
  fallbackName,
  fallbackId,
  className,
  onNavigate,
}: ArtistCreditsProps) {
  if (!artists || artists.length === 0) {
    if (fallbackId) {
      return (
        <Link
          to={`/artist/${fallbackId}`}
          onClick={onNavigate}
          className={cn('hover:text-ink hover:underline', className)}
        >
          {fallbackName}
        </Link>
      )
    }
    return <span className={className}>{fallbackName}</span>
  }

  const primary = artists.filter((artist) => artist.role === 'PRIMARY')
  const featured = artists.filter((artist) => artist.role === 'FEATURED')
  const leadList = primary.length > 0 ? primary : artists

  return (
    <span className={className}>
      {leadList.map((artist, index) => (
        <Fragment key={`${artist.id}-${artist.role}`}>
          {index > 0 ? ', ' : null}
          <Link
            to={`/artist/${artist.id}`}
            onClick={onNavigate}
            className="hover:text-ink hover:underline"
          >
            {artist.name}
          </Link>
        </Fragment>
      ))}
      {featured.length > 0 ? (
        <>
          {' feat. '}
          {featured.map((artist, index) => (
            <Fragment key={`${artist.id}-${artist.role}`}>
              {index > 0 ? ', ' : null}
              <Link
                to={`/artist/${artist.id}`}
                onClick={onNavigate}
                className="hover:text-ink hover:underline"
              >
                {artist.name}
              </Link>
            </Fragment>
          ))}
        </>
      ) : null}
    </span>
  )
})
