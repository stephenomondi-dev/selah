import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Always register service worker from the app origin
    navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none' // Prevent stale cache issues
    }).then(
      (registration) => {
        console.log('Service Worker registered: ', registration)
        // Don't add controllerchange listener to prevent reloads on iOS PWA
      },
      (error) => {
        console.log('Service Worker registration failed: ', error)
      }
    )
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
