package com.royalpadprint.mobile.ui.company_info

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.navigation.toRoute
import com.royalpadprint.mobile.data.NewImprint
import com.royalpadprint.mobile.data.Supabase
import com.royalpadprint.mobile.data.customersAffectedByPlates
import com.royalpadprint.mobile.data.otherCustomersUsing
import com.royalpadprint.mobile.data.prepareLogoImage
import com.royalpadprint.mobile.data.switchCustomerLogo
import com.royalpadprint.mobile.data.toUserMessage
import com.royalpadprint.mobile.data.updateCustomerDescription
import com.royalpadprint.mobile.data.updateCustomerName
import com.royalpadprint.mobile.data.updateLogoPlates
import com.royalpadprint.mobile.ui.CompanyRoute
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.storage.storage
import kotlin.time.Duration.Companion.hours
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import android.net.Uri

// One row of customer_logos, with the linked logo inside it
@Serializable
data class CustomerLogoRaw(
    val description: String? = null, // this customer's own description of the logo
    @SerialName("print_content") val logo: Logo,
) {
    fun toLogo() = logo.copy(description = description)
}

@Serializable
data class Logo(
    val id: Long,
    val type: String, // "picture" or "text"
    val name: String? = null,
    val text: String? = null,
    @SerialName("image_path") val imagePath: String? = null,
    val description: String? = null, // comes from customer_logos, not from the logo itself
    @SerialName("logos_plate") val plates: List<LogoPlate> = emptyList(),
)

data class LogoEdit(
    val logoId: Long,
    val name: String,
    val text: String?,                // null for picture logos
    val newImageUri: Uri?,            // null = keep the current picture
    val plateNumbers: List<String>,
    val description: String,
)

/** An edit that is waiting for a yes, because it also changes a text for [otherCustomers]. */
data class SharedTextWarning(val edit: LogoEdit, val otherCustomers: List<String>)

// What is read from customer_logos: this customer's description, and the logo with its plates
private const val LOGO_COLUMNS =
    "description, print_content(id, type, name, text, image_path, logos_plate(plates(plate_number)))"

@Serializable data class LogoPlate(val plates: Plate)
@Serializable data class Plate(@SerialName("plate_number") val plateNumber: String)

