import { supabase } from './supabaseClient.js'

// Makes % and _ count as normal letters in an ilike search
export function exactText(value) {
  return value.replace(/[\\%_]/g, (c) => '\\' + c)
}

async function findOrCreatePlate(plateNumber){
    const { data: existing, error: findError } = await supabase.from('plates').select('id').eq('plate_number', plateNumber).maybeSingle()
    if (findError) throw findError
    if (existing) return existing.id

    const { data: created, error } = await supabase.from('plates').insert({ plate_number: plateNumber }).select('id').single()
    if (error) throw error
    return created.id
}

async function findOrCreateTextLogo(imprint) {
  const { data: existing, error: findError } = await supabase
    .from('print_content').select('id')
    .eq('type', 'text').ilike('text', exactText(imprint.text))
    .maybeSingle()
  if (findError) throw findError
  if (existing) return existing.id          

  const { data: created, error } = await supabase
    .from('print_content')
    .insert({
      type: 'text',
      text: imprint.text,
      name: imprint.name || null,
    })
    .select('id').single()
  if (error) throw error
  return created.id
}

// Pictures are never shared: each one gets its own entry, even if the same file was used before.
async function createPictureLogo(imprint) {
    const extension = imprint.image.name.split('.').pop().toLowerCase()
    const path = `${crypto.randomUUID()}.${extension}`

    //upload the file
    const {error: uploadError } = await supabase.storage.from('logos').upload(path, imprint.image)
    if (uploadError) throw uploadError

    //create the row that points to the img file
    const { data, error } = await supabase
        .from('print_content')
        .insert({
            type: 'picture',
            image_path: path,
            name: imprint.name || null,
        })
        .select('id').single()
    if (error) {
        await supabase.storage.from('logos').remove([path])
        throw error
    }
    return data.id
}

// Returns the customer's id and whether they already existed.
// Names are matched ignoring upper/lower case, like the database's unique rule.
async function findOrCreateCustomer(name) {
    const { data: existing, error: findError } = await supabase
        .from('customers').select('id')
        .ilike('name', exactText(name))
        .maybeSingle()
    if (findError) throw findError
    if (existing) return { id: existing.id, existed: true }

    const { data: created, error } = await supabase
        .from('customers').insert({ name }).select('id').single()
    if (error) throw error
    return { id: created.id, existed: false }
}

// Saves the imprints under the customer, creating the customer if they don't exist yet.
// Returns { existed } so the page can say whether the customer was new.
export async function saveCustomer(customerName, imprints){
    const name = customerName.trim()

    const customer = await findOrCreateCustomer(name)

    for (const[index, imprint] of imprints.entries()){
        const label = imprint.name || imprint.text || `imprint ${index + 1}`
        try{
            const logoId = imprint.type === 'picture' 
                ? await createPictureLogo(imprint)
                : await findOrCreateTextLogo(imprint)

            // The description belongs to this customer's link, so each customer has their own.
            // If the link already exists, a new description replaces the old one; an empty one leaves it.
            const { error: customerLinkError } = await supabase.from('customer_logos')
            .upsert({ customer_id: customer.id, logo_id: logoId, description: imprint.description || null },
                { onConflict: 'customer_id,logo_id' , ignoreDuplicates: !imprint.description})
            if (customerLinkError) throw customerLinkError

            for (const plateNumber of imprint.plateNumbers) {
                const plateId = await findOrCreatePlate(plateNumber)
                const { error: plateLinkError } = await supabase.from('logos_plate')
                .upsert({ logo_id: logoId, plate_id: plateId },
                    { onConflict: 'logo_id,plate_id' , ignoreDuplicates: true})
                if (plateLinkError) throw plateLinkError
            }
        } catch (err) {
            throw new Error(
                `Customer "${name}" was saved, but saving "${label}" failed: ${err.message}. ` +
                `Imprints before it were saved.`,
                { cause: err }
            )
        }
    }

    return { existed: customer.existed }
}