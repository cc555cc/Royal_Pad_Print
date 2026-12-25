import { useState } from 'react'
import { supabase } from '../supabaseClient.js'

export default function LoginBox(){
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [message, setMessage] = useState('')

    async function handleSubmit(e){
        e.preventDefault()
        setMessage('Logging in...')
        const { error } = await supabase.auth.signInWithPassword({ email,password })
        if (error) setMessage(`Login failed: ${error.message}`)
    }

    return(
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 w-full max-w-sm mx-auto mt-10 border rounded p-6">
            <h2 className="font-bold text-lg">Log in</h2>
            <input type="email" placeholder="Email" value={email}
                onChange={(e) => setEmail(e.target.value)} required className="border rounded p-2" />
            <input type="password" placeholder="Password" value={password}
                onChange={(e) => setPassword(e.target.value)} required className="border rounded p-2" />
            <button type="submit" className="bg-blue-600 hover:bg-blue-800 text-white font-bold py-2 rounded">
                Log in
            </button>
            {message && <p className="text-sm text-gray-600">{message}</p>}
        </form>    
    )
}