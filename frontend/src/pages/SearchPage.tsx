import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import axios from 'axios'
import { AlertCircle, Clock3, RefreshCw, Search, Sparkles, X } from 'lucide-react'
import { useSearchParams, type SetURLSearchParams } from 'react-router-dom'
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
import { useSearchStore } from '@/stores/searchStore'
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

function resolveSearchStatusCount(results: CatalogSearchResponse, tab: SearchTab): number {
  switch (tab) {
    case 'all':
      return (
        results.songs.length +
        results.albums.length +
        results.artists.length +
        results.playlists.length
      )
    case 'songs':
      return results.songs.length
    case 'albums':
      return results.albums.length
    case 'artists':
      return results.artists.length
    case 'playlists':
      return results.playlists.length
  }
}

const SearchHeader = memo(function SearchHeader({
  isBusy,
  totalResults,
  initialUrlQuery,
  didMount,
}: {
  isBusy: boolean
  totalResults: number
  initialUrlQuery: string
  didMount: boolean
}) {
  const storeQuery = useSearchStore((state) => state.query)
  const effectiveQuery = didMount ? storeQuery : storeQuery || initialUrlQuery
  const hasQuery = effectiveQuery.trim().length > 0

  return (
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
  )
})

const SearchInputForm = memo(function SearchInputForm({
  onSubmitQuery,
  onClear,
}: {
  onSubmitQuery: (query: string) => void
  onClear: () => void
}) {
  const inputQuery = useSearchStore((state) => state.query)
  const setQuery = useSearchStore((state) => state.setQuery)

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmitQuery(inputQuery)
  }

  return (
    <form onSubmit={handleFormSubmit} className="flex flex-wrap gap-2">
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={inputQuery}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter songs, albums, artists, genres, or playlists..."
          aria-label="Search page input"
          className="h-11 w-full rounded-xl border border-line bg-surface pr-10 pl-10 text-sm text-ink outline-none focus:border-accent"
        />
        {inputQuery ? (
          <button
            type="button"
            aria-label="Clear search query"
            onClick={onClear}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <Button type="submit">Search</Button>
    </form>
  )
})

const SearchTabsBar = memo(function SearchTabsBar({
  activeTab,
  hasQuery,
  results,
  onSelectTab,
}: {
  activeTab: SearchTab
  hasQuery: boolean
  results: CatalogSearchResponse
  onSelectTab: (tab: SearchTab) => void
}) {
  return (
    <div role="tablist" aria-label="Search categories" className="flex flex-wrap gap-2">
      {TABS.map((tab) => {
        const count = resolveSearchStatusCount(results, tab.id)
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => onSelectTab(tab.id)}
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
  )
})

const SearchDiscoverySection = memo(function SearchDiscoverySection({
  genres,
  genresLoading,
  genresError,
  onApplySearch,
}: {
  genres: Genre[]
  genresLoading: boolean
  genresError: string | null
  onApplySearch: (term: string) => void
}) {
  const searchHistory = useLibraryStore((state) => state.searchHistory)
  const removeSearchHistory = useLibraryStore((state) => state.removeSearchHistory)
  const clearSearchHistory = useLibraryStore((state) => state.clearSearchHistory)

  return (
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
                  onClick={() => onApplySearch(term)}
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
              onClick={() => onApplySearch(suggestion)}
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
                onClick={() => onApplySearch(genre.name)}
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
  )
})

const EmptySearchNotice = memo(function EmptySearchNotice() {
  const query = useSearchStore((state) => state.query)
  return (
    <div className="rounded-2xl border border-line bg-surface p-8 text-center">
      <p className="text-base font-medium text-ink">No results matched "{query}".</p>
      <p className="mt-1 text-sm text-muted">
        Try searching for Nova Ell, Afterglow Maps, Glass Harbor, or Violet Hour.
      </p>
    </div>
  )
})

const SearchResultsSection = memo(function SearchResultsSection({
  hasQuery,
  activeTab,
  results,
  isBusy,
  searchError,
  totalResults,
}: {
  hasQuery: boolean
  activeTab: SearchTab
  results: CatalogSearchResponse
  isBusy: boolean
  searchError: string | null
  totalResults: number
}) {
  if (!hasQuery) {
    return null
  }

  const showSongs = activeTab === 'all' || activeTab === 'songs'
  const showAlbums = activeTab === 'all' || activeTab === 'albums'
  const showArtists = activeTab === 'all' || activeTab === 'artists'
  const showPlaylists = activeTab === 'all' || activeTab === 'playlists'

  return (
    <>
      {!isBusy && !searchError && totalResults === 0 ? <EmptySearchNotice /> : null}

      {showSongs && results.songs.length > 0 ? (
        <Section title="Songs">
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {results.songs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx + 1} contextQueue={results.songs} />
            ))}
          </div>
        </Section>
      ) : null}

      {showAlbums && results.albums.length > 0 ? (
        <Section title="Albums">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {results.albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </Section>
      ) : null}

      {showArtists && results.artists.length > 0 ? (
        <Section title="Artists">
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {results.artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </Section>
      ) : null}

      {showPlaylists && results.playlists.length > 0 ? (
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
    </>
  )
})

const SearchCoordinator = memo(function SearchCoordinator({
  urlQuery,
  flushTerm,
  searchRetryTick,
  lastSyncedUrlQueryRef,
  setSearchParams,
  onDebouncingChange,
  onSearchingChange,
  onResultsChange,
  onErrorChange,
}: {
  urlQuery: string
  flushTerm: string | null
  searchRetryTick: number
  lastSyncedUrlQueryRef: { current: string | null }
  setSearchParams: SetURLSearchParams
  onDebouncingChange: (debouncing: boolean) => void
  onSearchingChange: (searching: boolean) => void
  onResultsChange: (results: CatalogSearchResponse) => void
  onErrorChange: (error: string | null) => void
}) {
  const storeQuery = useSearchStore((state) => state.query)
  const effectiveRaw = lastSyncedUrlQueryRef.current === null ? urlQuery : storeQuery
  const trimmedInput = effectiveRaw.trim()
  const debouncedTrimmed = useDebouncedValue(trimmedInput, 200)
  const targetQuery =
    trimmedInput.length === 0
      ? ''
      : flushTerm !== null && flushTerm === trimmedInput
        ? flushTerm
        : debouncedTrimmed

  const isDebouncing = trimmedInput.length > 0 && targetQuery !== trimmedInput
  const latestSearchSeq = useRef(0)

  useEffect(() => {
    onDebouncingChange(isDebouncing)
  }, [isDebouncing, onDebouncingChange])

  useEffect(() => {
    if (trimmedInput.length === 0) {
      latestSearchSeq.current += 1
      onResultsChange(EMPTY_RESULTS)
      onSearchingChange(false)
      onErrorChange(null)
    }
  }, [trimmedInput, onResultsChange, onSearchingChange, onErrorChange])

  useEffect(() => {
    if (lastSyncedUrlQueryRef.current === null) {
      return
    }
    if (targetQuery !== trimmedInput) {
      return
    }
    const normalizedUrl = urlQuery.trim()
    if (targetQuery === normalizedUrl) {
      return
    }
    lastSyncedUrlQueryRef.current = targetQuery
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (targetQuery) {
          next.set('q', targetQuery)
        } else {
          next.delete('q')
        }
        return next
      },
      { replace: true },
    )
  }, [targetQuery, trimmedInput, urlQuery, lastSyncedUrlQueryRef, setSearchParams])

  useEffect(() => {
    if (!targetQuery) {
      latestSearchSeq.current += 1
      onResultsChange(EMPTY_RESULTS)
      onSearchingChange(false)
      onErrorChange(null)
      return
    }

    const requestSeq = latestSearchSeq.current + 1
    latestSearchSeq.current = requestSeq
    const controller = new AbortController()
    onSearchingChange(true)
    onErrorChange(null)

    void searchCatalogApi(targetQuery, controller.signal)
      .then((data) => {
        if (requestSeq !== latestSearchSeq.current || controller.signal.aborted) {
          return
        }
        onResultsChange(data)
      })
      .catch((err: unknown) => {
        if (
          requestSeq !== latestSearchSeq.current ||
          axios.isCancel(err) ||
          controller.signal.aborted
        ) {
          return
        }
        onErrorChange(getErrorMessage(err))
      })
      .finally(() => {
        if (requestSeq === latestSearchSeq.current && !controller.signal.aborted) {
          onSearchingChange(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [targetQuery, searchRetryTick, onResultsChange, onSearchingChange, onErrorChange])

  return null
})

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  const rawTab = (searchParams.get('tab') ?? 'all') as SearchTab
  const activeTab: SearchTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'all'

  const setQuery = useSearchStore((state) => state.setQuery)
  const submitQuery = useSearchStore((state) => state.submitQuery)
  const addSearchHistory = useLibraryStore((state) => state.addSearchHistory)

  const lastSyncedUrlQueryRef = useRef<string | null>(null)
  const [didMount, setDidMount] = useState(false)
  const [flushTerm, setFlushTerm] = useState<string | null>(null)
  const [debouncing, setDebouncing] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchRetryTick, setSearchRetryTick] = useState(0)
  const [results, setResults] = useState<CatalogSearchResponse>(EMPTY_RESULTS)

  const [genres, setGenres] = useState<Genre[]>([])
  const [genresLoading, setGenresLoading] = useState(true)
  const [genresError, setGenresError] = useState<string | null>(null)

  const hasQuery = useSearchStore(
    (state) => (didMount ? state.query : state.query || urlQuery).trim().length > 0,
  )

  useEffect(() => {
    setDidMount(true)
    if (lastSyncedUrlQueryRef.current === null || urlQuery !== lastSyncedUrlQueryRef.current) {
      lastSyncedUrlQueryRef.current = urlQuery
      setQuery(urlQuery)
      setFlushTerm(urlQuery.trim() || null)
    }
  }, [urlQuery, setQuery])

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

  const applySearch = useCallback(
    (term: string) => {
      setSearchError(null)
      const trimmed = term.trim()
      lastSyncedUrlQueryRef.current = trimmed
      submitQuery(term)
      setFlushTerm(trimmed || null)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (trimmed) {
            next.set('q', trimmed)
          } else {
            next.delete('q')
          }
          return next
        },
        { replace: true },
      )
      if (trimmed) {
        addSearchHistory(trimmed)
      } else {
        setResults(EMPTY_RESULTS)
      }
    },
    [addSearchHistory, setSearchParams, submitQuery],
  )

  const handleClear = useCallback(() => {
    applySearch('')
  }, [applySearch])

  const setTab = useCallback(
    (tab: SearchTab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (tab === 'all') {
            next.delete('tab')
          } else {
            next.set('tab', tab)
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const deferredResults = useDeferredValue(results)
  const deferredTab = useDeferredValue(activeTab)
  const isBusy = debouncing || searching
  const totalResults = resolveSearchStatusCount(deferredResults, 'all')

  return (
    <div className="page-enter space-y-6">
      <SearchCoordinator
        urlQuery={urlQuery}
        flushTerm={flushTerm}
        searchRetryTick={searchRetryTick}
        lastSyncedUrlQueryRef={lastSyncedUrlQueryRef}
        setSearchParams={setSearchParams}
        onDebouncingChange={setDebouncing}
        onSearchingChange={setSearching}
        onResultsChange={setResults}
        onErrorChange={setSearchError}
      />

      <SearchHeader
        isBusy={isBusy}
        totalResults={totalResults}
        initialUrlQuery={urlQuery}
        didMount={didMount}
      />

      <SearchInputForm onSubmitQuery={applySearch} onClear={handleClear} />

      <SearchTabsBar
        activeTab={activeTab}
        hasQuery={hasQuery}
        results={deferredResults}
        onSelectTab={setTab}
      />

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

      {hasQuery && isBusy ? (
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
        <SearchDiscoverySection
          genres={genres}
          genresLoading={genresLoading}
          genresError={genresError}
          onApplySearch={applySearch}
        />
      ) : null}

      <SearchResultsSection
        hasQuery={hasQuery}
        activeTab={deferredTab}
        results={deferredResults}
        isBusy={isBusy}
        searchError={searchError}
        totalResults={totalResults}
      />
    </div>
  )
}
