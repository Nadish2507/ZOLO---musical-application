import { memo } from 'react'
import { BadgeCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Artwork } from '@/components/ui/Artwork'
import type { Artist } from '@/types/catalog'

export const ArtistCard = memo(function ArtistCard({ artist }: { artist: Artist }) {
  return (
    <Link
      to={`/artist/${artist.id}`}
      className="lift w-36 shrink-0 snap-start rounded-2xl border border-line bg-surface p-3 text-center sm:w-40"
    >
      <Artwork
        seed={artist.id}
        artworkUrl={artist.artworkUrl}
        rounded="rounded-full"
        className="mx-auto aspect-square h-auto w-full"
      />
      <p className="mt-3 flex items-center justify-center gap-1 truncate text-sm font-medium text-ink">
        <span className="truncate">{artist.name}</span>
        {artist.verified ? <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-accent-soft" aria-label="Verified" /> : null}
      </p>
    </Link>
  )
})
