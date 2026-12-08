import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BarChart3,
  Disc3,
  FileAudio,
  Image as ImageIcon,
  Music,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  createAdminAlbum,
  createAdminArtist,
  createAdminGenre,
  createAdminSong,
  deleteAdminAlbum,
  deleteAdminArtist,
  deleteAdminGenre,
  deleteAdminSong,
  fetchAdminStats,
  fetchAdminUsers,
  updateAdminSongPublish,
  uploadAdminMedia,
  verifyAdminHealth,
  type AdminStatsResponse,
} from '@/api/admin'
import { getErrorMessage } from '@/api/errors'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import {
  catalogueCounts,
  listAlbums,
  listArtists,
  listGenres,
  listSongCards,
  listSongsByGenre,
} from '@/data/catalogSource'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { hasAdminRole, useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import type { AuthUser } from '@/types/auth'
import type { AlbumType, CreditRole } from '@/types/catalog'

type AdminTab = 'overview' | 'songs' | 'artists' | 'albums' | 'genres' | 'users'

const ADMIN_TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'genres', label: 'Genres' },
  { id: 'users', label: 'Users' },
]

const MAX_AUDIO_BYTES = 25 * 1024 * 1024
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function AdminDashboardPage() {
  const user = useAuthStore((state) => state.user)
  const history = useLibraryStore((state) => state.history)
  const isAdmin = hasAdminRole(user)
  const [adminHealthStatus, setAdminHealthStatus] = useState<'idle' | 'verified' | 'denied'>('idle')

  useEffect(() => {
    if (!isAdmin) {
      setAdminHealthStatus('idle')
      return
    }
    let active = true
    void verifyAdminHealth()
      .then(() => {
        if (active) {
          setAdminHealthStatus('verified')
        }
      })
      .catch(() => {
        if (active) {
          setAdminHealthStatus('denied')
        }
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [apiFeedback, setApiFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)

  // Live API data (populated only when Spring Boot API responds)
  const [liveStats, setLiveStats] = useState<AdminStatsResponse | null>(null)
  const [adminUsers, setAdminUsers] = useState<AuthUser[]>([])

  // Reference catalogue items for preview/inspection
  const counts = catalogueCounts()
  const songs = listSongCards()
  const artists = listArtists()
  const albums = listAlbums()
  const genres = listGenres()

  // Song form state (multi-artist + media upload)
  const [songTitle, setSongTitle] = useState('')
  const [songAlbumId, setSongAlbumId] = useState(albums[0]?.id ?? '')
  const [songGenreId, setSongGenreId] = useState(genres[0]?.id ?? '')
  const [songDuration, setSongDuration] = useState('180')
  const [songPublished, setSongPublished] = useState(true)
  const [songExplicit, setSongExplicit] = useState(false)
  const [credits, setCredits] = useState<Array<{ artistId: string; role: CreditRole }>>([
    { artistId: artists[0]?.id ?? '', role: 'PRIMARY' },
  ])
  const [audioFile, setAudioFile] = useState<File | null>(null)

  // Artist form state
  const [artistName, setArtistName] = useState('')
  const [artistBio, setArtistBio] = useState('')
  const [artistVerified, setArtistVerified] = useState(false)
  const [artistArtFile, setArtistArtFile] = useState<File | null>(null)

  // Album form state
  const [albumTitle, setAlbumTitle] = useState('')
  const [albumArtistId, setAlbumArtistId] = useState(artists[0]?.id ?? '')
  const [albumYear, setAlbumYear] = useState('2026')
  const [albumType, setAlbumType] = useState<AlbumType>('ALBUM')
  const [albumDescription, setAlbumDescription] = useState('')
  const [albumArtFile, setAlbumArtFile] = useState<File | null>(null)

  // Genre form state
  const [genreName, setGenreName] = useState('')
  const [genreDescription, setGenreDescription] = useState('')

  const runAdminAction = async (fn: () => Promise<void>, successText: string) => {
    setApiFeedback(null)
    setBusy(true)
    try {
      await fn()
      setApiFeedback({ kind: 'success', text: successText })
    } catch (error) {
      setApiFeedback({ kind: 'error', text: getErrorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  const validateFile = (file: File | null, kind: 'audio' | 'artwork'): string | null => {
    if (!file) {
      return null
    }
    if (kind === 'audio') {
      if (!file.type.startsWith('audio/')) {
        return 'Select a valid audio file (MP3, WAV, FLAC, AAC).'
      }
      if (file.size > MAX_AUDIO_BYTES) {
        return 'Audio file exceeds 25 MB upload limit.'
      }
    } else {
      if (!file.type.startsWith('image/')) {
        return 'Select a valid image file (PNG, JPG, WebP).'
      }
      if (file.size > MAX_IMAGE_BYTES) {
        return 'Artwork image exceeds 5 MB upload limit.'
      }
    }
    return null
  }

  const handleCreateSong = async (event: FormEvent) => {
    event.preventDefault()
    if (songTitle.trim().length < 2) {
      setApiFeedback({ kind: 'error', text: 'Song title must be at least 2 characters.' })
      return
    }
    const durationNum = Number(songDuration)
    if (!Number.isFinite(durationNum) || durationNum <= 0) {
      setApiFeedback({ kind: 'error', text: 'Duration must be a positive number of seconds.' })
      return
    }
    if (credits.length === 0 || credits.some((c) => !c.artistId)) {
      setApiFeedback({ kind: 'error', text: 'Assign at least one valid artist credit.' })
      return
    }
    const fileErr = validateFile(audioFile, 'audio')
    if (fileErr) {
      setApiFeedback({ kind: 'error', text: fileErr })
      return
    }

    await runAdminAction(async () => {
      let audioAssetUrl: string | undefined
      if (audioFile) {
        const uploaded = await uploadAdminMedia('audio', audioFile)
        audioAssetUrl = uploaded.url
      }
      await createAdminSong({
        title: songTitle.trim(),
        albumId: songAlbumId,
        genreId: songGenreId,
        durationSeconds: durationNum,
        explicitContent: songExplicit,
        published: songPublished,
        audioAssetUrl,
        credits: credits.map((credit, index) => ({
          artistId: credit.artistId,
          role: credit.role,
          displayOrder: index + 1,
        })),
      })
      setSongTitle('')
      setAudioFile(null)
    }, 'Song saved via ZOLO Admin API.')
  }

  const handleCreateArtist = async (event: FormEvent) => {
    event.preventDefault()
    if (artistName.trim().length < 2) {
      setApiFeedback({ kind: 'error', text: 'Artist name must be at least 2 characters.' })
      return
    }
    const fileErr = validateFile(artistArtFile, 'artwork')
    if (fileErr) {
      setApiFeedback({ kind: 'error', text: fileErr })
      return
    }

    await runAdminAction(async () => {
      let artworkAssetUrl: string | undefined
      if (artistArtFile) {
        const uploaded = await uploadAdminMedia('artwork', artistArtFile)
        artworkAssetUrl = uploaded.url
      }
      await createAdminArtist({
        name: artistName.trim(),
        bio: artistBio.trim(),
        verified: artistVerified,
        artworkAssetUrl,
      })
      setArtistName('')
      setArtistBio('')
      setArtistArtFile(null)
    }, 'Artist created via ZOLO Admin API.')
  }

  const handleCreateAlbum = async (event: FormEvent) => {
    event.preventDefault()
    if (albumTitle.trim().length < 2) {
      setApiFeedback({ kind: 'error', text: 'Album title must be at least 2 characters.' })
      return
    }
    const fileErr = validateFile(albumArtFile, 'artwork')
    if (fileErr) {
      setApiFeedback({ kind: 'error', text: fileErr })
      return
    }

    await runAdminAction(async () => {
      let artworkAssetUrl: string | undefined
      if (albumArtFile) {
        const uploaded = await uploadAdminMedia('artwork', albumArtFile)
        artworkAssetUrl = uploaded.url
      }
      await createAdminAlbum({
        title: albumTitle.trim(),
        artistId: albumArtistId,
        releaseYear: Number(albumYear) || new Date().getFullYear(),
        albumType,
        description: albumDescription.trim(),
        artworkAssetUrl,
      })
      setAlbumTitle('')
      setAlbumDescription('')
      setAlbumArtFile(null)
    }, 'Album created via ZOLO Admin API.')
  }

  const handleCreateGenre = async (event: FormEvent) => {
    event.preventDefault()
    if (genreName.trim().length < 2) {
      setApiFeedback({ kind: 'error', text: 'Genre name must be at least 2 characters.' })
      return
    }
    await runAdminAction(async () => {
      await createAdminGenre({
        name: genreName.trim(),
        description: genreDescription.trim(),
      })
      setGenreName('')
      setGenreDescription('')
    }, 'Genre created via ZOLO Admin API.')
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="ZOLO Admin Dashboard"
        description="Catalogue, media upload, user, and analytics workspace connected to Spring Boot /api/admin/* endpoints."
        action={
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              runAdminAction(async () => {
                const stats = await fetchAdminStats()
                setLiveStats(stats)
              }, 'Synced live platform analytics.')
            }
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Sync Live Stats
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-soft" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-ink">
              {isAdmin
                ? adminHealthStatus === 'verified'
                  ? 'Administrator session verified by backend'
                  : 'Administrator role active'
                : 'Administrator authentication required'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {isAdmin
                ? `Signed in as @${user?.username} (${adminHealthStatus === 'denied' ? 'backend authorization check failed' : 'Spring Boot /api/admin/** authorizes via ROLE_ADMIN'}).`
                : user
                  ? `Signed in as @${user.username}, which lacks ROLE_ADMIN; Spring Boot /api/admin/** returns HTTP 403 Forbidden.`
                  : 'Mutations below send real Axios requests to Spring Boot and enforce ROLE_ADMIN authorization on the server.'}
            </p>
          </div>
        </div>
        {!user ? (
          <Link to="/login" className={buttonClassName('ghost')}>
            Sign In as Admin
          </Link>
        ) : null}
      </div>

      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2">
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-medium transition',
              activeTab === tab.id
                ? 'border-accent bg-accent text-white'
                : 'border-line bg-surface text-muted hover:text-ink',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {apiFeedback ? (
        <div
          role={apiFeedback.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center gap-2.5 rounded-2xl border p-4 text-xs',
            apiFeedback.kind === 'error'
              ? 'border-danger/40 bg-danger/10 text-danger'
              : 'border-accent/40 bg-accent/10 text-accent-soft',
          )}
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{apiFeedback.text}</span>
        </div>
      ) : null}

      {activeTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Songs', value: liveStats?.totalSongs ?? counts.songs, icon: Music },
              { label: 'Artists', value: liveStats?.totalArtists ?? counts.artists, icon: Users },
              { label: 'Albums', value: liveStats?.totalAlbums ?? counts.albums, icon: Disc3 },
              { label: 'Genres', value: genres.length, icon: BarChart3 },
              {
                label: 'Local Sessions',
                value: liveStats?.totalStreams ?? history.length,
                icon: FileAudio,
              },
            ].map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between text-muted">
                    <span className="text-xs uppercase tracking-[0.14em]">{card.label}</span>
                    <Icon className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold text-ink">{card.value}</p>
                </div>
              )
            })}
          </div>

          <Section
            title="Genre Distribution (Preview Catalogue)"
            description="Track counts by genre before live Spring Boot database analytics are connected."
          >
            <div className="grid gap-3 rounded-2xl border border-line bg-surface p-5">
              {genres.map((genre) => {
                const count = listSongsByGenre(genre.id).length
                const pct = songs.length > 0 ? Math.round((count / songs.length) * 100) : 0
                return (
                  <div key={genre.id} className="grid gap-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ink">{genre.name}</span>
                      <span className="tabular text-muted">
                        {count} track(s) ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Section>
        </div>
      ) : null}

      {activeTab === 'songs' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <form
            noValidate
            onSubmit={handleCreateSong}
            className="grid gap-4 self-start rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="font-display text-lg font-semibold text-ink">Upload &amp; Publish Song</h2>
            <TextField
              label="Song Title"
              name="songTitle"
              placeholder="Midnight Horizon"
              value={songTitle}
              onChange={(event) => setSongTitle(event.target.value)}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label htmlFor="admin-song-album" className="text-sm text-ink">
                  Album
                </label>
                <select
                  id="admin-song-album"
                  value={songAlbumId}
                  onChange={(event) => setSongAlbumId(event.target.value)}
                  className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                >
                  {albums.map((album) => (
                    <option key={album.id} value={album.id}>
                      {album.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="admin-song-genre" className="text-sm text-ink">
                  Genre
                </label>
                <select
                  id="admin-song-genre"
                  value={songGenreId}
                  onChange={(event) => setSongGenreId(event.target.value)}
                  className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                >
                  {genres.map((genre) => (
                    <option key={genre.id} value={genre.id}>
                      {genre.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <TextField
              label="Duration (seconds)"
              name="songDuration"
              type="number"
              min={1}
              value={songDuration}
              onChange={(event) => setSongDuration(event.target.value)}
            />

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink">Artist Credits (song_artists)</span>
                <button
                  type="button"
                  onClick={() =>
                    setCredits((prev) => [
                      ...prev,
                      { artistId: artists[0]?.id ?? '', role: 'FEATURED' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-soft hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Artist Credit
                </button>
              </div>
              {credits.map((credit, idx) => (
                <div key={idx} className="flex gap-2">
                  <select
                    aria-label={`Credit artist ${idx + 1}`}
                    value={credit.artistId}
                    onChange={(event) =>
                      setCredits((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, artistId: event.target.value } : item,
                        ),
                      )
                    }
                    className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    {artists.map((artist) => (
                      <option key={artist.id} value={artist.id}>
                        {artist.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Credit role ${idx + 1}`}
                    value={credit.role}
                    onChange={(event) =>
                      setCredits((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, role: event.target.value as CreditRole } : item,
                        ),
                      )
                    }
                    className="h-10 rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    <option value="PRIMARY">PRIMARY</option>
                    <option value="FEATURED">FEATURED</option>
                  </select>
                  {credits.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove credit ${idx + 1}`}
                      onClick={() => setCredits((prev) => prev.filter((_, i) => i !== idx))}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-line text-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="grid gap-1.5">
              <label htmlFor="admin-audio-upload" className="text-sm text-ink">
                Audio File (Object Storage)
              </label>
              <input
                id="admin-audio-upload"
                type="file"
                accept="audio/*"
                onChange={(event) => setAudioFile(event.target.files?.[0] ?? null)}
                className="rounded-xl border border-line bg-canvas p-2.5 text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-raised file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-ink">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={songPublished}
                  onChange={(event) => setSongPublished(event.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                Publish immediately
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={songExplicit}
                  onChange={(event) => setSongExplicit(event.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                Explicit content
              </label>
            </div>

            <Button type="submit" disabled={busy}>
              {busy ? 'Submitting...' : 'Create Song'}
            </Button>
          </form>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">
              Catalogue Songs ({songs.length})
            </h2>
            <div className="max-h-[540px] divide-y divide-line overflow-y-auto">
              {songs.map((song) => (
                <div key={song.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{song.title}</p>
                    <p className="truncate text-xs text-muted">
                      {song.artistName} · {song.albumTitle} · {formatTime(song.durationSeconds)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          () => updateAdminSongPublish(song.id, false),
                          `Updated publish status for "${song.title}".`,
                        )
                      }
                      className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
                    >
                      Unpublish
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete song ${song.title}`}
                      onClick={() =>
                        runAdminAction(
                          () => deleteAdminSong(song.id),
                          `Deleted "${song.title}" via API.`,
                        )
                      }
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-danger/15 hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'artists' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <form
            noValidate
            onSubmit={handleCreateArtist}
            className="grid gap-4 self-start rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="font-display text-lg font-semibold text-ink">Create Artist</h2>
            <TextField
              label="Artist Name"
              name="artistName"
              value={artistName}
              onChange={(event) => setArtistName(event.target.value)}
            />
            <div className="grid gap-1.5">
              <label htmlFor="admin-artist-bio" className="text-sm text-ink">
                Biography
              </label>
              <textarea
                id="admin-artist-bio"
                rows={3}
                value={artistBio}
                onChange={(event) => setArtistBio(event.target.value)}
                className="w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="admin-artist-art" className="flex items-center gap-2 text-sm text-ink">
                <ImageIcon className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                Artist Artwork
              </label>
              <input
                id="admin-artist-art"
                type="file"
                accept="image/*"
                onChange={(event) => setArtistArtFile(event.target.files?.[0] ?? null)}
                className="rounded-xl border border-line bg-canvas p-2.5 text-xs text-muted"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={artistVerified}
                onChange={(event) => setArtistVerified(event.target.checked)}
                className="accent-[#8B5CF6]"
              />
              Verified artist badge
            </label>
            <Button type="submit" disabled={busy}>
              Create Artist
            </Button>
          </form>

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface p-5">
            {artists.map((artist) => (
              <div key={artist.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {artist.name} {artist.verified ? '✓' : ''}
                  </p>
                  <p className="truncate text-xs text-muted">{artist.bio}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete artist ${artist.name}`}
                  onClick={() =>
                    runAdminAction(
                      () => deleteAdminArtist(artist.id),
                      `Deleted artist "${artist.name}".`,
                    )
                  }
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/15 hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'albums' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <form
            noValidate
            onSubmit={handleCreateAlbum}
            className="grid gap-4 self-start rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="font-display text-lg font-semibold text-ink">Create Album</h2>
            <TextField
              label="Album Title"
              name="albumTitle"
              value={albumTitle}
              onChange={(event) => setAlbumTitle(event.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label htmlFor="admin-album-artist" className="text-sm text-ink">
                  Primary Artist
                </label>
                <select
                  id="admin-album-artist"
                  value={albumArtistId}
                  onChange={(event) => setAlbumArtistId(event.target.value)}
                  className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                >
                  {artists.map((artist) => (
                    <option key={artist.id} value={artist.id}>
                      {artist.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="admin-album-type" className="text-sm text-ink">
                  Release Type
                </label>
                <select
                  id="admin-album-type"
                  value={albumType}
                  onChange={(event) => setAlbumType(event.target.value as AlbumType)}
                  className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                >
                  <option value="ALBUM">ALBUM</option>
                  <option value="EP">EP</option>
                  <option value="SINGLE">SINGLE</option>
                </select>
              </div>
            </div>
            <TextField
              label="Release Year"
              name="albumYear"
              type="number"
              value={albumYear}
              onChange={(event) => setAlbumYear(event.target.value)}
            />
            <TextField
              label="Description"
              name="albumDescription"
              value={albumDescription}
              onChange={(event) => setAlbumDescription(event.target.value)}
            />
            <div className="grid gap-1.5">
              <label htmlFor="admin-album-art" className="text-sm text-ink">
                Cover Artwork
              </label>
              <input
                id="admin-album-art"
                type="file"
                accept="image/*"
                onChange={(event) => setAlbumArtFile(event.target.files?.[0] ?? null)}
                className="rounded-xl border border-line bg-canvas p-2.5 text-xs text-muted"
              />
            </div>
            <Button type="submit" disabled={busy}>
              Create Album
            </Button>
          </form>

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface p-5">
            {albums.map((album) => (
              <div key={album.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {album.title} ({album.releaseYear})
                  </p>
                  <p className="truncate text-xs text-muted">
                    {album.albumType} · {album.description}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete album ${album.title}`}
                  onClick={() =>
                    runAdminAction(
                      () => deleteAdminAlbum(album.id),
                      `Deleted album "${album.title}".`,
                    )
                  }
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/15 hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'genres' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <form
            noValidate
            onSubmit={handleCreateGenre}
            className="grid gap-4 self-start rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="font-display text-lg font-semibold text-ink">Create Genre</h2>
            <TextField
              label="Genre Name"
              name="genreName"
              value={genreName}
              onChange={(event) => setGenreName(event.target.value)}
            />
            <TextField
              label="Description"
              name="genreDescription"
              value={genreDescription}
              onChange={(event) => setGenreDescription(event.target.value)}
            />
            <Button type="submit" disabled={busy}>
              Create Genre
            </Button>
          </form>

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface p-5">
            {genres.map((genre) => (
              <div key={genre.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{genre.name}</p>
                  <p className="truncate text-xs text-muted">{genre.description}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete genre ${genre.name}`}
                  onClick={() =>
                    runAdminAction(
                      () => deleteAdminGenre(genre.id),
                      `Deleted genre "${genre.name}".`,
                    )
                  }
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/15 hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'users' ? (
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">User Management</h2>
              <p className="text-xs text-muted">
                Queries <code className="text-accent-soft">/api/admin/users</code> directly from Spring Boot.
              </p>
            </div>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() =>
                runAdminAction(async () => {
                  const list = await fetchAdminUsers()
                  setAdminUsers(list)
                }, 'Loaded users from Spring Boot API.')
              }
            >
              Load Users
            </Button>
          </div>

          {adminUsers.length === 0 ? (
            <p className="rounded-xl border border-line bg-canvas/50 p-6 text-center text-xs text-muted">
              No users loaded. Click &quot;Load Users&quot; when the Spring Boot backend is online.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {adminUsers.map((account) => (
                <div key={account.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-ink">{account.displayName}</p>
                    <p className="text-xs text-muted">
                      {account.email} · @{account.username}
                    </p>
                  </div>
                  <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-accent-soft">
                    {account.roles.join(', ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
