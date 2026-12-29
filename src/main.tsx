import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/nunito'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './styles/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppRouter } from './app/router'
import { initPrefs } from './lib/prefs'
import { finishBoot } from './lib/boot'
import { initPwa } from './lib/pwa'
import { reloadForNewBuild } from './lib/stale-build'

// A release replaced the files this open page still points at: reload once to pick up the new ones.
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  void reloadForNewBuild()
})

initPrefs()
initPwa()

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

createRoot(root).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>,
)
requestAnimationFrame(() => finishBoot())
