import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from '@/App'
import { ErrorBoundary } from '@/components/system/ErrorBoundary'
import { installGlobalErrorReporting } from '@/lib/report-error'
import '@/styles/index.css'

registerSW({ immediate: true })
installGlobalErrorReporting()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

// Lift the house intro once the first screen has painted.
requestAnimationFrame(() =>
  requestAnimationFrame(() => (window as { __klIntroReady?: () => void }).__klIntroReady?.()),
)
