import { supabase } from '../supabaseClient.js'
import { findOrCreateCustomer } from './customers.js'
import { escapeLike, run, sameText, toUserMessage } from './helpers.js'

// The rules, the same as in the Android app:
// - Text imprints are shared between customers. Pictures never are: each one is its own entry.
// - The description belongs to one customer's link, not to the logo.
// - Removing or replacing a logo only removes this customer's link. The logo and its file stay as a backup.

const LOGO_COLUMNS = 'description, sample_image_path, print_content(id, type, name, text, image_path, logos_plate(plates(plate_number)))'

const plateNumbersOf = (logo) => logo.logos_plate.map((link) => link.plates.plate_number)

const toLogo = ({ description, sample_image_path,print_content: logo }) => ({
  id: logo.id,
  type: logo.type, // 'picture' or 'text'
  name: logo.name,
  text: logo.text,
  imagePath: logo.image_path,
  plateNumbers: plateNumbersOf(logo),
  description,
  samplePath: sample_image_path,
})

// ---- Reading ----

export async function getCustomerLogos(customerId) {
  const rows = await run(
    supabase.from('customer_logos').select(LOGO_COLUMNS).eq('customer_id', customerId).order('logo_id'),
  )
  return rows.map(toLogo)
}

export async function getCustomerLogo(customerId, logoId) {
  return toLogo(
    await run(
      supabase.from('customer_logos').select(LOGO_COLUMNS).eq('customer_id', customerId).eq('logo_id', logoId).single(),
    ),
  )
}

// The picture files are private, so each needs a temporary link. Returns { logoId: url }.
export async function getImageUrls(logos) {
  const pictures = logos.filter((logo) => logo.type === 'picture' && logo.imagePath)
  if (pictures.length === 0) return {}
  const links = await run(
    supabase.storage.from('logos').createSignedUrls(pictures.map((logo) => logo.imagePath), 60 * 60),
  )
  return Object.fromEntries(pictures.map((logo, index) => [logo.id, links[index]?.signedUrl ?? null]))
}

// The same for the sample photos. Returns { logoId: url }.
export async function getSampleUrls(logos) {
  const withSample = logos.filter((logo) => logo.samplePath)
  if (withSample.length === 0) return {}
  const links = await run(
    supabase.storage.from('logos').createSignedUrls(withSample.map((logo) => logo.samplePath), 60 * 60),
  )
  return Object.fromEntries(withSample.map((logo, index) => [logo.id, links[index]?.signedUrl ?? null]))
}

// Text logos that contain the typed text. The closest matches come first.
export async function searchTextLogos(query) {
  const rows = await run(
    supabase
      .from('print_content')
      .select('id, text, name, logos_plate(plates(plate_number))')
      .eq('type', 'text')
      .ilike('text', `%${escapeLike(query)}%`)
      .order('text')
      .limit(50),
  )
  const rank = (logo) => {
    if (sameText(logo.text, query)) return 0
    return logo.text.toLowerCase().startsWith(query.toLowerCase()) ? 1 : 2
  }
  return rows
    .map((logo) => ({ id: logo.id, text: logo.text, name: logo.name, plateNumbers: plateNumbersOf(logo) }))
    .sort((a, b) => rank(a) - rank(b))
}

// One text logo, with the names of all the customers who use it
export async function getTextLogo(id) {
  const logo = await run(
    supabase
      .from('print_content')
      .select('id, text, name, logos_plate(plates(plate_number)), customer_logos(customers(name))')
      .eq('type', 'text')
      .eq('id', id)
      .maybeSingle(),
  )
  if (!logo) throw new Error('This text imprint no longer exists.')
  return {
    id: logo.id,
    text: logo.text,
    name: logo.name,
    plateNumbers: plateNumbersOf(logo),
    customers: logo.customer_logos.map((link) => link.customers.name).sort((a, b) => a.localeCompare(b)),
  }
}

// The names of the customers, apart from this one, who use a logo
export async function otherCustomersUsing(logoId, customerId) {
  const rows = await run(
    supabase.from('customer_logos').select('customers(name)').eq('logo_id', logoId).neq('customer_id', customerId),
  )
  return rows.map((row) => row.customers.name).sort((a, b) => a.localeCompare(b))
}

