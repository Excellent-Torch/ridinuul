import { useEffect, useState } from 'react'
import { Sun, Moon } from 'lucide-react'
import { Button } from '@/components/ui/button'

const THEME_KEY = 'ridinuul-theme'

const getInitialDark = () => {
  if (typeof window === 'undefined') return false
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored) return stored === 'dark'
  } catch {
    // ignore storage errors
  }
  return window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
}

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(getInitialDark)

  // apply to document root and keep the PWA status bar colour in sync
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    root.style.colorScheme = isDark ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', isDark ? '#000000' : '#ffffff')
  }, [isDark])

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  // respond to system changes only when the user has not chosen a theme
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem(THEME_KEY)) setIsDark(e.matches)
      } catch {
        setIsDark(e.matches)
      }
    }
    if (mq.addEventListener) mq.addEventListener('change', handler)
    else mq.addListener(handler)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handler)
      else mq.removeListener(handler)
    }
  }, [])

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light' : 'Switch to dark'}
      title={isDark ? 'Switch to light' : 'Switch to dark'}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  )
}
