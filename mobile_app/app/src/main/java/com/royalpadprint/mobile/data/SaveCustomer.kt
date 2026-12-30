package com.royalpadprint.mobile.data

import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.storage.storage
import io.ktor.http.ContentType
import java.util.UUID
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// The Kotlin copy of web_interface/src/saveCustomer.js: the same steps, in the same order.

/** A picture ready to upload: already shrunk and compressed (see ImagePreparer.kt). */
class PreparedImage(val bytes: ByteArray, val extension: String, val contentType: ContentType)

/** One imprint typed in on the Add page, not saved yet. */
data class NewImprint(
    val key: String = UUID.randomUUID().toString(), // tells imprints apart in the list
    val name: String,
    val type: String,           // "picture" or "text"
    val image: PreparedImage?,  // only for "picture"
    val text: String?,          // only for "text"
    val plateNumbers: List<String>, // every plate the imprint is on
    val description: String,
)

// What is sent to / read from each table. Every field is always sent, including nulls,
// so a column's default never fills in a value by accident.
@Serializable private data class IdRow(val id: Long)
@Serializable private data class CustomerRow(val name: String)
@Serializable private data class PlateRow(@SerialName("plate_number") val plateNumber: String)
@Serializable private data class LogoRow(
    val type: String,
    val text: String?,
    @SerialName("image_path") val imagePath: String?,
    val name: String?,
)
@Serializable private data class CustomerLogoRow(
    @SerialName("customer_id") val customerId: Long,
    @SerialName("logo_id") val logoId: Long,
    val description: String?, // each customer has their own description of a logo
)
@Serializable private data class LinkedLogoRow(@SerialName("logo_id") val logoId: Long)
@Serializable private data class LogoPlateRow(
    @SerialName("logo_id") val logoId: Long,
    @SerialName("plate_id") val plateId: Long,
)

/** Makes % and _ count as normal letters in an ilike search, so it matches the exact text. */
internal fun exactText(value: String) = value.replace(Regex("""[\\%_]""")) { "\\" + it.value }

/** Returns the customer's id and whether they already existed. Case is ignored, like the database's rule. */
private suspend fun findOrCreateCustomer(name: String): Pair<Long, Boolean> {
    val existing = Supabase.client.from("customers")
        .select(Columns.list("id")) { filter { ilike("name", exactText(name)) } }
        .decodeSingleOrNull<IdRow>()
    if (existing != null) return existing.id to true

    val created = Supabase.client.from("customers")
        .insert(CustomerRow(name)) { select(Columns.list("id")) }
        .decodeSingle<IdRow>()
    return created.id to false
}

private suspend fun findOrCreatePlate(plateNumber: String): Long {
    val existing = Supabase.client.from("plates")
        .select(Columns.list("id")) { filter { eq("plate_number", plateNumber) } }
        .decodeSingleOrNull<IdRow>()
    if (existing != null) return existing.id

    return Supabase.client.from("plates")
        .insert(PlateRow(plateNumber)) { select(Columns.list("id")) }
        .decodeSingle<IdRow>().id
}

/**
 * Changes which plates a logo is on, from [oldNumbers] to [newNumbers]. Only the links change:
 * plates are never renamed or deleted, because other logos may be on them.
 * Running it again after a failure is safe.
 */
suspend fun updateLogoPlates(logoId: Long, oldNumbers: List<String>, newNumbers: List<String>) {
    // Add first, so a failure halfway never leaves the logo without a plate
    for (number in newNumbers - oldNumbers.toSet()) {
        val plateId = findOrCreatePlate(number)
        Supabase.client.from("logos_plate").upsert(LogoPlateRow(logoId, plateId)) {
            onConflict = "logo_id,plate_id"
            ignoreDuplicates = true
        }
    }
    for (number in oldNumbers - newNumbers.toSet()) {
        val plate = Supabase.client.from("plates")
            .select(Columns.list("id")) { filter { eq("plate_number", number) } }
            .decodeSingleOrNull<IdRow>() ?: continue
        Supabase.client.from("logos_plate").delete {
            filter {
                eq("logo_id", logoId)
                eq("plate_id", plate.id)
            }
        }
    }
}

