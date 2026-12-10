import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Globe,
  Lock,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchSongs } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { fetchPlaylistByIdApi, fetchPublicPlaylistByIdApi } from '@/api/library'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { toPlayerTrack } from '@/player/mapTrack'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import type { SongCard } from '@/types/catalog'
import type { UserPlaylist } from '@/types/library'

export function PlaylistPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const storePlaylist = useLibraryStore((state) =>
    state.playlists.find((playlist) => playlist.id === id),
  )
  const savedPlaylistIds = useLibraryStore((state) => state.savedPlaylistIds)
  const toggleSavePlaylist = useLibraryStore((state) => state.toggleSavePlaylist)
  const upsertPlaylist = useLibraryStore((state) => state.upsertPlaylist)
  const renamePlaylist = useLibraryStore((state) => state.renamePlaylist)
  const togglePlaylistVisibility = useLibraryStore((state) => state.togglePlaylistVisibility)
  const deletePlaylist = useLibraryStore((state) => state.deletePlaylist)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)
  const reorderPlaylistSong = useLibraryStore((state) => state.reorderPlaylistSong)

  const playQueue = usePlayerStore((state) => state.playQueue)

  const [fetchedPlaylist, setFetchedPlaylist] = useState<UserPlaylist | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [showAddSongs, setShowAddSongs] = useState(false)
  const [catalogueSongs, setCatalogueSongs] = useState<SongCard[]>([])
  const [catalogueLoading, setCatalogueLoading] = useState(false)
  const [catalogueError, setCatalogueError] = useState<string | null>(null)
  const [filterQuery, setFilterQuery] = useState('')
  const [mutating, setMutating] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setNotFound(true)
      setLoading(false)
      return
    }
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setNotFound(false)
    setLoadError(null)
    setActionError(null)
    setActionSuccess(null)

    const fetcher = isAuthenticated ? fetchPlaylistByIdApi(id) : fetchPublicPlaylistByIdApi(id)

    void fetcher
      .then((data) => {
        if (!active || controller.signal.aborted) {
          return
        }
        setFetchedPlaylist(data)
        if (isAuthenticated && storePlaylist) {
          upsertPlaylist(data)
        }
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) {
          return
        }
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          setNotFound(true)
          setFetchedPlaylist(null)
        } else {
          setLoadError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [id, isAuthenticated, retryTick])

  useEffect(() => {
    if (!showAddSongs || catalogueSongs.length > 0) {
      return
    }
    const controller = new AbortController()
    let active = true
    setCatalogueLoading(true)
    setCatalogueError(null)

    void fetchSongs(0, 50, undefined, controller.signal)
      .then((songs) => {
        if (active) {
          setCatalogueSongs(songs)
        }
      })
      .catch((error: unknown) => {
        if (active && !axios.isCancel(error)) {
          setCatalogueError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (active) {
          setCatalogueLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [showAddSongs, catalogueSongs.length])

  const playlist = storePlaylist ?? fetchedPlaylist
  const isOwner = Boolean(isAuthenticated && storePlaylist)

  if (loading && !playlist) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading playlist details"
        className="page-enter space-y-6"
      >
        <div className="h-52 animate-pulse rounded-3xl border border-line bg-surface/80" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-xl border border-line bg-surface/60"
            />
          ))}
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="page-enter rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Playlist not found</h1>
        <p className="mt-2 text-sm text-muted">No playlist matched identifier "{id}".</p>
        <Link to="/" className={buttonClassName('ghost', 'mt-5')}>
          Back to Home
        </Link>
      </div>
    )
  }

  if (loadError || !playlist) {
    return (
      <div
        role="alert"
        className="page-enter flex flex-col items-start justify-between gap-4 rounded-2xl border border-danger/40 bg-danger/10 p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <h1 className="font-display text-lg font-semibold text-ink">Unable to load playlist</h1>
            <p className="mt-1 text-xs text-muted">{loadError ?? 'Unexpected playlist error.'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => setRetryTick((tick) => tick + 1)}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
          <Link to="/" className={buttonClassName('quiet')}>
            Home
          </Link>
        </div>
      </div>
    )
  }

  const tracks = playlist.tracks ?? []
  const filteredTracks = filterQuery.trim()
    ? tracks.filter((track) => {
        const q = filterQuery.trim().toLowerCase()
        return (
          track.title.toLowerCase().includes(q) ||
          track.artistName.toLowerCase().includes(q)
        )
      })
    : tracks

  const mappedTracks = tracks.map((track) => toPlayerTrack(track))
  const isSavedPublic = !isOwner && savedPlaylistIds.includes(playlist.id)

  const runMutation = async (action: () => Promise<UserPlaylist | void>, successMsg?: string) => {
    setMutating(true)
    setActionError(null)
    setActionSuccess(null)
    try {
      const updated = await action()
      if (updated) {
        setFetchedPlaylist(updated)
      }
      if (successMsg) {
        setActionSuccess(successMsg)
      }
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setMutating(false)
    }
  }

  const startEditing = () => {
    setEditName(playlist.name)
    setEditDescription(playlist.description)
    setEditing(true)
    setActionError(null)
  }

  const handleSaveEdit = async (event: FormEvent) => {
    event.preventDefault()
    if (!editName.trim()) {
      return
    }
    await runMutation(
      () => renamePlaylist(playlist.id, editName, editDescription),
      'Playlist updated.',
    )
    setEditing(false)
  }

  const handleDelete = async () => {
    setMutating(true)
    setActionError(null)
    try {
      await deletePlaylist(playlist.id)
      navigate('/library')
    } catch (error) {
      setActionError(getErrorMessage(error))
      setMutating(false)
    }
  }

  return (
    <div className="page-enter space-y-8">
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-end">
        <Artwork seed={playlist.id} className="h-36 w-36 rounded-2xl sm:h-44 sm:w-44" />
        <div className="min-w-0 flex-1">
          {editing && isOwner ? (
            <form onSubmit={(event) => void handleSaveEdit(event)} className="grid max-w-lg gap-3">
              <input
                type="text"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                aria-label="Edit playlist name"
                className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink outline-none focus:border-accent"
                required
              />
              <input
                type="text"
                value={editDescription}
                onChange={(event) => setEditDescription(event.target.value)}
                placeholder="Playlist description"
                aria-label="Edit playlist description"
                className="h-10 rounded-xl border border-line bg-canvas px-3 text-xs text-ink outline-none focus:border-accent"
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={mutating}>
                  Save Changes
                </Button>
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={mutating}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <PageHeader
              eyebrow={`${isOwner ? 'Your Playlist' : 'Public Playlist'} · ${playlist.isPublic ? 'Public' : 'Private'} · ${tracks.length} track(s)`}
              title={playlist.name}
              description={playlist.description || 'Custom user playlist.'}
            />
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {tracks.length > 0 ? (
              <>
                <Button onClick={() => playQueue(mappedTracks, 0, false)} className="gap-2">
                  <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
                  Play All
                </Button>
                <Button variant="ghost" onClick={() => playQueue(mappedTracks, 0, true)} className="gap-2">
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                  Shuffle
                </Button>
              </>
            ) : null}

            {!isOwner ? (
              <Button
                variant={isSavedPublic ? 'quiet' : 'ghost'}
                onClick={() => toggleSavePlaylist(playlist.id)}
                className="gap-2"
              >
                {isSavedPublic ? (
                  <>
                    <Check className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                    In Library
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                    Save Playlist
                  </>
                )}
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  disabled={mutating}
                  onClick={() => setShowAddSongs((value) => !value)}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {showAddSongs ? 'Done Adding' : 'Add Songs'}
                </Button>
                <Button variant="ghost" disabled={mutating} onClick={startEditing} className="gap-2">
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Rename
                </Button>
                <Button
                  variant="ghost"
                  disabled={mutating}
                  onClick={() =>
                    void runMutation(
                      () => togglePlaylistVisibility(playlist.id),
                      playlist.isPublic ? 'Playlist is now private.' : 'Playlist is now public.',
                    )
                  }
                  className="gap-2"
                >
                  {playlist.isPublic ? (
                    <>
                      <Globe className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                      Public
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      Private
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  disabled={mutating}
                  onClick={() => void handleDelete()}
                  className="gap-2 text-danger hover:border-danger/50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </>
            )}
          </div>

          {actionError ? (
            <p role="alert" className="mt-3 text-xs text-danger">
              {actionError}
            </p>
          ) : actionSuccess ? (
            <p role="status" className="mt-3 text-xs text-accent-soft">
              {actionSuccess}
            </p>
          ) : null}
        </div>
      </div>

      {isOwner && showAddSongs ? (
        <Section
          title="Add Songs to Playlist"
          description="Click Add to append published ZOLO tracks to this playlist."
        >
          {catalogueLoading ? (
            <div role="status" className="rounded-2xl border border-line bg-surface p-4 text-xs text-muted">
              Loading ZOLO catalogue tracks...
            </div>
          ) : catalogueError ? (
            <div role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-4 text-xs text-danger">
              {catalogueError}
            </div>
          ) : (
            <div className="grid max-h-72 gap-2 overflow-y-auto rounded-2xl border border-line bg-surface p-3 sm:grid-cols-2">
              {catalogueSongs.map((song) => {
                const alreadyAdded = playlist.songIds.includes(song.id)
                return (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-ink">{song.title}</p>
                      <p className="truncate text-[11px] text-muted">{song.artistName}</p>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        void runMutation(() =>
                          alreadyAdded
                            ? removeSongFromPlaylist(playlist.id, song.id)
                            : addSongToPlaylist(playlist.id, song.id),
                        )
                      }
                      className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent disabled:opacity-50"
                    >
                      {alreadyAdded ? 'Added' : 'Add'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </Section>
      ) : null}

      <Section title="Tracks">
        {tracks.length > 0 ? (
          <div className="mb-3">
            <input
              type="search"
              value={filterQuery}
              onChange={(event) => setFilterQuery(event.target.value)}
              placeholder="Filter tracks in this playlist..."
              aria-label="Filter playlist tracks"
              className="h-10 w-full max-w-sm rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
            />
          </div>
        ) : null}

        {tracks.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            This playlist has no tracks yet. Click <span className="text-ink">Add Songs</span> or use
            the playlist icon on any track to add songs.
          </div>
        ) : filteredTracks.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            No playlist tracks matched "{filterQuery}".
          </div>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {filteredTracks.map((track, idx) => {
              const actualIndex = playlist.songIds.indexOf(track.id)
              return (
                <SongRow
                  key={track.id}
                  song={track}
                  index={idx + 1}
                  contextQueue={filteredTracks}
                  trailing={
                    isOwner && !filterQuery.trim() ? (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Move ${track.title} up in playlist`}
                          disabled={mutating || actualIndex <= 0}
                          onClick={() =>
                            void runMutation(() =>
                              reorderPlaylistSong(playlist.id, actualIndex, actualIndex - 1),
                            )
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${track.title} down in playlist`}
                          disabled={mutating || actualIndex >= playlist.songIds.length - 1}
                          onClick={() =>
                            void runMutation(() =>
                              reorderPlaylistSong(playlist.id, actualIndex, actualIndex + 1),
                            )
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${track.title} from playlist`}
                          disabled={mutating}
                          onClick={() =>
                            void runMutation(() => removeSongFromPlaylist(playlist.id, track.id))
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-danger/15 hover:text-danger disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : undefined
                  }
                />
              )
            })}
          </div>
        )}
      </Section>
    </div>
  )
}
