import { create } from 'zustand'

interface SearchState {
  query: string
  submitTick: number
  setQuery: (query: string) => void
  submitQuery: (query: string) => void
  clearQuery: () => void
}

/**
 * Lightweight store holding immediate global search input state so typing in
 * TopBar or SearchPage updates instantly without router or layout rerenders.
 */
export const useSearchStore = create<SearchState>((set) => ({
  query: '',
  submitTick: 0,
  setQuery: (query) => set((state) => (state.query === query ? state : { query })),
  submitQuery: (query) =>
    set((state) => ({
      query,
      submitTick: state.submitTick + 1,
    })),
  clearQuery: () =>
    set((state) =>
      state.query === '' ? state : { query: '', submitTick: state.submitTick + 1 },
    ),
}))
