import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ensureSession } from './lib/api'

// Each entry is its own chunk: the public site does not download Kirdaar Studio.
const Site = lazy(() => import('./Site.jsx'))
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))
const LiveJoin = lazy(() => import('./live/LiveJoin.jsx'))

const path = window.location.pathname.replace(/\/+$/, '')
// /live/<code>: the audience's phone page (no account needed)
const liveCode = path.match(/^\/live(?:\/([A-Za-z0-9]+))?$/)
const pages = {
  '/admin': () => <AdminApp mode="admin" />,   // super-admin
  '/studio': () => <AdminApp mode="studio" />, // every user's own portal
}
// There is no login for now (old /login and /signup links go to the Studio). The player and the Studio each
// run on a guest session that is created on the first visit.
if (path === '/login' || path === '/signup') window.location.replace('/studio')
const Page = liveCode ? () => <LiveJoin code={liveCode[1] || ''} /> : pages[path] ?? (() => <Site />)

async function start() {
  // Every page but the audience page runs on a guest session. Do not hold the page for long if the API is slow.
  if (!liveCode) await Promise.race([ensureSession(), new Promise((r) => setTimeout(r, 2500))])
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Suspense fallback={<div className="min-h-screen bg-[#0d0c13]" />}>
        <Page />
      </Suspense>
    </StrictMode>,
  )
}
start()