// The other customers who would get new plates too, because the text already exists and isn't on all of them yet
export async function customersAffectedByPlates(customerId, text, plateNumbers) {
  const existing = await run(
    supabase
      .from('print_content')
      .select('id, logos_plate(plates(plate_number))')
      .eq('type', 'text')
      .ilike('text', escapeLike(text))
      .maybeSingle(),
  )
  if (!existing) return []
  const alreadyOn = plateNumbersOf(existing)
  if (plateNumbers.every((number) => alreadyOn.includes(number))) return []
  return otherCustomersUsing(existing.id, customerId)
}

// ---- Saving: the small steps ----

async function findOrCreatePlate(plateNumber) {
  const existing = await run(supabase.from('plates').select('id').eq('plate_number', plateNumber).maybeSingle())
  if (existing) return existing.id
  return (await run(supabase.from('plates').insert({ plate_number: plateNumber }).select('id').single())).id
}

// Changes which plates a logo is on. Only the links change: plates are never renamed or deleted,
// because other logos may be on them. Running it again after a failure is safe.
async function updateLogoPlates(logoId, oldNumbers, newNumbers) {
  // Add first, so a failure halfway never leaves the logo without a plate
  for (const number of newNumbers.filter((n) => !oldNumbers.includes(n))) {
    const plateId = await findOrCreatePlate(number)
    await run(
      supabase
        .from('logos_plate')
        .upsert({ logo_id: logoId, plate_id: plateId }, { onConflict: 'logo_id,plate_id', ignoreDuplicates: true }),
    )
  }
  for (const number of oldNumbers.filter((n) => !newNumbers.includes(n))) {
    const plate = await run(supabase.from('plates').select('id').eq('plate_number', number).maybeSingle())
    if (plate) await run(supabase.from('logos_plate').delete().eq('logo_id', logoId).eq('plate_id', plate.id))
  }
}

async function findOrCreateTextLogo({ text, name }) {
  const existing = await run(
    supabase.from('print_content').select('id').eq('type', 'text').ilike('text', escapeLike(text)).maybeSingle(),
  )
  if (existing) return existing.id
  return (await run(supabase.from('print_content').insert({ type: 'text', text, name: name || null }).select('id').single())).id
}

async function createPictureLogo({ image, name }) {
  const bucket = supabase.storage.from('logos')
  const path = `${crypto.randomUUID()}.${image.extension}`
  await run(bucket.upload(path, image.blob, { contentType: image.blob.type }))
  try {
    const row = { type: 'picture', image_path: path, name: name || null }
    return (await run(supabase.from('print_content').insert(row).select('id').single())).id
  } catch (error) {
    // The row failed, so don't leave the uploaded file behind with nothing pointing to it
    await bucket.remove([path]).catch(() => {})
    throw error
  }
}

const createLogo = (imprint) => (imprint.type === 'picture' ? createPictureLogo(imprint) : findOrCreateTextLogo(imprint))

// If the link already exists, a new description replaces the old one, and an empty one leaves it as it is
function linkCustomerLogo(customerId, logoId, description) {
  return run(
    supabase
      .from('customer_logos')
      .upsert(
        { customer_id: customerId, logo_id: logoId, description: description || null },
        { onConflict: 'customer_id,logo_id', ignoreDuplicates: !description },
      ),
  )
}

// ---- Saving: what the pages use ----

export function removeCustomerLogo(customerId, logoId) {
  return run(supabase.from('customer_logos').delete().eq('customer_id', customerId).eq('logo_id', logoId))
}

// Changes a logo's name, spelling, plates and this customer's description. The logo stays the same one.
export async function updateLogo(customerId, logo, edit) {
  await updateLogoPlates(logo.id, logo.plateNumbers, edit.plateNumbers)

  const changed = await run(
    supabase
      .from('customer_logos')
      .update({ description: edit.description || null })
      .eq('customer_id', customerId)
      .eq('logo_id', logo.id)
      .select('logo_id'),
  )
  // Supabase reports no error when nothing matched or a security rule blocked the change
  if (changed.length === 0) throw new Error("The description couldn't be saved. Reopen the page and try again.")

  const values = { name: edit.name || null }
  if (logo.type === 'text') values.text = edit.text
  await run(supabase.from('print_content').update(values).eq('id', logo.id))
}

