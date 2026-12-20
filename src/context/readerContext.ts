import { createContext, useContext } from 'react'

export interface ReaderContextValue {
  openBook: (bookId: string, page?: number) => void
}

export const ReaderContext = createContext<ReaderContextValue | null>(null)

export function useReader(): ReaderContextValue {
  const ctx = useContext(ReaderContext)
  if (!ctx) {
    return {
      openBook: () => {
        // Fallback seguro caso algum componente seja renderizado fora do provider.
      },
    }
  }
  return ctx
}
