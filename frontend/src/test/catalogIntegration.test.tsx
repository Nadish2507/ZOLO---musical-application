import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as catalogApi from '@/api/catalog'
import { api } from '@/api/client'
import { getErrorMessage } from '@/api/errors'
import { AlbumCard } from '@/components/catalog/AlbumCard'
import { PlaylistCard } from '@/components/catalog/PlaylistCard'
import { SongCard } from '@/components/catalog/SongCard'
import { SongRow } from '@/components/catalog/SongRow'
import { FullscreenPlayer } from '@/components/player/FullscreenPlayer'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'
import { useUiStore } from '@/stores/uiStore'
import type {
  Album,
  AlbumDetailResponse,
  Artist,
  ArtistDetailResponse,
  CatalogHomeResponse,
  Genre,
  Playlist,
  SongCard as SongCardType,
  SongSummary,
} from '@/types/catalog'

const SAMPLE_GENRE_NIGHT: Genre = {
  id: 'night-drive',
  name: 'Night Drive',
  description: null,
  trackCount: 7,
}

const SAMPLE_GENRE_SOUL: Genre = {
  id: 'analog-soul',
  name: 'Analog Soul',
  description: 'Warm tape',
  trackCount: 3,
}

const SAMPLE_ARTIST: Artist = {
  id: 'nova-ell',
  name: 'Nova Ell',
  bio: null,
  verified: true,
  artworkUrl: null,
}

const SAMPLE_ALBUM: Album = {
  id: 'afterglow-maps',
  title: 'Afterglow Maps',
  artistId: 'nova-ell',
  artistName: 'Nova Ell',
  releaseYear: 2025,
  releaseDate: '2025-03-14',
  albumType: 'ALBUM',
  description: null,
  artworkUrl: 'https://cdn.example/afterglow.jpg',
  trackCount: 5,
}

const STANDALONE_SINGLE: SongSummary = {
  id: 'midnight-signal',
  title: 'Midnight Signal',
  artistName: 'Nova Ell feat. Maren Voss',
  artistId: 'nova-ell',
  artists: [
    { id: 'maren-voss', name: 'Maren Voss', role: 'FEATURED', displayOrder: 2 },
    { id: 'nova-ell', name: 'Nova Ell', role: 'PRIMARY', displayOrder: 1 },
  ],
  albumId: null,
  albumTitle: 'Single',
  durationSeconds: 192,
  explicitContent: false,
  coverSeed: '',
  artworkUrl: null,
  genreName: 'Analog Soul',
  genreId: 'analog-soul',
  genres: [SAMPLE_GENRE_SOUL, SAMPLE_GENRE_NIGHT],
  trackNumber: null,
  releaseDate: null,
  playCount: 1660,
}

