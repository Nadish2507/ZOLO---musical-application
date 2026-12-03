import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  pressed?: boolean
  emphasis?: boolean
  children: ReactNode
}

export function IconButton({
  label,
  pressed,
  emphasis = false,
  className,
  children,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        'grid place-items-center rounded-full transition disabled:cursor-not-allowed disabled:text-white/30',
        emphasis
          ? 'h-12 w-12 bg-ink text-canvas hover:scale-105 disabled:bg-white/10 disabled:text-white/35 disabled:hover:scale-100'
          : 'h-11 w-11 text-muted hover:bg-white/8 hover:text-ink',
        pressed && !emphasis ? 'text-accent' : '',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
