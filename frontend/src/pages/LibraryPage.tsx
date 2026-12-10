import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchPublicPlaylists } from '@/api/catalog'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongCard } from '@/components/catalog/SongCard'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import {
  getSongCardById,
  listAlbums,
  listArtists,
} from '@/data/catalogSource'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import type { Playlist } from '@/types/catalog'

export function LibraryPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const setCreatePlaylistModalOpen = useUiStore((state) => state.setCreatePlaylistModalOpen)
  const showLibraryNotice = useUiStore((state) => state.showLibraryNotice)

  const playlists = useLibraryStore((state) => state.playlists)
  const playlistsLoading = useLibraryStore((state) => state.playlistsLoading)
  const playlistsLoaded = useLibraryStore((state) => state.playlistsLoaded)
  const playlistsError = useLibraryStore((state) => state.playlistsError)
  const likedSongs = useLibraryStore((state) => state.likedSongs)
  const likesLoading = useLibraryStore((state) => state.likesLoading)
  const likesLoaded = useLibraryStore((state) => state.likesLoaded)
  const hydrateUserLibrary = useLibraryStore((state) => state.hydrateUserLibrary)

  const savedPlaylistIds = useLibraryStore((state) => state.savedPlaylistIds)
  const followedArtistIds = useLibraryStore((state) => state.followedArtistIds)
  const savedAlbumIds = useLibraryStore((state) => state.savedAlbumIds)
  const history = useLibraryStore((state) => state.history)

  const [publicPlaylists, setPublicPlaylists] = useState<Playlist[]>([])

  useEffect(() => {
    if (isAuthenticated && (!likesLoaded || !playlistsLoaded)) {
      void hydrateUserLibrary()
    }
  }, [isAuthenticated, likesLoaded, playlistsLoaded, hydrateUserLibrary])

  useEffect(() => {
    if (savedPlaylistIds.length === 0) {
      return
    }
    const controller = new AbortController()
    void fetchPublicPlaylists(0, 20, controller.signal)
      .then((list) => setPublicPlaylists(list))
      .catch(() => {})
    return () => controller.abort()
  }, [savedPlaylistIds.length])

  const followedArtists = listArtists().filter((artist) =>
    followedArtistIds.includes(artist.id),
  )
  const savedAlbums = listAlbums().filter((album) => savedAlbumIds.includes(album.id))
  const savedCuratedPlaylists = publicPlaylists.filter((playlist) =>
    savedPlaylistIds.includes(playlist.id),
  )

  const previewLikedSongs = likedSongs.slice(0, 6)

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

  const handleOpenCreateModal = () => {
    if (!isAuthenticated) {
      showLibraryNotice({
        type: 'info',
        message: 'Sign in to create playlists in your ZOLO library.',
        actionTo: '/login',
        actionLabel: 'Sign in',
      })
      return
    }
    setCreatePlaylistModalOpen(true)
  }

  return (
    <div className="page-enter space-y-10">
      <PageHeader
        eyebrow="Personal Collection"
        title="Your Library"
        description="Manage your custom playlists, liked songs, followed artists, saved albums, and recent playback."
        action={
          <Button onClick={handleOpenCreateModal} className="gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Playlist
          </Button>
        }
      />

      <Section title="Your Playlists" description="Playlists stored in your ZOLO account.">
        {!isAuthenticated ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            <span>Sign in to create, edit, and sync your custom playlists.</span>
            <Link to="/login" state={{ from: '/library' }} className={buttonClassName('primary')}>
              Sign in
            </Link>
          </div>
        ) : playlistsLoading && playlists.length === 0 ? (
          <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface/60" />
        ) : playlistsError && playlists.length === 0 ? (
          <div role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-6 text-sm text-danger">
            {playlistsError}
          </div>
        ) : playlists.length === 0 && savedCuratedPlaylists.length === 0 ? (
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
                tracks={playlist.tracks}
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
                tracks={playlist.tracks}
                artworkUrl={playlist.artworkUrl}
                isPublic={playlist.isPublic}
                badge="Saved"
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="Liked Songs" description={`${likedSongs.length} liked track(s).`}>
        {!isAuthenticated ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Sign in to save liked songs to your collection.
          </p>
        ) : likesLoading && likedSongs.length === 0 ? (
          <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface/60" />
        ) : previewLikedSongs.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No liked songs yet.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {previewLikedSongs.map((song) => (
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