/** A text logo that already exists (same text) is reused instead of added twice. */
private suspend fun findOrCreateTextLogo(imprint: NewImprint): Long {
    val text = imprint.text.orEmpty()
    val existing = Supabase.client.from("print_content")
        .select(Columns.list("id")) {
            filter {
                eq("type", "text")
                ilike("text", exactText(text))
            }
        }
        .decodeSingleOrNull<IdRow>()
    if (existing != null) return existing.id

    val row = LogoRow(
        type = "text",
        text = text,
        imagePath = null,
        name = imprint.name.ifBlank { null },
    )
    return Supabase.client.from("print_content")
        .insert(row) { select(Columns.list("id")) }
        .decodeSingle<IdRow>().id
}

/**
 * Links a logo to a customer, with this customer's own description of it. If the link already exists,
 * a new description replaces the old one, and an empty one leaves it as it is.
 */
private suspend fun linkCustomerLogo(customerId: Long, logoId: Long, description: String) {
    Supabase.client.from("customer_logos")
        .upsert(CustomerLogoRow(customerId, logoId, description.ifBlank { null })) {
            onConflict = "customer_id,logo_id"
            ignoreDuplicates = description.isBlank()
        }
}

/** Renames a customer. Fails if another customer already has that name. */
suspend fun updateCustomerName(customerId: Long, name: String) {
    val sameName = Supabase.client.from("customers")
        .select(Columns.list("id")) {
            filter {
                ilike("name", exactText(name))
                neq("id", customerId)
            }
        }
        .decodeList<IdRow>()
    check(sameName.isEmpty()) { "Another customer is already named \"$name\"." }

    val changed = Supabase.client.from("customers")
        .update({ set("name", name) }) {
            select(Columns.list("id"))
            filter { eq("id", customerId) }
        }
        .decodeList<IdRow>()
    // Supabase reports no error when nothing matched or a security rule blocked the change
    check(changed.isNotEmpty()) { "The customer name couldn't be saved. Reopen the page and try again." }
}

@Serializable private data class SharedTextRow(
    val id: Long,
    @SerialName("logos_plate") val plates: List<SharedTextPlate> = emptyList(),
)
@Serializable private data class SharedTextPlate(val plates: PlateRow)
@Serializable private data class LinkedCustomerRow(val customers: CustomerRow)

/** The other customers who would get [newNumbers] too, because [text] already exists and isn't on all of those plates yet. */
suspend fun customersAffectedByPlates(customerId: Long, text: String, newNumbers: List<String>): List<String> {
    val existing = Supabase.client.from("print_content")
        .select(Columns.raw("id, logos_plate(plates(plate_number))")) {
            filter {
                eq("type", "text")
                ilike("text", exactText(text))
            }
        }
        .decodeSingleOrNull<SharedTextRow>() ?: return emptyList()
    val added = newNumbers - existing.plates.map { it.plates.plateNumber }.toSet()
    return if (added.isEmpty()) emptyList() else otherCustomersUsing(existing.id, customerId)
}

/** The names of the customers, apart from [customerId], who use this logo. */
suspend fun otherCustomersUsing(logoId: Long, customerId: Long): List<String> =
    Supabase.client.from("customer_logos")
        .select(Columns.raw("customers(name)")) {
            filter {
                eq("logo_id", logoId)
                neq("customer_id", customerId)
            }
        }
        .decodeList<LinkedCustomerRow>()
        .map { it.customers.name }
        .sorted()

