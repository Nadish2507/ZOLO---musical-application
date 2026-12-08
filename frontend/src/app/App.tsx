import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { registerUnauthorizedHandler } from '@/api/client'
import { router } from '@/app/router'
import { Logo } from '@/components/brand/Logo'
import { useAuthStore } from '@/stores/authStore'

export function AuthBootstrapLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Restoring session"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas px-4 text-ink"
    >
      <Logo />
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      <p className="text-xs tracking-[0.14em] text-muted uppercase">Restoring ZOLO session...</p>
    </div>
  )
}

export default function App() {
  const hasInitialized = useAuthStore((state) => state.hasInitialized)
  const initializeAuth = useAuthStore((state) => state.initializeAuth)

  useEffect(() => {
    void initializeAuth()
  }, [initializeAuth])

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      const currentPath = router.state.location.pathname
      if (currentPath !== '/login' && currentPath !== '/register') {
        void router.navigate('/login', {
          replace: true,
          state: { from: `${currentPath}${router.state.location.search}` },
        })
      }
    })
    return () => registerUnauthorizedHandler(null)
  }, [])

  if (!hasInitialized) {
    return <AuthBootstrapLoader />
  }

  return <RouterProvider router={router} />
}
