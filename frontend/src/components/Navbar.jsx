// frontend/src/components/Navbar.jsx

const PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'documents', label: 'Documents' },
]

const DOT_COLORS = {
  ok: 'bg-emerald-500',
  down: 'bg-red-500',
  unknown: 'bg-slate-300',
}

const DOT_WORDS = {
  ok: 'online',
  down: 'offline',
  unknown: 'checking',
}

// One small coloured light with a label.
function StatusDot({ label, state }) {
  return (
    <span
      className="flex items-center gap-1.5 text-xs text-slate-600"
      title={`${label}: ${DOT_WORDS[state]}`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${DOT_COLORS[state]}`} aria-hidden="true" />
      {label}
      <span className="sr-only">{DOT_WORDS[state]}</span>
    </span>
  )
}

export default function Navbar({ page, onNavigate, status }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <span className="text-lg font-semibold text-indigo-700">DocuMind</span>

          <nav className="flex gap-1" aria-label="Main">
            {PAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={page === id ? 'page' : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  page === id
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <StatusDot label="Backend" state={status.backend} />
          <StatusDot label="Database" state={status.database} />
          <StatusDot label="Document service" state={status.semantic} />
        </div>
      </div>
    </header>
  )
}