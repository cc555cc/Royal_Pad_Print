import { supabase } from '../supabaseClient.js'
import { escapeLike, run } from './helpers.js'

// Customers whose name contains the typed text, ignoring upper/lower case
// Up to 50 customers whose name matches the pattern, ignoring upper/lower case
function findCustomersByName(pattern) {
  return run(
    supabase.from('customers').select('id, name').ilike('name', pattern).order('name').limit(50),
  )
}

// Customers whose name starts with the typed text.
// If there are none, customers whose name contains it anywhere.
export async function searchCustomers(text) {
  const typed = escapeLike(text)
  const startsWith = await findCustomersByName(`${typed}%`)
  if (startsWith.length > 0) return startsWith
  return findCustomersByName(`%${typed}%`)
}

export async function getCustomer(id) {
  const customer = await run(supabase.from('customers').select('id, name').eq('id', id).maybeSingle())
  if (!customer) throw new Error('This customer no longer exists.')
  return customer
}

// Returns { id, existed }. Case is ignored, like the database's rule.
export async function findOrCreateCustomer(name) {
  const existing = await run(supabase.from('customers').select('id').ilike('name', escapeLike(name)).maybeSingle())
  if (existing) return { id: existing.id, existed: true }
  const created = await run(supabase.from('customers').insert({ name }).select('id').single())
  return { id: created.id, existed: false }
}

// Renames a customer. Fails if another customer already has that name.
export async function renameCustomer(id, name) {
  const sameName = await run(supabase.from('customers').select('id').ilike('name', escapeLike(name)).neq('id', id))
  if (sameName.length > 0) throw new Error(`Another customer is already named "${name}".`)

  const changed = await run(supabase.from('customers').update({ name }).eq('id', id).select('id'))
  // Supabase reports no error when nothing matched or a security rule blocked the change
  if (changed.length === 0) throw new Error("The customer name couldn't be saved. Reopen the page and try again.")
}
