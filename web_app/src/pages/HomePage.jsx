import { Link } from 'react-router'
import { supabase } from '../supabaseClient.js'
import { TopBar } from '../components/ui.jsx'

export default function HomePage() {
  return (
    <>
      <TopBar title="" back={false}>
        {/* local: only logs out this device, not the same account on other devices */}
        <button type="button" className="text-button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
          Log out
        </button>
      </TopBar>
      <main className="page home">
        <img src="./logo.gif" alt="Royal Specialty Sales" className="home-logo" />
        <Link to="/search" className="button blue">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21" />
          </svg>
          Search
        </Link>
        <Link to="/add" className="button purple">Add New Imprints</Link>
        <Link to="/add/plate" className="button purple">Add New Plate</Link>
        <Link to="/edit" className="button purple">Edit Customer/Text Imprint</Link>
      </main>
    </>
  )
}
