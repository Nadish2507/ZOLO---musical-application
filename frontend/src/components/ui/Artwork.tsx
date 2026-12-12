import { memo, useId, useState } from 'react'
import { cn } from '@/lib/cn'

interface ArtworkProps {
  seed: string
  artworkUrl?: string | null
  alt?: string
  className?: string
  rounded?: string
}

function hashSeed(seed: string): number {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  return hash
}

export const Artwork = memo(function Artwork({
  seed,
  artworkUrl,
  alt = '',
  className,
  rounded = 'rounded-xl',
}: ArtworkProps) {
  const reactId = useId().replace(/:/g, '')
  const [imageError, setImageError] = useState(false)

  if (artworkUrl && !imageError) {
    return (
      <img
        src={artworkUrl}
        alt={alt}
        loading="lazy"
        onError={() => setImageError(true)}
        className={cn('shrink-0 bg-surface object-cover', rounded, className)}
      />
    )
  }

  const hash = hashSeed(seed || 'zolo')
  const hue = 258 + (hash % 36)
  const gradientId = `cover-${reactId}`
  const kind = hash % 4

  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={cn('shrink-0 bg-surface', rounded, className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={`hsl(${hue} 42% 16%)`} />
          <stop offset="55%" stopColor={`hsl(${hue + 12} 62% 32%)`} />
          <stop offset="100%" stopColor={`hsl(${hue + 24} 78% 58%)`} />
        </linearGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#${gradientId})`} />
      {kind === 0 ? (
        <>
          <circle cx="58" cy="22" r="20" fill="#F5F5F7" fillOpacity="0.1" />
          <circle cx="22" cy="60" r="14" fill="#F5F5F7" fillOpacity="0.16" />
        </>
      ) : null}
      {kind === 1 ? (
        <>
          <rect x="16" y="24" width="6" height="34" rx="3" fill="#F5F5F7" fillOpacity="0.85" />
          <rect x="28" y="14" width="6" height="52" rx="3" fill="#F5F5F7" fillOpacity="0.55" />
          <rect x="40" y="20" width="6" height="42" rx="3" fill="#F5F5F7" fillOpacity="0.75" />
          <rect x="52" y="28" width="6" height="26" rx="3" fill="#F5F5F7" fillOpacity="0.4" />
        </>
      ) : null}
      {kind === 2 ? (
        <>
          <path d="M-4 58 58 -4" stroke="#F5F5F7" strokeOpacity="0.35" strokeWidth="10" />
          <path d="M10 86 86 10" stroke="#07070A" strokeOpacity="0.25" strokeWidth="14" />
        </>
      ) : null}
      {kind === 3 ? (
        <>
          <circle cx="40" cy="40" r="22" fill="none" stroke="#F5F5F7" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="40" cy="40" r="10" fill="#F5F5F7" fillOpacity="0.85" />
          <circle cx="40" cy="40" r="3" fill="#07070A" />
        </>
      ) : null}
    </svg>
  )
})