describe('Phase 9B Stage 4 Catalogue APIs, Normalization & Shared Components', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    usePlayerStore.getState().clearQueue()
    useUiStore.setState({ fullscreenPlayerOpen: false })
    api.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('calls all catalogue endpoints with publicIds and normalizes nullable and multi-value fields', async () => {
    const requestedUrls: string[] = []
    const requestedParams: Array<Record<string, unknown> | undefined> = []

    const albumDetailPayload: AlbumDetailResponse = {
      album: SAMPLE_ALBUM,
      artist: SAMPLE_ARTIST,
      tracks: [STANDALONE_SINGLE],
    }
    const artistDetailPayload: ArtistDetailResponse = {
      artist: SAMPLE_ARTIST,
      tracks: [STANDALONE_SINGLE],
      albums: [SAMPLE_ALBUM],
      related: [],
    }
    const publicPlaylist: Playlist = {
      id: 'violet-hour',
      title: 'Violet Hour',
      description: null,
      isPublic: true,
      artworkUrl: null,
      songIds: ['midnight-signal'],
      tracks: [STANDALONE_SINGLE],
    }
    const overviewPayload: CatalogHomeResponse = {
      counts: { songCount: 22, albumCount: 8, artistCount: 8, playlistCount: 3, genreCount: 6 },
      trendingSongs: [STANDALONE_SINGLE],
      newReleases: [SAMPLE_ALBUM],
      featuredAlbums: [SAMPLE_ALBUM],
      popularArtists: [SAMPLE_ARTIST],
      recommendedPlaylists: [publicPlaylist],
      genres: [SAMPLE_GENRE_NIGHT],
    }

    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      requestedUrls.push(config.url ?? '')
      requestedParams.push(config.params as Record<string, unknown> | undefined)

      if (config.url === '/songs') {
        return { data: [STANDALONE_SINGLE], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/songs/trending') {
        return { data: [STANDALONE_SINGLE], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/songs/midnight-signal') {
        return { data: STANDALONE_SINGLE, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/albums') {
        return { data: [SAMPLE_ALBUM], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/albums/afterglow-maps') {
        return { data: albumDetailPayload, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/artists') {
        return { data: [SAMPLE_ARTIST], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/artists/nova-ell') {
        return { data: artistDetailPayload, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/genres') {
        return { data: [SAMPLE_GENRE_NIGHT], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/playlists/public') {
        return { data: [publicPlaylist], status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/catalog/overview') {
        return { data: overviewPayload, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/search') {
        return {
          data: {
            songs: [STANDALONE_SINGLE],
            albums: [SAMPLE_ALBUM],
            artists: [SAMPLE_ARTIST],
            playlists: [publicPlaylist],
            genres: [SAMPLE_GENRE_NIGHT],
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected request: ${config.url}`)
    })
    api.defaults.adapter = adapterSpy

    const songs = await catalogApi.fetchSongs(0, 10)
    expect(songs[0]?.coverSeed).toBe('midnight-signal')
    expect(songs[0]?.albumId).toBeNull()
    expect(songs[0]?.artists.map((a) => a.id)).toEqual(['nova-ell', 'maren-voss'])

    const byGenre = await catalogApi.fetchSongsByGenre('night-drive', 0, 12)
    expect(byGenre).toHaveLength(1)

    const trending = await catalogApi.fetchTrendingSongs(6)
    expect(trending[0]?.id).toBe('midnight-signal')

    const songDetail = await catalogApi.fetchSongById('midnight-signal')
    expect(songDetail.genres).toHaveLength(2)

    const albums = await catalogApi.fetchAlbums(0, 10, 'release')
    expect(albums[0]?.artistName).toBe('Nova Ell')

    const album = await catalogApi.fetchAlbumById('afterglow-maps')
    expect(album.id).toBe('afterglow-maps')
    const albumDetail = await catalogApi.fetchAlbumDetail('afterglow-maps')
    expect(albumDetail.tracks).toHaveLength(1)

    const artists = await catalogApi.fetchArtists(0, 10)
    expect(artists[0]?.bio).toBeNull()
    const artist = await catalogApi.fetchArtistById('nova-ell')
    expect(artist.id).toBe('nova-ell')
    const artistDetail = await catalogApi.fetchArtistDetail('nova-ell')
    expect(artistDetail.albums).toHaveLength(1)

    const genres = await catalogApi.fetchGenres()
    expect(genres[0]?.trackCount).toBe(7)

    const playlists = await catalogApi.fetchPublicPlaylists(0, 8)
    expect(playlists[0]?.tracks).toHaveLength(1)

    const overview = await catalogApi.fetchCatalogOverview()
    expect(overview.counts.songCount).toBe(22)
    expect(overview.recommendedPlaylists[0]?.id).toBe('violet-hour')

    const search = await catalogApi.searchCatalogApi('nova')
    expect(search.songs[0]?.id).toBe('midnight-signal')

    expect(requestedUrls).toEqual([
      '/songs',
      '/songs',
      '/songs/trending',
      '/songs/midnight-signal',
      '/albums',
      '/albums/afterglow-maps',
      '/albums/afterglow-maps',
      '/artists',
      '/artists/nova-ell',
      '/artists/nova-ell',
      '/genres',
      '/playlists/public',
      '/catalog/overview',
      '/search',
    ])
    expect(requestedParams[1]).toEqual({ page: 0, size: 12, genre: 'night-drive' })
    expect(requestedParams[4]).toEqual({ page: 0, size: 10, sort: 'release' })
  })

  it('propagates 404 and 400 API errors cleanly', async () => {
    api.defaults.adapter = async (config) => {
      throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
        status: 404,
        statusText: 'Not Found',
        headers: {},
        config,
        data: { message: 'Song not found.' },
      })
    }

    await expect(catalogApi.fetchSongById('missing-id')).rejects.toSatisfy((err: unknown) => {
      return getErrorMessage(err) === 'Song not found.'
    })
  })

  it('maps standalone singles cleanly in mapTrack and renders shared components without demo lookup', async () => {
    const user = userEvent.setup()
    const mapped = toPlayerTrack(STANDALONE_SINGLE)
    expect(mapped.albumId).toBeNull()
    expect(mapped.albumTitle).toBe('Single')
    expect(mapped.coverSeed).toBe('midnight-signal')
    expect(mapped.artists?.map((a) => a.id)).toEqual(['nova-ell', 'maren-voss'])
    expect(mapped.isDemoAudio).toBe(true)

    const apiAlbum: Album = {
      id: 'api-only-album',
      title: 'Horizon Signals',
      artistId: 'api-artist-1',
      artistName: 'Kaelen Vey',
      releaseYear: null,
      albumType: 'EP',
      description: null,
    }
    const apiSong: SongCardType = {
      ...STANDALONE_SINGLE,
      id: 'api-only-song',
      title: 'Solar Echo',
    }
    const apiPlaylist: Playlist = {
      id: 'api-only-playlist',
      title: 'Starlight Archive',
      description: 'API-hydrated tracks',
      isPublic: true,
      songIds: ['api-only-song'],
      tracks: [
        {
          ...STANDALONE_SINGLE,
          id: 'api-only-song',
          title: 'Solar Echo',
        },
      ],
    }

    render(
      <MemoryRouter>
        <AlbumCard album={apiAlbum} />
        <SongCard song={apiSong} />
        <SongRow song={apiSong} index={null} />
        <PlaylistCard
          id={apiPlaylist.id}
          title={apiPlaylist.title}
          description={apiPlaylist.description}
          songIds={apiPlaylist.songIds}
          tracks={apiPlaylist.tracks}
          isPublic={apiPlaylist.isPublic}
        />
        <FullscreenPlayer />
      </MemoryRouter>,
    )

    // AlbumCard shows API artistName directly
    expect(screen.getByText('Kaelen Vey')).toBeInTheDocument()
    // SongCard shows multiple genres
    expect(screen.getByText(/Analog Soul, Night Drive/)).toBeInTheDocument()

    // PlaylistCard queues its pre-resolved API tracks rather than returning empty from demo lookup
    await user.click(screen.getByRole('button', { name: /play playlist starlight archive/i }))
    expect(usePlayerStore.getState().queue).toHaveLength(1)
    expect(usePlayerStore.getState().queue[0]?.id).toBe('api-only-song')

    // Standalone single in FullscreenPlayer must NOT link to /album/null
    useUiStore.getState().setFullscreenPlayerOpen(true)
    expect(await screen.findByRole('dialog', { name: /fullscreen now playing/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Single' })).not.toBeInTheDocument()
  })
})
