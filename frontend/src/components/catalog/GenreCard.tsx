import { Disc3 } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Genre } from '@/types/catalog'

interface GenreCardProps {
  genre: Genre
  selected?: boolean
  onSelect?: (genreId: string) => void
}

export function GenreCard({ genre, selected = false, onSelect }: GenreCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(genre.id)}
      aria-pressed={selected}
      className={cn(
        'lift flex w-full flex-col justify-between rounded-2xl border p-4 text-left transition',
        selected
          ? 'border-accent bg-accent/15'
          : 'border-line bg-surface hover:border-accent/45',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-base font-semibold text-ink">{genre.name}</span>
        <Disc3
          className={cn('h-4 w-4 shrink-0', selected ? 'text-accent-soft' : 'text-muted')}
          aria-hidden="true"
        />
      </div>
      <p className="mt-1.5 line-clamp-2 text-xs text-muted">{genre.description}</p>
    </button>
  )
}
