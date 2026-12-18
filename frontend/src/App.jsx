// frontend/src/App.jsx

import { useEffect, useState } from 'react'

import LoadingSpinner from './components/LoadingSpinner.jsx'
import Navbar from './components/Navbar.jsx'
import Documents from './pages/Documents.jsx'
import Home from './pages/Home.jsx'
import { getStatus } from './services/api.js'

const STATUS_REFRESH_MS = 15_000

// Each light is "ok", "down" or "unknown".
const UNKNOWN = { backend: 'unknown', database: 'unknown', semantic: 'unknown' }
const BACKEND_DOWN = { backend: 'down', database: 'unknown', semantic: 'unknown' }

// Turns the answer of GET /api/status into the three simple lights.
function statusFromApi(data) {
  return {
    backend: 'ok',
    database: data.database === 'connected' ? 'ok' : 'down',
    semantic: data.semantic?.status === 'ok' ? 'ok' : 'down',
  }
}

// The warning for the most important problem, or null if all is well.
function warningFor(status) {
  if (status.backend === 'down') {
    return 'Cannot reach the DocuMind backend. Start it with npm run dev in the backend folder.'
  }

  if (status.database === 'down') {
    return 'The backend cannot reach its database (MongoDB). Check the connection settings in backend/.env.'
  }

  if (status.semantic === 'down') {
    return 'The document service (Python) is not running. Uploading, searching and deleting will not work until it is started.'
  }

  return null
}

export default function App() {
  // Which page is shown. We keep it simple: no router library.
  const [page, setPage] = useState('home')
  const [status, setStatus] = useState(UNKNOWN)

  useEffect(() => {
    let cancelled = false

    async function refresh() {
      try {
        const data = await getStatus()

        if (!cancelled) {
          setStatus(statusFromApi(data))
        }
      } catch {
        if (!cancelled) {
          setStatus(BACKEND_DOWN)
        }
      }
    }

    refresh()
    const timer = setInterval(refresh, STATUS_REFRESH_MS)

    // Cleanup: runs when the component goes away.
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const warning = warningFor(status)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Navbar page={page} onNavigate={setPage} status={status} />

      {status.backend === 'unknown' && (
        <div className="mx-auto max-w-5xl px-4 pt-4">
          <LoadingSpinner label="Checking services..." />
        </div>
      )}

      {warning && (
        <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="mx-auto max-w-5xl">{warning}</div>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-8">
        {page === 'home' ? <Home /> : <Documents />}
      </main>
    </div>
  )
}