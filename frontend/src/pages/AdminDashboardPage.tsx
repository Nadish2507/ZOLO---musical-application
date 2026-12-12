import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BarChart3,
  Disc3,
  FileAudio,
  Image as ImageIcon,
  Music,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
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
  deleteAdminSongAudio,
  fetchAdminCatalogOptions,
  fetchAdminSongs,
  fetchAdminStats,
  fetchAdminUsers,
  updateAdminSong,
  updateAdminSongPublish,
  uploadAdminMedia,
  uploadAdminSongAudio,
  validateAudioUploadFile,
  verifyAdminHealth,
  type AdminCatalogOptionsResponse,
  type AdminSongAudioItem,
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
  const [statsLoading, setStatsLoading] = useState(false)
  const [adminUsers, setAdminUsers] = useState<AuthUser[]>([])
  const [adminSongs, setAdminSongs] = useState<AdminSongAudioItem[]>([])
  const [adminSongsLoading, setAdminSongsLoading] = useState(false)
  const [adminOptions, setAdminOptions] = useState<AdminCatalogOptionsResponse | null>(null)
  const [audioTargetSongId, setAudioTargetSongId] = useState('')
  const [audioAssetFile, setAudioAssetFile] = useState<File | null>(null)
  const [audioOverrideDuration, setAudioOverrideDuration] = useState('')
  const [audioUploadProgress, setAudioUploadProgress] = useState<number | null>(null)

  // Edit Song modal state
  const [editingSongItem, setEditingSongItem] = useState<AdminSongAudioItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editAlbumId, setEditAlbumId] = useState('')
  const [editGenreId, setEditGenreId] = useState('')
  const [editDuration, setEditDuration] = useState('')
  const [editExplicit, setEditExplicit] = useState(false)
  const [editPublished, setEditPublished] = useState(true)
  const [editCredits, setEditCredits] = useState<Array<{ artistId: string; role: CreditRole }>>([])
  const [editError, setEditError] = useState<string | null>(null)
  const [editSaving, setEditSaving] = useState(false)

  const refreshAdminSongs = async (silent = false) => {
    if (!silent) {
      setAdminSongsLoading(true)
    }
    try {
      const rawItems = await fetchAdminSongs()
      const items = Array.isArray(rawItems) ? rawItems : []
      setAdminSongs(items)
      setAudioTargetSongId((prev) =>
        prev && items.some((item) => item.song.id === prev) ? prev : (items[0]?.song.id ?? ''),
      )
    } catch (error) {
      if (!silent) {
        setApiFeedback({ kind: 'error', text: getErrorMessage(error) })
      }
    } finally {
      if (!silent) {
        setAdminSongsLoading(false)
      }
    }
  }

  useEffect(() => {
    if (!isAdmin) {
      setAdminSongs([])
      setAdminOptions(null)
      setLiveStats(null)
      return
    }
    void refreshAdminSongs(true)
    void fetchAdminCatalogOptions()
      .then((options) => {
        if (options && Array.isArray(options.artists)) {
          setAdminOptions(options)
        }
      })
      .catch(() => {
        // Fallback options come from preview catalogue if options endpoint is offline
      })
    void fetchAdminStats()
      .then((stats) => setLiveStats(stats))
      .catch(() => {
        // Silent background fetch; manual Sync Live Data surfaces actionable errors
      })
  }, [isAdmin])

  useEffect(() => {
    if (!editingSongItem) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !editSaving) {
        setEditingSongItem(null)
        setEditError(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editingSongItem, editSaving])

  // Reference catalogue items for preview/inspection (live MySQL options preferred when available)
  const counts = catalogueCounts()
  const songs = listSongCards()
  const fallbackArtists = listArtists()
  const fallbackAlbums = listAlbums()
  const fallbackGenres = listGenres()
  const artists = adminOptions?.artists?.length ? adminOptions.artists : fallbackArtists
  const albums = adminOptions?.albums?.length ? adminOptions.albums : fallbackAlbums
  const genres = adminOptions?.genres?.length ? adminOptions.genres : fallbackGenres
  const catalogueRows: AdminSongAudioItem[] =
    adminSongs.length > 0
      ? adminSongs
      : songs.map((song) => ({
          song,
          releaseStatus: 'PUBLISHED',
          audio: null,
        }))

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

  const handleUploadSongAudio = async (event: FormEvent) => {
    event.preventDefault()
    if (!audioTargetSongId) {
      setApiFeedback({ kind: 'error', text: 'Select a target song from the catalogue first.' })
      return
    }
    const validationErr = await validateAudioUploadFile(audioAssetFile)
    if (validationErr) {
      setApiFeedback({ kind: 'error', text: validationErr })
      return
    }
    const parsedDuration = audioOverrideDuration.trim()
      ? Number(audioOverrideDuration.trim())
      : undefined
    if (
      parsedDuration !== undefined &&
      (!Number.isFinite(parsedDuration) || parsedDuration <= 0)
    ) {
      setApiFeedback({
        kind: 'error',
        text: 'Duration override must be a positive number of seconds.',
      })
      return
    }

    setApiFeedback(null)
    setBusy(true)
    setAudioUploadProgress(0)
    try {
      const uploaded = await uploadAdminSongAudio(audioTargetSongId, audioAssetFile!, {
        durationSeconds: parsedDuration,
        onProgress: (percent) => setAudioUploadProgress(percent),
      })
      setAdminSongs((prev) =>
        prev.map((item) =>
          item.song.id === audioTargetSongId
            ? {
                ...item,
                song: {
                  ...item.song,
                  durationSeconds: uploaded.durationSeconds,
                  hasAudio: uploaded.uploadStatus === 'READY',
                },
                audio: uploaded,
              }
            : item,
        ),
      )
      setAudioAssetFile(null)
      setAudioOverrideDuration('')
      setApiFeedback({
        kind: 'success',
        text: `Audio asset uploaded (${uploaded.audioFormat}, ${Math.max(1, Math.round(uploaded.fileSizeBytes / 1024))} KB) — status: ${uploaded.uploadStatus}.`,
      })
    } catch (error) {
      setApiFeedback({ kind: 'error', text: getErrorMessage(error) })
      if (isAdmin) {
        void refreshAdminSongs(true)
      }
    } finally {
      setBusy(false)
      setAudioUploadProgress(null)
    }
  }

  const handleDeleteSongAudio = async (songId: string, songTitleLabel: string) => {
    await runAdminAction(async () => {
      await deleteAdminSongAudio(songId)
      setAdminSongs((prev) =>
        prev.map((item) =>
          item.song.id === songId
            ? {
                ...item,
                song: { ...item.song, hasAudio: false },
                audio: null,
              }
            : item,
        ),
      )
    }, `Removed active audio asset for "${songTitleLabel}".`)
  }

  const openEditSongModal = (item: AdminSongAudioItem) => {
    const orderedCredits =
      item.song.artists && item.song.artists.length > 0
        ? [...item.song.artists]
            .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
            .map((c) => ({ artistId: c.id, role: c.role }))
        : [{ artistId: item.song.artistId ?? artists[0]?.id ?? '', role: 'PRIMARY' as CreditRole }]

    setEditingSongItem(item)
    setEditTitle(item.song.title)
    setEditAlbumId(item.song.albumId ?? '')
    setEditGenreId(item.song.genreId ?? item.song.genres?.[0]?.id ?? '')
    setEditDuration(String(item.song.durationSeconds))
    setEditExplicit(Boolean(item.song.explicitContent))
    setEditPublished(item.releaseStatus === 'PUBLISHED')
    setEditCredits(orderedCredits)
    setEditError(null)
  }

  const closeEditSongModal = () => {
    if (editSaving) {
      return
    }
    setEditingSongItem(null)
    setEditError(null)
  }

  const handleSaveEditSong = async (event: FormEvent) => {
    event.preventDefault()
    if (!editingSongItem) {
      return
    }
    setEditError(null)

    const trimmedTitle = editTitle.trim()
    if (trimmedTitle.length < 2) {
      setEditError('Song title must be at least 2 characters.')
      return
    }

    const parsedDuration = Number(editDuration)
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1) {
      setEditError('Duration must be a positive integer number of seconds.')
      return
    }

    if (editCredits.length === 0 || editCredits.some((c) => !c.artistId)) {
      setEditError('Assign at least one valid artist credit.')
      return
    }

    if (!editCredits.some((c) => c.role === 'PRIMARY')) {
      setEditError('At least one PRIMARY artist credit is required.')
      return
    }

    const seenPairs = new Set<string>()
    for (const credit of editCredits) {
      const key = `${credit.artistId}:${credit.role}`
      if (seenPairs.has(key)) {
        setEditError('Duplicate artist and credit role entries are not allowed.')
        return
      }
      seenPairs.add(key)
    }

    setEditSaving(true)
    try {
      const updated = await updateAdminSong(editingSongItem.song.id, {
        title: trimmedTitle,
        albumId: editAlbumId || null,
        genreId: editGenreId || null,
        durationSeconds: parsedDuration,
        explicitContent: editExplicit,
        published: editPublished,
        credits: editCredits.map((credit, index) => ({
          artistId: credit.artistId,
          role: credit.role,
          displayOrder: index + 1,
        })),
      })

      setAdminSongs((prev) =>
        prev.map((item) => (item.song.id === updated.song.id ? updated : item)),
      )
      setEditingSongItem(null)
      setApiFeedback({
        kind: 'success',
        text: `Updated "${updated.song.title}" in catalogue without modifying existing audio assets.`,
      })
      void refreshAdminSongs(true)
      void fetchAdminStats()
        .then((stats) => setLiveStats(stats))
        .catch(() => {})
    } catch (error) {
      setEditError(getErrorMessage(error))
    } finally {
      setEditSaving(false)
    }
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
            disabled={busy || statsLoading}
            onClick={() => {
              setStatsLoading(true)
              void runAdminAction(async () => {
                const stats = await fetchAdminStats()
                setLiveStats(stats)
              }, 'Synced live platform analytics.').finally(() => {
                setStatsLoading(false)
              })
            }}
            className="gap-2"
          >
            <RefreshCw className={cn('h-4 w-4', statsLoading ? 'animate-spin' : '')} aria-hidden="true" />
            {statsLoading ? 'Syncing Data...' : 'Sync Live Data'}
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {[
              { label: 'Users', value: liveStats?.totalUsers ?? adminUsers.length, icon: Users },
              { label: 'Songs', value: liveStats?.totalSongs ?? counts.songs, icon: Music },
              { label: 'Artists', value: liveStats?.totalArtists ?? counts.artists, icon: Users },
              { label: 'Albums', value: liveStats?.totalAlbums ?? counts.albums, icon: Disc3 },
              { label: 'Genres', value: liveStats?.totalGenres ?? genres.length, icon: BarChart3 },
              {
                label: 'Streams',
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
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <form
              noValidate
              onSubmit={handleUploadSongAudio}
              className="grid gap-4 self-start rounded-2xl border border-line bg-surface p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Song Audio Management
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Upload, replace, or remove authenticated audio assets in object storage.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy || adminSongsLoading}
                  onClick={() => void refreshAdminSongs(false)}
                  className="h-8 gap-1.5 px-2.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Sync Songs
                </Button>
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="audio-target-song" className="text-sm text-ink">
                  Target Catalogue Song
                </label>
                <select
                  id="audio-target-song"
                  value={audioTargetSongId}
                  onChange={(event) => setAudioTargetSongId(event.target.value)}
                  className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                >
                  {adminSongs.length === 0 ? (
                    <option value="">No backend songs loaded</option>
                  ) : (
                    adminSongs.map((item) => (
                      <option key={item.song.id} value={item.song.id}>
                        {item.song.title} — {item.song.artistName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="admin-audio-asset-file" className="text-sm text-ink">
                  Audio File (MP3, WAV, FLAC, OGG, AAC, M4A · max 50 MB)
                </label>
                <input
                  id="admin-audio-asset-file"
                  type="file"
                  accept=".mp3,.wav,.flac,.ogg,.aac,.m4a,audio/*"
                  onChange={(event) => setAudioAssetFile(event.target.files?.[0] ?? null)}
                  className="rounded-xl border border-line bg-canvas p-2.5 text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-raised file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink"
                />
                {audioAssetFile ? (
                  <p className="text-[11px] text-muted">
                    Selected: {audioAssetFile.name} (
                    {Math.max(1, Math.round(audioAssetFile.size / 1024))} KB)
                  </p>
                ) : null}
              </div>

              <TextField
                label="Duration Override (seconds, optional)"
                name="audioOverrideDuration"
                type="number"
                min={1}
                placeholder="Leave blank to keep catalogue duration"
                value={audioOverrideDuration}
                onChange={(event) => setAudioOverrideDuration(event.target.value)}
              />

              {audioUploadProgress !== null ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-accent-soft">
                    <span>Uploading audio to secure storage...</span>
                    <span className="tabular">{audioUploadProgress}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Audio upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={audioUploadProgress}
                    className="h-2 overflow-hidden rounded-full bg-canvas"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${audioUploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <Button type="submit" disabled={busy}>
                {busy ? 'Uploading Audio...' : 'Upload Audio Asset'}
              </Button>
            </form>

            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="mb-3 font-display text-lg font-semibold text-ink">
                Live Song Audio Assets ({adminSongs.length})
              </h2>
              {adminSongsLoading ? (
                <p role="status" className="text-xs text-muted">
                  Loading backend songs...
                </p>
              ) : adminSongs.length === 0 ? (
                <p className="rounded-xl border border-line bg-canvas/50 p-5 text-center text-xs text-muted">
                  No backend songs loaded yet. Sign in as an administrator and click &quot;Sync Songs&quot;.
                </p>
              ) : (
                <div className="max-h-[420px] divide-y divide-line overflow-y-auto">
                  {adminSongs.map((item) => {
                    const status = item.audio?.uploadStatus
                    const isReady = status === 'READY'
                    const isFailed = status === 'FAILED'
                    return (
                      <div
                        key={item.song.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium text-ink">{item.song.title}</p>
                            <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                              {item.releaseStatus}
                            </span>
                            {isReady ? (
                              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-medium text-accent-soft">
                                READY · {item.audio?.audioFormat} ·{' '}
                                {Math.max(1, Math.round((item.audio?.fileSizeBytes ?? 0) / 1024))} KB
                              </span>
                            ) : isFailed ? (
                              <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[10px] font-medium text-danger">
                                FAILED
                              </span>
                            ) : (
                              <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                                Demo fallback (no audio)
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {item.song.artistName} · {item.song.albumTitle} ·{' '}
                            {formatTime(item.song.durationSeconds)}
                          </p>
                          {isFailed && item.audio?.failureReason ? (
                            <p className="mt-0.5 truncate text-[11px] text-danger">
                              {item.audio.failureReason}
                            </p>
                          ) : item.audio?.originalFilename ? (
                            <p className="mt-0.5 truncate text-[11px] text-muted">
                              File: {item.audio.originalFilename}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setAudioTargetSongId(item.song.id)}
                            className="rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-accent"
                          >
                            {isReady ? 'Replace Audio' : 'Select'}
                          </button>
                          {isReady ? (
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Remove audio for ${item.song.title}`}
                              onClick={() => void handleDeleteSongAudio(item.song.id, item.song.title)}
                              className="rounded-lg border border-danger/30 px-2.5 py-1 text-xs text-danger hover:bg-danger/10"
                            >
                              Remove Audio
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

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
              Catalogue Songs ({catalogueRows.length})
            </h2>
            <div className="max-h-[540px] divide-y divide-line overflow-y-auto">
              {catalogueRows.map((item) => {
                const { song } = item
                const isPublished = item.releaseStatus === 'PUBLISHED'
                return (
                  <div key={song.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">{song.title}</p>
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                          {item.releaseStatus}
                        </span>
                        {song.explicitContent ? (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                            E
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted">
                        {song.artistName} · {song.albumTitle} · {formatTime(song.durationSeconds)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Edit song ${song.title}`}
                        onClick={() => openEditSongModal(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent-soft hover:bg-accent/20"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAdminAction(async () => {
                            const updated = await updateAdminSongPublish(song.id, !isPublished)
                            setAdminSongs((prev) =>
                              prev.map((row) => (row.song.id === updated.song.id ? updated : row)),
                            )
                          }, `Updated publish status for "${song.title}".`)
                        }
                        className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
                      >
                        {isPublished ? 'Unpublish' : 'Publish'}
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
                )
              })}
            </div>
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
      {editingSongItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit catalogue song"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Edit Catalogue Song
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  ID: <code className="text-accent-soft">{editingSongItem.song.id}</code> · Audio:{' '}
                  {editingSongItem.audio?.uploadStatus === 'READY' || editingSongItem.song.hasAudio
                    ? 'READY (preserved on save)'
                    : 'Demo fallback (no uploaded audio)'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit song dialog"
                onClick={closeEditSongModal}
                disabled={editSaving}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white/10 hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form noValidate onSubmit={(event) => void handleSaveEditSong(event)} className="mt-4 grid gap-4">
              {editError ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{editError}</span>
                </div>
              ) : null}

              <TextField
                label="Edit Song Title"
                name="editSongTitle"
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <label htmlFor="edit-song-album" className="text-sm text-ink">
                    Edit Album
                  </label>
                  <select
                    id="edit-song-album"
                    value={editAlbumId}
                    onChange={(event) => setEditAlbumId(event.target.value)}
                    className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                  >
                    <option value="">Single (no album)</option>
                    {albums.map((album) => (
                      <option key={album.id} value={album.id}>
                        {album.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-1.5">
                  <label htmlFor="edit-song-genre" className="text-sm text-ink">
                    Edit Genre
                  </label>
                  <select
                    id="edit-song-genre"
                    value={editGenreId}
                    onChange={(event) => setEditGenreId(event.target.value)}
                    className="h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                  >
                    <option value="">Unassigned</option>
                    {genres.map((genre) => (
                      <option key={genre.id} value={genre.id}>
                        {genre.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <TextField
                label="Edit Duration (seconds)"
                name="editSongDuration"
                type="number"
                min={1}
                value={editDuration}
                onChange={(event) => setEditDuration(event.target.value)}
              />

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ink">Artist Credits (ordered)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditCredits((prev) => [
                        ...prev,
                        { artistId: artists[0]?.id ?? '', role: 'FEATURED' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent-soft hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Credit
                  </button>
                </div>
                {editCredits.map((credit, idx) => (
                  <div key={idx} className="flex gap-2">
                    <select
                      aria-label={`Edit credit artist ${idx + 1}`}
                      value={credit.artistId}
                      onChange={(event) =>
                        setEditCredits((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, artistId: event.target.value } : row,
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
                      aria-label={`Edit credit role ${idx + 1}`}
                      value={credit.role}
                      onChange={(event) =>
                        setEditCredits((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, role: event.target.value as CreditRole } : row,
                          ),
                        )
                      }
                      className="h-10 rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                    >
                      <option value="PRIMARY">PRIMARY</option>
                      <option value="FEATURED">FEATURED</option>
                    </select>
                    {editCredits.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove edit credit ${idx + 1}`}
                        onClick={() =>
                          setEditCredits((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="grid h-10 w-10 place-items-center rounded-xl border border-line text-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-5 text-xs text-ink">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editPublished}
                    onChange={(event) => setEditPublished(event.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  Published
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editExplicit}
                    onChange={(event) => setEditExplicit(event.target.checked)}
                    className="accent-[#8B5CF6]"
                  />
                  Explicit content
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={editSaving}
                  onClick={closeEditSongModal}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={editSaving}>
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
