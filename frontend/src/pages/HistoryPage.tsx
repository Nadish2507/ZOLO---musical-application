import { useState } from 'react'
import { Clock3, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SongRow } from '@/components/catalog/SongRow'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { getSongCardById } from '@/data/catalogSource'
import { toPlayerTrack } from '@/player/mapTrack'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function HistoryPage() {
  const history = useLibraryStore((state) => state.history)
  const clearHistory = useLibraryStore((state) => state.clearHistory)
  const playQueue = usePlayerStore((state) => state.playQueue)
  const [filter, setFilter] = useState('')

  const items = history
    .map((entry) => ({
      entry,
      song: getSongCardById(entry.songId),
    }))
    .filter((item): item is { entry: (typeof history)[number]; song: NonNullable<ReturnType<typeof getSongCardById>> } =>
      Boolean(item.song),
    )

  const filteredItems = filter.trim()
    ? items.filter(({ song }) => {
        const q = filter.trim().toLowerCase()
        return song.title.toLowerCase().includes(q) || song.artistName.toLowerCase().includes(q)
      })
    : items

  const contextSongs = filteredItems.map((item) => item.song)

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Activity"
        title="Listening History"
        description={`${items.length} unique playback session(s) recorded.`}
        action={
          items.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  playQueue(
                    contextSongs.map((song) => toPlayerTrack(song)),
                    0,
                    false,
                  )
                }
                className="gap-2"
              >
                <Play className="h-4 w-4 pl-0.5" aria-hidden="true" />
                Play Recent
              </Button>
              <Button variant="ghost" onClick={clearHistory}>
                Clear History
              </Button>
            </div>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Clock3 className="mx-auto h-8 w-8 text-accent-soft" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-ink">No playback sessions recorded yet</p>
          <p className="mt-1 text-sm text-muted">
            Play any track on ZOLO to log a unique playback session here.
          </p>
          <Link to="/" className="mt-5 inline-block">
            <Button variant="ghost">Browse Tracks</Button>
          </Link>
        </div>
      ) : (
        <>
          <input
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter listening history..."
            aria-label="Filter listening history"
            className="h-10 w-full max-w-sm rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
          />

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {filteredItems.map(({ entry, song }, idx) => (
              <SongRow
                key={entry.sessionId}
                song={song}
                index={idx + 1}
                contextQueue={contextSongs}
                trailing={
                  <span
                    className="hidden text-[11px] text-muted md:inline"
                    title={`Session ${entry.sessionId}`}
                  >
                    {new Date(entry.playedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                }
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
