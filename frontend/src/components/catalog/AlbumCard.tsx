import { memo } from 'react'
import { Link } from 'react-router-dom'
import { Artwork } from '@/components/ui/Artwork'
import { artistName } from '@/data/catalogSource'
import type { Album } from '@/types/catalog'

export const AlbumCard = memo(function AlbumCard({ album }: { album: Album }) {
  const displayArtist = album.artistName ?? artistName(album.artistId)
  const metaSuffix = album.releaseYear ? ` · ${album.releaseYear}` : ''

  return (
    <Link
      to={`/album/${album.id}`}
      className="lift group w-40 shrink-0 snap-start rounded-2xl border border-line bg-surface p-3 sm:w-48"
    >
      <Artwork
        seed={album.id}
        artworkUrl={album.artworkUrl}
        className="aspect-square h-auto w-full rounded-xl"
      />
      <p className="mt-3 truncate text-sm font-medium text-ink group-hover:text-white">{album.title}</p>
      <p className="truncate text-xs text-muted">
        {displayArtist}
        {metaSuffix}
      </p>
    </Link>
  )
})
