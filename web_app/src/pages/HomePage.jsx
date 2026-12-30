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
        <Link to="/search" className="button blue">Search</Link>
        <Link to="/add" className="button green">Add new imprints</Link>
        <Link to="/edit" className="button green">Update imprints</Link>
      </main>
    </>
  )
}
