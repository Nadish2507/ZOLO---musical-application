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
  it('renders the Home page at /', async () => {
    renderRoute('/')
    expect(await screen.findByRole('heading', { name: /your sound\. your world\./i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /music player/i })).toBeInTheDocument()
  })

  it('renders search results at /search?q=Nova', async () => {
    renderRoute('/search?q=Nova')
    expect(await screen.findByRole('heading', { name: /results for "nova"/i })).toBeInTheDocument()
    expect(screen.getByText('Afterglow Maps')).toBeInTheDocument()
  })

  it('renders album, artist, and curated playlist routes', async () => {
    renderRoute('/album/afterglow-maps')
    expect(await screen.findByRole('heading', { name: 'Afterglow Maps' })).toBeInTheDocument()
  })

  it('renders artist details at /artist/nova-ell', async () => {
    renderRoute('/artist/nova-ell')
    expect(await screen.findByRole('heading', { name: 'Nova Ell' })).toBeInTheDocument()
  })

  it('renders playlist details at /playlist/violet-hour', async () => {
    renderRoute('/playlist/violet-hour')
    expect(await screen.findByRole('heading', { name: 'Violet Hour' })).toBeInTheDocument()
  })

  it('renders library, auth, settings, and admin routes', async () => {
    const cases: Array<[string, RegExp]> = [
      ['/library', /your library/i],
      ['/liked', /liked songs/i],
      ['/history', /listening history/i],
      ['/settings', /settings/i],
      ['/login', /sign in to zolo/i],
      ['/register', /join zolo/i],
      ['/admin', /zolo admin dashboard/i],
    ]

    for (const [path, heading] of cases) {
      const view = renderRoute(path)
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      view.unmount()
    }
  })

  it('renders NotFoundPage for unknown routes', async () => {
    renderRoute('/does-not-exist')
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to home/i })).toBeInTheDocument()
  })
})
