import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongCard } from '@/components/catalog/SongCard'
import { Button } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import {
  getPlaylistPage,
  getSongCardById,
  listAlbums,
  listArtists,
} from '@/data/catalogSource'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

export function LibraryPage() {
  const setCreatePlaylistModalOpen = useUiStore((state) => state.setCreatePlaylistModalOpen)
  const playlists = useLibraryStore((state) => state.playlists)
  const savedPlaylistIds = useLibraryStore((state) => state.savedPlaylistIds)
  const likedSongIds = useLibraryStore((state) => state.likedSongIds)
  const followedArtistIds = useLibraryStore((state) => state.followedArtistIds)
  const savedAlbumIds = useLibraryStore((state) => state.savedAlbumIds)
  const history = useLibraryStore((state) => state.history)

  const followedArtists = listArtists().filter((artist) =>
    followedArtistIds.includes(artist.id),
  )
  const savedAlbums = listAlbums().filter((album) => savedAlbumIds.includes(album.id))
  const savedCuratedPlaylists = savedPlaylistIds
    .map((id) => getPlaylistPage(id)?.playlist)
    .filter((playlist): playlist is NonNullable<typeof playlist> => Boolean(playlist))

  const likedSongs = likedSongIds
    .map((id) => getSongCardById(id))
    .filter((song): song is NonNullable<typeof song> => Boolean(song))
    .slice(0, 6)

  const recentlyPlayed = history
    .reduce<NonNullable<ReturnType<typeof getSongCardById>>[]>((acc, entry) => {
      if (acc.some((item) => item.id === entry.songId)) {
        return acc
      }
      const song = getSongCardById(entry.songId)
      if (song) {
        acc.push(song)
      }
      return acc
    }, [])
    .slice(0, 6)

  return (
    <div className="page-enter space-y-10">
      <PageHeader
        eyebrow="Personal Collection"
        title="Your Library"
        description="Manage your custom playlists, liked songs, followed artists, saved albums, and recent playback."
        action={
          <Button onClick={() => setCreatePlaylistModalOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Playlist
          </Button>
        }
      />

      <Section title="Your Playlists" description="Playlists created in your ZOLO library.">
        {playlists.length === 0 && savedCuratedPlaylists.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No custom or saved playlists yet. Create a playlist to organize your tracks.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {playlists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                id={playlist.id}
                title={playlist.name}
                description={playlist.description}
                songIds={playlist.songIds}
                isPublic={playlist.isPublic}
              />
            ))}
            {savedCuratedPlaylists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                id={playlist.id}
                title={playlist.title}
                description={playlist.description}
                songIds={playlist.songIds}
                isPublic={playlist.isPublic}
                badge="Saved"
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="Liked Songs" description={`${likedSongIds.length} liked track(s).`}>
        {likedSongs.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No liked songs yet.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {likedSongs.map((song) => (
                <SongCard key={song.id} song={song} contextQueue={likedSongs} />
              ))}
            </div>
            <Link to="/liked" className="inline-block text-xs font-medium text-accent-soft hover:underline">
              View all liked songs
            </Link>
          </div>
        )}
      </Section>

      <Section title="Followed Artists" description={`${followedArtists.length} followed artist(s).`}>
        {followedArtists.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Follow artists from any artist page to track them here.
          </p>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {followedArtists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Saved Albums" description={`${savedAlbums.length} saved album(s).`}>
        {savedAlbums.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Save albums from any album page to keep them in your library.
          </p>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {savedAlbums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </Section>

      {recentlyPlayed.length > 0 ? (
        <Section title="Recently Played">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentlyPlayed.map((song) => (
              <SongCard key={song.id} song={song} contextQueue={recentlyPlayed} />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  )
}
