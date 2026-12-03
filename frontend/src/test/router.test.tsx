import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/router'

function renderRoute(initialEntry: string) {
  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialEntry],
  })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('ZOLO router', () => {
  it('renders the Home page at /', () => {
    renderRoute('/')
    expect(screen.getByRole('heading', { name: /your sound\. your world\./i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /music player/i })).toBeInTheDocument()
  })

  it('renders search results at /search?q=Nova', () => {
    renderRoute('/search?q=Nova')
    expect(screen.getByRole('heading', { name: /results for "nova"/i })).toBeInTheDocument()
    expect(screen.getByText('Afterglow Maps')).toBeInTheDocument()
  })

  it('renders album, artist, and curated playlist routes', () => {
    renderRoute('/album/afterglow-maps')
    expect(screen.getByRole('heading', { name: 'Afterglow Maps' })).toBeInTheDocument()
  })

  it('renders artist details at /artist/nova-ell', () => {
    renderRoute('/artist/nova-ell')
    expect(screen.getByRole('heading', { name: 'Nova Ell' })).toBeInTheDocument()
  })

  it('renders playlist details at /playlist/violet-hour', () => {
    renderRoute('/playlist/violet-hour')
    expect(screen.getByRole('heading', { name: 'Violet Hour' })).toBeInTheDocument()
  })

  it('renders library, auth, settings, and admin routes', () => {
    const cases: Array<[string, RegExp]> = [
      ['/liked', /liked songs/i],
      ['/history', /listening history/i],
      ['/settings', /settings/i],
      ['/login', /sign in to zolo/i],
      ['/register', /join zolo/i],
      ['/admin', /zolo admin dashboard/i],
    ]

    for (const [path, heading] of cases) {
      const view = renderRoute(path)
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('renders NotFoundPage for unknown routes', () => {
    renderRoute('/does-not-exist')
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to home/i })).toBeInTheDocument()
  })
})
