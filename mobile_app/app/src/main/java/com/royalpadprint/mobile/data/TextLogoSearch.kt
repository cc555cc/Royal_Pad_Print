package com.royalpadprint.mobile.data

import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.query.Order
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// The Kotlin copy of web_interface/src/searchTextLogos.js.

@Serializable data class PlateRef(@SerialName("plate_number") val plateNumber: String)
@Serializable data class PlateLink(val plates: PlateRef)

/** A text logo that is already in the database, with the plates it is on. */
@Serializable
data class TextLogo(
    val id: Long,
    val text: String,
    val name: String? = null,
    @SerialName("logos_plate") val plateLinks: List<PlateLink> = emptyList(),
) {
    val plateNumbers: List<String> get() = plateLinks.map { it.plates.plateNumber }
}

/** Finds the text logos that contain [query], ignoring upper/lower case. The closest matches come first. */
suspend fun searchTextLogos(query: String): List<TextLogo> =
    Supabase.client.from("print_content")
        .select(Columns.raw("id, text, name, logos_plate(plates(plate_number))")) {
            filter {
                eq("type", "text")
                ilike("text", "%${exactText(query)}%")
            }
            order("text", Order.ASCENDING)
            limit(50)
        }
        .decodeList<TextLogo>()
        .sortedBy {
            when {
                it.text.equals(query, ignoreCase = true) -> 0
                it.text.startsWith(query, ignoreCase = true) -> 1
                else -> 2
            }
        }
