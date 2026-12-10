import { useEffect, useRef, useState, type FormEvent } from 'react'
import axios from 'axios'
import { AlertCircle, Clock3, RefreshCw, Search, Sparkles, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { fetchGenres, searchCatalogApi } from '@/api/catalog'
import { getErrorMessage } from '@/api/errors'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { ArtistCard } from '@/components/catalog/ArtistCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongRow } from '@/components/catalog/SongRow'
import { Button } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { useLibraryStore } from '@/stores/libraryStore'
import type { CatalogSearchResponse, Genre } from '@/types/catalog'

type SearchTab = 'all' | 'songs' | 'albums' | 'artists' | 'playlists'

const TABS: Array<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
]

const EMPTY_RESULTS: CatalogSearchResponse = {
  songs: [],
  albums: [],
  artists: [],
  playlists: [],
  genres: [],
}

const SUGGESTIONS = ['Nova Ell', 'Afterglow Maps', 'Night Drive', 'Violet Hour', 'Kite District']

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const rawTab = (searchParams.get('tab') ?? 'all') as SearchTab
  const activeTab: SearchTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'all'

  const [inputQuery, setInputQuery] = useState(urlQuery)
  const debouncedQuery = useDebouncedValue(inputQuery, 200)

  const [results, setResults] = useState<CatalogSearchResponse>(EMPTY_RESULTS)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchRetryTick, setSearchRetryTick] = useState(0)
  const latestSearchSeq = useRef(0)

  const [genres, setGenres] = useState<Genre[]>([])
  const [genresLoading, setGenresLoading] = useState(true)
  const [genresError, setGenresError] = useState<string | null>(null)

  const searchHistory = useLibraryStore((state) => state.searchHistory)
  const addSearchHistory = useLibraryStore((state) => state.addSearchHistory)
  const removeSearchHistory = useLibraryStore((state) => state.removeSearchHistory)
  const clearSearchHistory = useLibraryStore((state) => state.clearSearchHistory)

  useEffect(() => {
    setInputQuery(urlQuery)
  }, [urlQuery])

  useEffect(() => {
    const trimmedDebounced = debouncedQuery.trim()
    if (trimmedDebounced !== inputQuery.trim()) {
      return
    }
    if (trimmedDebounced === urlQuery.trim()) {
      return
    }
    const nextParams = new URLSearchParams(searchParams)
    if (trimmedDebounced) {
      nextParams.set('q', trimmedDebounced)
    } else {
      nextParams.delete('q')
    }
    setSearchParams(nextParams, { replace: true })
  }, [debouncedQuery, inputQuery, urlQuery, searchParams, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setGenresLoading(true)
    setGenresError(null)

    void fetchGenres(controller.signal)
      .then((data) => {
        if (active) {
          setGenres(data)
        }
      })
      .catch((err: unknown) => {
        if (!active || axios.isCancel(err) || controller.signal.aborted) {
          return
        }
        setGenresError(getErrorMessage(err))
      })
      .finally(() => {
        if (active) {
          setGenresLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const trimmedActiveQuery = debouncedQuery.trim()

  useEffect(() => {
    if (!trimmedActiveQuery) {
      latestSearchSeq.current += 1
      setResults(EMPTY_RESULTS)
      setSearching(false)
      setSearchError(null)
      return
    }

    const requestSeq = latestSearchSeq.current + 1
    latestSearchSeq.current = requestSeq
    const controller = new AbortController()
    setSearching(true)
    setSearchError(null)

    void searchCatalogApi(trimmedActiveQuery, controller.signal)
      .then((data) => {
        if (requestSeq !== latestSearchSeq.current || controller.signal.aborted) {
          return
        }
        setResults(data)
      })
      .catch((err: unknown) => {
        if (
          requestSeq !== latestSearchSeq.current ||
          axios.isCancel(err) ||
          controller.signal.aborted
        ) {
          return
        }
        setSearchError(getErrorMessage(err))
      })
      .finally(() => {
        if (requestSeq === latestSearchSeq.current && !controller.signal.aborted) {
          setSearching(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [trimmedActiveQuery, searchRetryTick])

  const effectiveQuery = inputQuery || urlQuery
  const hasQuery = effectiveQuery.trim().length > 0
  const isDebouncing = inputQuery.trim() !== debouncedQuery.trim()
  const isBusy = isDebouncing || searching

  const totalResults =
    results.songs.length +
    results.albums.length +
    results.artists.length +
    results.playlists.length

  const setTab = (tab: SearchTab) => {
    const nextParams = new URLSearchParams(searchParams)
    if (tab === 'all') {
      nextParams.delete('tab')
    } else {
      nextParams.set('tab', tab)
    }
    setSearchParams(nextParams)
  }

  const applySearch = (term: string) => {
    setSearchError(null)
    setInputQuery(term)
    const trimmed = term.trim()
    const nextParams = new URLSearchParams(searchParams)
    if (trimmed) {
      nextParams.set('q', trimmed)
      addSearchHistory(trimmed)
    } else {
      nextParams.delete('q')
      setResults(EMPTY_RESULTS)
    }
    setSearchParams(nextParams)
  }

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    applySearch(inputQuery)
  }

  const showSongs = activeTab === 'all' || activeTab === 'songs'
  const showAlbums = activeTab === 'all' || activeTab === 'albums'
  const showArtists = activeTab === 'all' || activeTab === 'artists'
  const showPlaylists = activeTab === 'all' || activeTab === 'playlists'

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Global Search"
        title={hasQuery ? `Results for "${effectiveQuery}"` : 'Search ZOLO'}
        description={
          hasQuery
            ? isBusy
              ? 'Searching the published ZOLO catalogue...'
              : `Found ${totalResults} matching item(s) across the ZOLO catalogue.`
            : 'Search published songs, albums, artists, genres, and public playlists.'
        }
      />

      <form onSubmit={handleFormSubmit} className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={inputQuery}
            onChange={(event) => setInputQuery(event.target.value)}
            placeholder="Filter songs, albums, artists, genres, or playlists..."
            aria-label="Search page input"
            className="h-11 w-full rounded-xl border border-line bg-surface pr-10 pl-10 text-sm text-ink outline-none focus:border-accent"
          />
          {inputQuery ? (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => applySearch('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <Button type="submit">Search</Button>
      </form>

      <div role="tablist" aria-label="Search categories" className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? totalResults
              : tab.id === 'songs'
                ? results.songs.length
                : tab.id === 'albums'
                  ? results.albums.length
                  : tab.id === 'artists'
                    ? results.artists.length
                    : results.playlists.length

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setTab(tab.id)}
              className={cn(
                'rounded-full border px-4 py-1.5 text-xs font-medium transition',
                activeTab === tab.id
                  ? 'border-accent bg-accent text-white'
                  : 'border-line bg-surface text-muted hover:text-ink',
              )}
            >
              {tab.label}
              {hasQuery ? ` (${count})` : ''}
            </button>
          )
        })}
      </div>

      {searchError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{searchError}</span>
          </div>
          <Button
            variant="ghost"
            onClick={() => setSearchRetryTick((tick) => tick + 1)}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : null}

      {isBusy ? (
        <div role="status" aria-live="polite" className="space-y-3">
          <p className="text-xs text-accent-soft">Searching catalogue...</p>
          <div className="grid gap-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-14 animate-pulse rounded-xl border border-line bg-surface/70"
              />
            ))}
          </div>
        </div>
      ) : null}

      {!hasQuery ? (
        <div className="space-y-8">
          {searchHistory.length > 0 ? (
            <Section title="Recent Searches">
              <div className="flex flex-wrap items-center gap-2">
                {searchHistory.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface pl-3 pr-1.5 py-1 text-xs text-ink"
                  >
                    <button
                      type="button"
                      onClick={() => applySearch(term)}
                      className="flex items-center gap-1.5 hover:text-accent-soft"
                    >
                      <Clock3 className="h-3 w-3 text-muted" aria-hidden="true" />
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove search ${term}`}
                      onClick={() => removeSearchHistory(term)}
                      className="grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs font-medium text-muted hover:text-ink"
                >
                  Clear all
                </button>
              </div>
            </Section>
          ) : null}

          <Section title="Suggestions">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => applySearch(suggestion)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-raised"
                >
                  <Sparkles className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Browse Genres">
            {genresLoading ? (
              <p role="status" className="text-xs text-accent-soft">
                Loading genres...
              </p>
            ) : genresError ? (
              <p role="alert" className="text-xs text-danger">
                {genresError}
              </p>
            ) : genres.length === 0 ? (
              <p className="text-xs text-muted">No genres available yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {genres.map((genre) => (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => applySearch(genre.name)}
                    className="lift rounded-2xl border border-line bg-surface p-4 text-left"
                  >
                    <p className="font-display text-base font-semibold text-ink">{genre.name}</p>
                    <p className="mt-1 text-xs text-muted">{genre.description ?? ''}</p>
                  </button>
                ))}
              </div>
            )}
          </Section>
        </div>
      ) : null}

      {hasQuery && !isBusy && !searchError && totalResults === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-base font-medium text-ink">No results matched "{effectiveQuery}".</p>
          <p className="mt-1 text-sm text-muted">
            Try searching for Nova Ell, Afterglow Maps, Glass Harbor, or Violet Hour.
          </p>
        </div>
      ) : null}

      {hasQuery && showSongs && results.songs.length > 0 ? (
        <Section title="Songs">
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {results.songs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx + 1} contextQueue={results.songs} />
            ))}
          </div>
        </Section>
      ) : null}

      {hasQuery && showAlbums && results.albums.length > 0 ? (
        <Section title="Albums">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {results.albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </Section>
      ) : null}

      {hasQuery && showArtists && results.artists.length > 0 ? (
        <Section title="Artists">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {results.artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </Section>
      ) : null}

      {hasQuery && showPlaylists && results.playlists.length > 0 ? (
        <Section title="Playlists">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.playlists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                id={playlist.id}
                title={playlist.title}
                description={playlist.description}
                songIds={playlist.songIds}
                tracks={playlist.tracks}
                artworkUrl={playlist.artworkUrl}
                isPublic={playlist.isPublic}
                badge="ZOLO"
              />
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  )
}
