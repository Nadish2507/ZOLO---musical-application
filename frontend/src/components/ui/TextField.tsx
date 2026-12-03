import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  trailing?: ReactNode
}

export function TextField({ label, error, hint, trailing, id, className, ...props }: TextFieldProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, '-')
  const messageId = `${fieldId}-message`
  return (
    <div className="grid gap-2">
      <label htmlFor={fieldId} className="text-sm text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            'h-12 w-full rounded-xl border border-line bg-canvas px-4 text-sm text-ink outline-none placeholder:text-muted focus:border-accent',
            trailing ? 'pr-12' : '',
            className,
          )}
          {...props}
        />
        {trailing ? <div className="absolute inset-y-0 right-1.5 grid place-items-center">{trailing}</div> : null}
      </div>
      {error ? (
        <p id={messageId} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
