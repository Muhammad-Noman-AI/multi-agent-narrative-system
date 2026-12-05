import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { readSession } from './lib/api'

// Each page is its own chunk: the landing page does not download the player or Kirdaar Studio.
const Landing = lazy(() => import('./landing/Landing.jsx'))
const App = lazy(() => import('./App.jsx'))
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))
const AuthPage = lazy(() => import('./auth/AuthPage.jsx'))
const LiveJoin = lazy(() => import('./live/LiveJoin.jsx'))

const path = window.location.pathname.replace(/\/+$/, '')
// /live/<code>: the audience's phone page (no account needed)
const liveCode = path.match(/^\/live(?:\/([A-Za-z0-9]+))?$/)
const pages = {
  '/admin': () => <AdminApp mode="admin" />,   // super-admin
  '/studio': () => <AdminApp mode="studio" />, // every user's own portal
  '/login': () => <AuthPage initialMode="login" />,
  '/signup': () => <AuthPage initialMode="signup" />,
  '/play': () => <App />,
}
// Stories are for signed-in users: no anonymous trial.
if (path === '/play' && !readSession()) window.location.replace('/signup?next=/play')
const Page = liveCode ? () => <LiveJoin code={liveCode[1] || ''} /> : pages[path] ?? (() => <Landing />)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<div className="min-h-screen bg-gray-950" />}>
      <Page />
    </Suspense>
  </StrictMode>,
)
