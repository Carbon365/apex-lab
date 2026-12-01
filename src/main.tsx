import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/dm-sans'
import App from './App'
import { useGameStore } from './store/useGameStore'
import './index.css'

if (import.meta.env.DEV) {
  Object.assign(window, { __apexStore: useGameStore })
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
)
