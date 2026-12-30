import { supabase } from './supabaseClient.js'
import { exactText } from './saveCustomer.js'

// Finds the text logos that contain the typed text, ignoring upper/lower case.
// The closest matches come first. Returns [{ id, text, name, plateNumbers }].
export async function searchTextLogos(query) {
  const { data, error } = await supabase
    .from('print_content')
    .select('id, text, name, logos_plate(plates(plate_number))')
    .eq('type', 'text')
    .ilike('text', `%${exactText(query)}%`)
    .order('text')
    .limit(50)
  if (error) throw error

  const typed = query.toLowerCase()
  const rank = (logo) => {
    const text = logo.text.toLowerCase()
    if (text === typed) return 0
    return text.startsWith(typed) ? 1 : 2
  }
  return data
    .map((logo) => ({
      id: logo.id,
      text: logo.text,
      name: logo.name,
      plateNumbers: logo.logos_plate.map((link) => link.plates.plate_number),
    }))
    .sort((a, b) => rank(a) - rank(b))
}