// Changes a text logo for every customer who uses it. Fails if another logo already has that text.
export async function updateTextLogo(logo, { text, name, plateNumbers }) {
  const sameTextLogos = await run(
    supabase.from('print_content').select('id').eq('type', 'text').ilike('text', escapeLike(text)).neq('id', logo.id),
  )
  if (sameTextLogos.length > 0) throw new Error(`The text "${text}" already exists. Search for it and edit that one instead.`)

  const changed = await run(
    supabase.from('print_content').update({ text, name: name || null }).eq('id', logo.id).select('id'),
  )
  // Supabase reports no error when nothing matched or a security rule blocked the change
  if (changed.length === 0) throw new Error("The text couldn't be saved. Reopen the page and try again.")
  await updateLogoPlates(logo.id, logo.plateNumbers, plateNumbers)
}

// Moves a customer to another logo: a different text (reused if it exists) or a new picture.
// Returns the id of the logo the customer now uses.
export async function switchCustomerLogo(customerId, oldLogoId, imprint) {
  const newLogoId = await createLogo(imprint)
  await updateLogoPlates(newLogoId, [], imprint.plateNumbers) // only adds
  await linkCustomerLogo(customerId, newLogoId, imprint.description)
  // The old link goes last, so a failure halfway never leaves the customer without the imprint
  if (newLogoId !== oldLogoId) await removeCustomerLogo(customerId, oldLogoId)
  return newLogoId
}

// Saves the imprints under the customer, creating the customer if they don't exist yet.
// onImprintSaved runs after each one, so if a later one fails, trying again only saves those left.
// Returns true if the customer already existed.
export async function saveCustomer(customerName, imprints, onImprintSaved) {
  const customer = await findOrCreateCustomer(customerName)
  for (const [index, imprint] of imprints.entries()) {
    try {
      // Remembered, so trying again after a failure below doesn't create the same logo twice
      imprint.logoId ??= await createLogo(imprint)
      await linkCustomerLogo(customer.id, imprint.logoId, imprint.description)
      await updateLogoPlates(imprint.logoId, [], imprint.plateNumbers)
      if (imprint.sample) await saveSample(customer.id, imprint.logoId, imprint.sample)
    } catch (error) {
      const label = imprint.name || imprint.text || `imprint ${index + 1}`
      throw new Error(
        `Customer "${customerName}" was saved, but saving "${label}" failed: ${toUserMessage(error)} ` +
          'The imprints still listed were not saved.',
        { cause: error },
      )
    }
    onImprintSaved(imprint)
  }
  return customer.existed
}

// Uploads a sample photo and puts it on this customer's link to the logo. Returns the file's path.
// An earlier sample's file is kept as a backup.
export async function saveSample(customerId, logoId, image) {
  const bucket = supabase.storage.from('logos')
  const path = `${crypto.randomUUID()}.${image.extension}`
  await run(bucket.upload(path, image.blob, { contentType: image.blob.type }))
  try {
    const changed = await run(
      supabase
        .from('customer_logos')
        .update({ sample_image_path: path })
        .eq('customer_id', customerId)
        .eq('logo_id', logoId)
        .select('logo_id'),
    )
    if (changed.length === 0) throw new Error("The sample photo couldn't be saved. Reopen the page and try again.")
    return path
  } catch (error) {
    await bucket.remove([path]).catch(() => {}) // don't leave a file behind with nothing pointing to it
    throw error
  }
}

export async function saveTextPlates({text, name, plateNumbers}){
  const logoId = await findOrCreateTextLogo({text, name})
  await updateLogoPlates(logoId,[], plateNumbers)
}


// Which of these plate numbers are already registered
export async function findExistingPlates(plateNumbers) {
  const rows = await run(supabase.from('plates').select('plate_number').in('plate_number', plateNumbers))
  return rows.map((row) => row.plate_number)
}