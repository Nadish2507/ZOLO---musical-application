import {
  Clock3,
  Heart,
  Home,
  Library,
  Search,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Search', to: '/search', icon: Search },
  { label: 'Library', to: '/library', icon: Library },
  { label: 'Liked Songs', to: '/liked', icon: Heart },
  { label: 'History', to: '/history', icon: Clock3 },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export const MOBILE_BAR_ITEMS: NavItem[] = PRIMARY_NAV_ITEMS.filter(
  (item) => item.to !== '/settings',
)

export const ADMIN_NAV_ITEM: NavItem = {
  label: 'Admin Dashboard',
  to: '/admin',
  icon: ShieldCheck,
}
