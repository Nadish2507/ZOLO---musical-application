import type { SVGProps } from 'react'
import { cn } from '@/lib/cn'

interface LogoProps extends SVGProps<SVGSVGElement> {
  className?: string
}

export function LogoMark({ className, ...props }: LogoProps) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('h-8 w-8', className)} {...props}>
      <rect width="32" height="32" rx="10" fill="#8B5CF6" />
      <path
        d="M8.5 10h15M21.5 10 10.5 22M8.5 22h15"
        stroke="#F5F5F7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({
  wordmark = true,
  className,
}: {
  wordmark?: boolean
  className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      {wordmark ? (
        <span className="font-display text-lg font-semibold tracking-[0.2em] text-ink">ZOLO</span>
      ) : null}
    </span>
  )
}
