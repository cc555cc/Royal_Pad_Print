package com.royalpadprint.mobile.ui.company_info

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import com.royalpadprint.mobile.data.Supabase
import com.royalpadprint.mobile.data.toUserMessage
import com.royalpadprint.mobile.ui.CompanyRoute
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.storage.storage
import kotlin.time.Duration.Companion.hours
import kotlinx.coroutines.launch
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// One row of customer_logos, with the linked logo inside it
@Serializable
data class CustomerLogoRaw(@SerialName("print_content") val logo: Logo)

@Serializable
data class Logo(
    val id: Long,
    val type: String, // "picture" or "text"
    val name: String? = null,
    val text: String? = null,
    @SerialName("image_path") val imagePath: String? = null,
    val description: String? = null,
    @SerialName("logos_plate") val plates: List<LogoPlate> = emptyList(),
)

@Serializable data class LogoPlate(val plates: Plate)
@Serializable data class Plate(@SerialName("plate_number") val plateNumber: String)

class CompanyViewModel(savedStateHandle: SavedStateHandle) : ViewModel() {
    // The customer that was tapped on the search page
    private val route = savedStateHandle.toRoute<CompanyRoute>()
    val customerName = route.customerName

    var logos by mutableStateOf<List<Logo>>(emptyList())
        private set
    var isLoading by mutableStateOf(true)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set

    var imageUrls by mutableStateOf<Map<Long, String>>(emptyMap())
        private set

    init { loadLogos() } // runs once when the page opens

    fun loadLogos() {
        isLoading = true
        errorMessage = null
        viewModelScope.launch {
            try {
                logos = Supabase.client.from("customer_logos")
                    .select(Columns.raw(
                        "print_content(id, type, name, text, image_path, description, logos_plate(plates(plate_number)))"
                    )) {
                        filter { eq("customer_id", route.customerId) }
                    }
                    .decodeList<CustomerLogoRaw>()
                    .map { it.logo }

                imageUrls = logos
                    .filter{ it.type == "picture" && it.imagePath != null }
                    .associate { logo ->
                        logo.id to Supabase.client.storage.from("logos")
                            .createSignedUrl(logo.imagePath!!, expiresIn = 1.hours)
                    }
            } catch (e: Exception) {
                errorMessage = e.toUserMessage()
            } finally {
                isLoading = false
            }
        }
    }
}
