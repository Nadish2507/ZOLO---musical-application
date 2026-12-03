import { useState, type FormEvent } from 'react'
import { AlertCircle, LogOut } from 'lucide-react'
import { Link } from 'react-router-dom'
import { logout, updateProfile } from '@/api/auth'
import { getErrorMessage } from '@/api/errors'
import { Button, buttonClassName } from '@/components/ui/Button'
import { PageHeader, Section } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import type { AudioQuality } from '@/types/library'

export function SettingsPage() {
  const user = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)
  const clearSession = useAuthStore((state) => state.clearSession)

  const settings = useLibraryStore((state) => state.settings)
  const updateSettings = useLibraryStore((state) => state.updateSettings)
  const resetLibrary = useLibraryStore((state) => state.resetLibrary)

  const sleepTimerMinutes = useUiStore((state) => state.sleepTimerMinutes)
  const setSleepTimer = useUiStore((state) => state.setSleepTimer)

  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault()
    setProfileError(null)
    setProfileMessage(null)

    if (displayName.trim().length < 2) {
      setProfileError('Display name must be at least 2 characters.')
      return
    }

    setSavingProfile(true)
    try {
      const updated = await updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
      })
      setUser(updated)
      setProfileMessage('Profile updated.')
    } catch (error) {
      setProfileError(getErrorMessage(error))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch {
      // Clear local in-memory session even if backend is offline
    } finally {
      clearSession()
    }
  }

  return (
    <div className="page-enter max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Manage your ZOLO profile, account session, playback preferences, sleep timer, and local data."
      />

      <Section title="Profile Settings">
        {user ? (
          <form
            onSubmit={handleSaveProfile}
            className="grid gap-4 rounded-2xl border border-line bg-surface p-5"
          >
            <TextField
              label="Display Name"
              name="displayName"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            <div className="grid gap-2">
              <label htmlFor="profile-bio" className="text-sm text-ink">
                Bio
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Tell listeners what you're listening to..."
                className="w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
              />
            </div>

            {profileError ? (
              <p role="alert" className="text-xs text-danger">
                {profileError}
              </p>
            ) : null}
            {profileMessage ? <p className="text-xs text-accent-soft">{profileMessage}</p> : null}

            <div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-ink">Guest Mode Active</p>
                <p className="text-xs text-muted">
                  Sign in once the Spring Boot backend is running to edit your account profile.
                </p>
              </div>
            </div>
            <Link to="/login" className={buttonClassName('ghost')}>
              Sign In
            </Link>
          </div>
        )}
      </Section>

      <Section title="Account & Session">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-ink">
              {user ? `Signed in as ${user.email}` : 'No authenticated session'}
            </p>
            <p className="text-xs text-muted">
              Access JWT tokens are stored strictly in memory; refresh tokens use HttpOnly cookies.
            </p>
          </div>
          {user ? (
            <Button variant="ghost" onClick={handleLogout} className="gap-2">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log Out
            </Button>
          ) : (
            <div className="flex gap-2">
              <Link to="/login" className={buttonClassName('ghost')}>
                Log In
              </Link>
              <Link to="/register" className={buttonClassName('primary')}>
                Register
              </Link>
            </div>
          )}
        </div>
      </Section>

      <Section title="Audio & Playback">
        <div className="grid gap-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-ink">Streaming Quality</p>
              <p className="text-xs text-muted">
                Target bitrate requested when Spring Boot signed media URLs are active.
              </p>
            </div>
            <select
              aria-label="Streaming quality"
              value={settings.streamingQuality}
              onChange={(event) =>
                updateSettings({ streamingQuality: event.target.value as AudioQuality })
              }
              className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="96">Normal (96 kbps)</option>
              <option value="160">High (160 kbps)</option>
              <option value="320">Very High (320 kbps)</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-4 border-t border-line pt-4">
            <div>
              <p className="text-sm font-medium text-ink">Autoplay Next Track</p>
              <p className="text-xs text-muted">
                Automatically advance through the playback queue when a track finishes.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoplayNext}
              onChange={(event) => updateSettings({ autoplayNext: event.target.checked })}
              className="h-5 w-5 accent-[#8B5CF6]"
            />
          </label>

          <div className="flex flex-col justify-between gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-ink">Sleep Timer</p>
              <p className="text-xs text-muted">
                {sleepTimerMinutes
                  ? `Active: pauses playback after ${sleepTimerMinutes} minute(s).`
                  : 'Automatically pause playback after a chosen duration.'}
              </p>
            </div>
            <select
              aria-label="Sleep timer duration"
              value={sleepTimerMinutes ?? ''}
              onChange={(event) => {
                const value = event.target.value ? Number(event.target.value) : null
                setSleepTimer(value)
                updateSettings({ defaultSleepMinutes: value })
              }}
              className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            >
              <option value="">Off</option>
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">60 minutes</option>
            </select>
          </div>
        </div>
      </Section>

      <Section title="Local Data">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-ink">Reset Local Library &amp; Preferences</p>
            <p className="text-xs text-muted">
              Clears locally stored liked songs, custom playlists, history, search history, and preferences.
            </p>
          </div>
          <Button variant="ghost" onClick={resetLibrary}>
            Reset Local Data
          </Button>
        </div>
      </Section>
    </div>
  )
}
