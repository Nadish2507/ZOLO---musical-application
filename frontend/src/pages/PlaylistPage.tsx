import { useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Globe,
  Lock,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { SongRow } from '@/components/catalog/SongRow'
import { Artwork } from '@/components/ui/Artwork'
import { Button } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { getPlaylistPage, listSongCards } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function PlaylistPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const curated = getPlaylistPage(id)
  const userPlaylist = useLibraryStore((state) =>
    state.playlists.find((playlist) => playlist.id === id),
  )
  const savedPlaylistIds = useLibraryStore((state) => state.savedPlaylistIds)
  const toggleSavePlaylist = useLibraryStore((state) => state.toggleSavePlaylist)
  const renamePlaylist = useLibraryStore((state) => state.renamePlaylist)
  const togglePlaylistVisibility = useLibraryStore((state) => state.togglePlaylistVisibility)
  const deletePlaylist = useLibraryStore((state) => state.deletePlaylist)
  const addSongToPlaylist = useLibraryStore((state) => state.addSongToPlaylist)
  const removeSongFromPlaylist = useLibraryStore((state) => state.removeSongFromPlaylist)
  const reorderPlaylistSong = useLibraryStore((state) => state.reorderPlaylistSong)

  const playQueue = usePlayerStore((state) => state.playQueue)

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [showAddSongs, setShowAddSongs] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')

  if (!curated && !userPlaylist) {
    return (
      <div className="page-enter rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Playlist not found</h1>
        <p className="mt-2 text-sm text-muted">No playlist matched identifier "{id}".</p>
        <Link to="/" className="mt-5 inline-block">
          <Button variant="ghost">Back to Home</Button>
        </Link>
      </div>
    )
  }

  const allSongs = listSongCards()
  const allSongsById = new Map(allSongs.map((song) => [song.id, song]))

  const title = curated ? curated.playlist.title : userPlaylist!.name
  const description = curated
    ? curated.playlist.description
    : userPlaylist!.description || 'Custom user playlist.'
  const isPublic = curated ? curated.playlist.isPublic : userPlaylist!.isPublic
  const isSavedCurated = curated ? savedPlaylistIds.includes(curated.playlist.id) : false

  const tracks = curated
    ? curated.tracks
    : userPlaylist!.songIds.flatMap((songId) => {
        const song = allSongsById.get(songId)
        return song ? [song] : []
      })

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

  const startEditing = () => {
    if (!userPlaylist) {
      return
    }
    setEditName(userPlaylist.name)
    setEditDescription(userPlaylist.description)
    setEditing(true)
  }

  const handleSaveEdit = (event: FormEvent) => {
    event.preventDefault()
    if (!userPlaylist || !editName.trim()) {
      return
    }
    renamePlaylist(userPlaylist.id, editName, editDescription)
    setEditing(false)
  }

  const handleDelete = () => {
    if (!userPlaylist) {
      return
    }
    deletePlaylist(userPlaylist.id)
    navigate('/library')
  }

  return (
    <div className="page-enter space-y-8">
      <div className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-end">
        <Artwork seed={id} className="h-36 w-36 rounded-2xl sm:h-44 sm:w-44" />
        <div className="min-w-0 flex-1">
          {editing && userPlaylist ? (
            <form onSubmit={handleSaveEdit} className="grid max-w-lg gap-3">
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
                <Button type="submit">Save Changes</Button>
                <Button variant="ghost" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <PageHeader
              eyebrow={`${curated ? 'Curated Playlist' : 'User Playlist'} · ${isPublic ? 'Public' : 'Private'} · ${tracks.length} track(s)`}
              title={title}
              description={description}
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

            {curated ? (
              <Button
                variant={isSavedCurated ? 'quiet' : 'ghost'}
                onClick={() => toggleSavePlaylist(curated.playlist.id)}
                className="gap-2"
              >
                {isSavedCurated ? (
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
            ) : null}

            {userPlaylist ? (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setShowAddSongs((value) => !value)}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {showAddSongs ? 'Done Adding' : 'Add Songs'}
                </Button>
                <Button variant="ghost" onClick={startEditing} className="gap-2">
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Rename
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => togglePlaylistVisibility(userPlaylist.id)}
                  className="gap-2"
                >
                  {userPlaylist.isPublic ? (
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
                  onClick={handleDelete}
                  className="gap-2 text-danger hover:border-danger/50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {userPlaylist && showAddSongs ? (
        <Section title="Add Songs to Playlist" description="Click Add to append tracks to this playlist.">
          <div className="grid max-h-72 gap-2 overflow-y-auto rounded-2xl border border-line bg-surface p-3 sm:grid-cols-2">
            {allSongs.map((song) => {
              const alreadyAdded = userPlaylist.songIds.includes(song.id)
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
                    onClick={() =>
                      alreadyAdded
                        ? removeSongFromPlaylist(userPlaylist.id, song.id)
                        : addSongToPlaylist(userPlaylist.id, song.id)
                    }
                    className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent"
                  >
                    {alreadyAdded ? 'Added' : 'Add'}
                  </button>
                </div>
              )
            })}
          </div>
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
              const actualIndex = userPlaylist ? userPlaylist.songIds.indexOf(track.id) : idx
              return (
                <SongRow
                  key={track.id}
                  song={track}
                  index={idx + 1}
                  contextQueue={filteredTracks}
                  trailing={
                    userPlaylist && !filterQuery.trim() ? (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Move ${track.title} up in playlist`}
                          disabled={actualIndex <= 0}
                          onClick={() =>
                            reorderPlaylistSong(userPlaylist.id, actualIndex, actualIndex - 1)
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${track.title} down in playlist`}
                          disabled={actualIndex >= userPlaylist.songIds.length - 1}
                          onClick={() =>
                            reorderPlaylistSong(userPlaylist.id, actualIndex, actualIndex + 1)
                          }
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-white/10 hover:text-ink disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${track.title} from playlist`}
                          onClick={() => removeSongFromPlaylist(userPlaylist.id, track.id)}
                          className="grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-danger/15 hover:text-danger"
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
