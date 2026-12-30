import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// null when the settings are missing: App.jsx then shows what to do instead of a blank page
export const supabase = url && key ? createClient(url, key) : null
