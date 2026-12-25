import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient.js'
import Header from './component/header.jsx'
import LoginBox from './component/login.jsx'
import UploaderSection from './component/uploader.jsx'

function App() {
  const [session, setSession] = useState(undefined)   

  useEffect(() => {
    const { data: {subscription} } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return <p className="p-4"> Loading... </p>

  return(
    <>
      <Header />
      {session ? <UploaderSection /> : <LoginBox />}
    </>
  )
} 

export default App