// AndroidViewModel instead of ViewModel: it gives access to the app (getApplication()),
// which is needed to open the picture the camera or photo picker returns.
class CompanyViewModel(
    application: Application,
    private val savedStateHandle: SavedStateHandle,
) : AndroidViewModel(application) {
    // The customer that was tapped on the search page
    private val route = savedStateHandle.toRoute<CompanyRoute>()
    var customerName by mutableStateOf(route.customerName)
        private set

    val editMode = route.editMode

    var logos by mutableStateOf<List<Logo>>(emptyList())
        private set
    var isLoading by mutableStateOf(true)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set

    var imageUrls by mutableStateOf<Map<Long, String>>(emptyMap())
        private set

    // The logo being saved right now; null = nothing is being saved
    var savingLogoId by mutableStateOf<Long?>(null)
        private set

    var isSavingName by mutableStateOf(false)
        private set

    // Not null = the "also used by other customers" window is open
    var sharedTextWarning by mutableStateOf<SharedTextWarning?>(null)
        private set

    init { loadLogos() } // runs once when the page opens

    fun loadLogos() {
        isLoading = true
        errorMessage = null

        viewModelScope.launch {
            try {
                logos = Supabase.client.from("customer_logos")
                    .select(Columns.raw(LOGO_COLUMNS)) {
                        filter { eq("customer_id", route.customerId) }
                    }
                    .decodeList<CustomerLogoRaw>()
                    .map { it.toLogo() }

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

    fun removeLogo(logo: Logo) {
        errorMessage = null
        viewModelScope.launch {
            try {
                Supabase.client.from("customer_logos").delete {
                    filter {
                        eq("customer_id", route.customerId)
                        eq("logo_id", logo.id)
                    }
                }
                logos = logos.filter { it.id != logo.id }
            } catch (e: Exception) {
                errorMessage = e.toUserMessage()
            }
        }
    }

    /** Renames the customer. [onSaved] runs only if the save worked. */
    fun saveCustomerName(newName: String, onSaved: () -> Unit) {
        val name = newName.trim()
        if (isSavingName || name == customerName) return
        if (name.isEmpty()) {
            errorMessage = "The customer name can't be empty"
            return
        }
        errorMessage = null
        isSavingName = true
        viewModelScope.launch {
            try {
                withContext(NonCancellable) { updateCustomerName(route.customerId, name) }
                customerName = name
                savedStateHandle["customerName"] = name // keeps the new name if Android restarts the app
                onSaved()
            } catch (e: Exception) {
                errorMessage = e.toUserMessage()
            } finally {
                isSavingName = false
            }
        }
    }

    fun onCameraUnavailable() {
        errorMessage = "No camera app found on this phone. Use Choose photo instead."
    }

    /**
     * Saves the edited logo. [onSaved] runs only if the save worked.
     * If the edit also changes a text for other customers, [sharedTextWarning] is set instead of saving.
     */
    fun saveLogo(edit: LogoEdit, sharedChangeConfirmed: Boolean = false, onSaved: () -> Unit) {
        if (savingLogoId != null) return    // a save is already running
        if (edit.text != null && edit.text.isBlank()){
            errorMessage = "The imprint text can't be empty"
            return
        }
        val oldLogo = logos.find { it.id == edit.logoId } ?: return
        // A different text means a different logo. (Upper/lower case doesn't count, like the database's rule.)
        if (edit.text != null && !edit.text.equals(oldLogo.text, ignoreCase = true)) {
            if (edit.plateNumbers.isEmpty()) {
                errorMessage = "Enter at least one plate number for \"${edit.text}\""
                return
            }
            if (!sharedChangeConfirmed) {
                checkSharedText(edit, onSaved) {
                    customersAffectedByPlates(route.customerId, edit.text, edit.plateNumbers)
                }
                return
            }
            switchLogo(edit, onSaved)
            return
        }
        val oldPlates = oldLogo.plates.map { it.plates.plateNumber }
        if (edit.plateNumbers.isEmpty() && oldPlates.isNotEmpty()) {
            errorMessage = "Enter at least one plate number"
            return
        }
        errorMessage = null
        // A new picture is a new logo too, so the old picture is kept as a backup
        if (edit.newImageUri != null) {
            switchLogo(edit, onSaved)
            return
        }
        val newName = edit.name.ifBlank { null }
        val newDescription = edit.description.ifBlank { null }

        // A text's name, spelling and plates are the same for every customer who uses it
        val changesText = edit.text != null &&
            (newName != oldLogo.name?.ifBlank { null } || edit.text != oldLogo.text || edit.plateNumbers.toSet() != oldPlates.toSet())
        if (changesText && !sharedChangeConfirmed) {
            checkSharedText(edit, onSaved) { otherCustomersUsing(edit.logoId, route.customerId) }
            return
        }

        savingLogoId = edit.logoId
        viewModelScope.launch {
            try{
                // NonCancellable: leaving the page doesn't stop a save halfway
                withContext(NonCancellable) {
                    updateLogoPlates(edit.logoId, oldPlates, edit.plateNumbers)
                    logos = logos.map {
                        if (it.id == edit.logoId) it.copy(plates = edit.plateNumbers.map { number -> LogoPlate(Plate(number)) })
                        else it
                    }

                    updateCustomerDescription(route.customerId, edit.logoId, newDescription)

                    Supabase.client.from("print_content").update({
                        set("name", newName)
                        if(edit.text != null) set("text", edit.text) //text logo only//
                    }) {
                        filter { eq("id", edit.logoId) }
                    }
                }

                //show the saved value on the page//
                logos = logos.map{
                    if(it.id == edit.logoId){
                        it.copy(
                            name = newName,
                            description = newDescription,
                            text = edit.text ?: it.text,
                        )
                    }else it
                }
                onSaved()
            } catch (e: Exception){
                errorMessage = e.toUserMessage()
            } finally {
                savingLogoId = null
            }
        }
    }

    /** Saves right away if no other customer is affected; otherwise opens the warning window. */
    private fun checkSharedText(edit: LogoEdit, onSaved: () -> Unit, findAffected: suspend () -> List<String>) {
        errorMessage = null
        savingLogoId = edit.logoId
        viewModelScope.launch {
            val others = try {
                findAffected()
            } catch (e: Exception) {
                errorMessage = e.toUserMessage()
                return@launch
            } finally {
                savingLogoId = null
            }
            if (others.isEmpty()) saveLogo(edit, sharedChangeConfirmed = true, onSaved)
            else sharedTextWarning = SharedTextWarning(edit, others)
        }
    }

    fun confirmSharedChange(onSaved: () -> Unit) {
        val edit = sharedTextWarning?.edit ?: return
        sharedTextWarning = null
        saveLogo(edit, sharedChangeConfirmed = true, onSaved)
    }

    fun dismissSharedTextWarning() {
        sharedTextWarning = null
    }

    /** Moves this customer to another logo: a different text, or a new picture. The old one is kept. */
    private fun switchLogo(edit: LogoEdit, onSaved: () -> Unit) {
        errorMessage = null
        savingLogoId = edit.logoId
        viewModelScope.launch {
            try {
                // Shrink the new picture, if there is one, before anything is saved
                val image = edit.newImageUri?.let { prepareLogoImage(getApplication(), it) }

                // NonCancellable: leaving the page doesn't stop a save halfway
                val newId = withContext(NonCancellable) {
                    switchCustomerLogo(
                        customerId = route.customerId,
                        oldLogoId = edit.logoId,
                        imprint = NewImprint(
                            name = edit.name,
                            type = if (image != null) "picture" else "text",
                            image = image,
                            text = edit.text,
                            plateNumbers = edit.plateNumbers,
                            description = edit.description,
                        ),
                    )
                }
                // It's already saved, so a failure to read it back is not a failed save
                val newLogo = runCatching {
                    Supabase.client.from("customer_logos")
                        .select(Columns.raw(LOGO_COLUMNS)) {
                            filter {
                                eq("customer_id", route.customerId)
                                eq("logo_id", newId)
                            }
                        }
                        .decodeSingle<CustomerLogoRaw>()
                        .toLogo()
                }.getOrNull()
                if (newLogo != null) {
                    if (newLogo.imagePath != null) {
                        val url = runCatching { bucket.createSignedUrl(newLogo.imagePath, expiresIn = 1.hours) }.getOrNull()
                        if (url != null) imageUrls = imageUrls + (newId to url)
                    }
                    // Put it where the old one was; if the customer already had it, don't show it twice
                    logos = logos.filter { it.id != newId }.map { if (it.id == edit.logoId) newLogo else it }
                } else {
                    loadLogos()
                }
                onSaved()
            } catch (e: Exception) {
                errorMessage = e.toUserMessage()
            } finally {
                savingLogoId = null
            }
        }
    }

    // Where the picture files are stored
    private val bucket get() = Supabase.client.storage.from("logos")

}