/** Changes this customer's description of a logo. Other customers' descriptions stay as they are. */
suspend fun updateCustomerDescription(customerId: Long, logoId: Long, description: String?) {
    val changed = Supabase.client.from("customer_logos")
        .update({ set("description", description) }) {
            select(Columns.list("logo_id"))
            filter {
                eq("customer_id", customerId)
                eq("logo_id", logoId)
            }
        }
        .decodeList<LinkedLogoRow>()
    // Supabase reports no error when nothing matched or a security rule blocked the change
    check(changed.isNotEmpty()) { "The description couldn't be saved. Reopen the page and try again." }
}

/**
 * Switches a customer from one logo to another: a different text (reused if it already exists),
 * or a new picture (always a new entry). Only this customer's link changes. The old logo, its plates
 * and its image file are kept, for other customers or as a backup.
 * Returns the id of the logo the customer now uses.
 */
suspend fun switchCustomerLogo(customerId: Long, oldLogoId: Long, imprint: NewImprint): Long {
    val newLogoId = if (imprint.type == "picture") createPictureLogo(imprint) else findOrCreateTextLogo(imprint)
    updateLogoPlates(newLogoId, oldNumbers = emptyList(), newNumbers = imprint.plateNumbers) // only adds
    linkCustomerLogo(customerId, newLogoId, imprint.description)
    // The old link goes last, so a failure halfway never leaves the customer without the imprint
    if (newLogoId != oldLogoId) {
        Supabase.client.from("customer_logos").delete {
            filter {
                eq("customer_id", customerId)
                eq("logo_id", oldLogoId)
            }
        }
    }
    return newLogoId
}

/** Pictures are never shared: each one gets its own entry. Uploads the picture file, then adds the row that points to it. */
private suspend fun createPictureLogo(imprint: NewImprint): Long {
    val image = requireNotNull(imprint.image) { "No picture was chosen." }
    val path = "${UUID.randomUUID()}.${image.extension}"
    val bucket = Supabase.client.storage.from("logos")

    bucket.upload(path, image.bytes) { contentType = image.contentType }

    val row = LogoRow(
        type = "picture",
        text = null,
        imagePath = path,
        name = imprint.name.ifBlank { null },
    )
    try {
        return Supabase.client.from("print_content")
            .insert(row) { select(Columns.list("id")) }
            .decodeSingle<IdRow>().id
    } catch (e: Exception) {
        // The row failed, so don't leave the uploaded file behind with nothing pointing to it.
        runCatching { bucket.delete(path) }
        throw e
    }
}

/**
 * Saves the imprints under the customer, creating the customer if they don't exist yet.
 * [onImprintSaved] runs after each imprint is fully saved, so the page can take it off its list:
 * if a later one fails, trying again only saves the ones that are left.
 * Returns true if the customer already existed.
 */
suspend fun saveCustomer(
    customerName: String,
    imprints: List<NewImprint>,
    onImprintSaved: (NewImprint) -> Unit = {},
): Boolean {
    val name = customerName.trim()
    val (customerId, existed) = findOrCreateCustomer(name)

    imprints.forEachIndexed { index, imprint ->
        val label = imprint.name.ifBlank { imprint.text.orEmpty() }.ifBlank { "imprint ${index + 1}" }
        try {
            val logoId = if (imprint.type == "picture") createPictureLogo(imprint) else findOrCreateTextLogo(imprint)

            linkCustomerLogo(customerId, logoId, imprint.description)
            for (number in imprint.plateNumbers) {
                val plateId = findOrCreatePlate(number)
                Supabase.client.from("logos_plate").upsert(LogoPlateRow(logoId, plateId)) {
                    onConflict = "logo_id,plate_id"
                    ignoreDuplicates = true
                }
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            throw Exception(
                "Customer \"$name\" was saved, but saving \"$label\" failed: ${e.toUserMessage()}. " +
                    "The imprints still listed were not saved.",
                e,
            )
        }
        onImprintSaved(imprint)
    }
    return existed
}
