import { useEffect, useState } from 'react'
import { createHashRouter, Navigate, useParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { supabase } from './supabaseClient.js'
import { Spinner } from './components/ui.jsx'
import AddLogoPage from './pages/AddLogoPage.jsx'
import CustomerPage from './pages/CustomerPage.jsx'
import HomePage from './pages/HomePage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import SearchPage from './pages/SearchPage.jsx'
import TextLogoPage from './pages/TextLogoPage.jsx'
import PlatePage from './pages/addPlatesPage.jsx'
import AddPlatePage from './pages/addPlatesPage.jsx'

// key: another customer starts with a fresh page
function CustomerRoute({ editMode }) {
  const { id } = useParams()
  return <CustomerPage key={id} customerId={Number(id)} editMode={editMode} />
}

function TextLogoRoute() {
  const { id } = useParams()
  return <TextLogoPage key={id} logoId={Number(id)} />
}

function PlateRoute() {
  return <PlatePage />
}

// Addresses look like .../#/search, so the site works on any web host without extra settings
const router = createHashRouter([
  { path: '/', element: <HomePage /> },
  { path: '/search', element: <SearchPage key="view" /> },
  { path: '/customer/:id', element: <CustomerRoute key="view" /> },
  { path: '/edit', element: <SearchPage key="edit" editMode /> },
  { path: '/edit/customer/:id', element: <CustomerRoute key="edit" editMode /> },
  { path: '/edit/text/:id', element: <TextLogoRoute /> },
  { path: '/add', element: <AddLogoPage /> },
  { path: '*', element: <Navigate to="/" replace /> },
  { path: '/add/plate', element: <AddPlatePage /> },
])

// Shows the login page or the app, following Supabase's login state
export default function App() {
  const [session, setSession] = useState(undefined) // undefined = not known yet

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) {
    return <p className="page">Supabase settings are missing. Copy .env.example to .env.local and fill it in.</p>
  }
  if (session === undefined) return <div className="center full-height"><Spinner /></div>
  return session ? <RouterProvider router={router} /> : <LoginPage />
}
