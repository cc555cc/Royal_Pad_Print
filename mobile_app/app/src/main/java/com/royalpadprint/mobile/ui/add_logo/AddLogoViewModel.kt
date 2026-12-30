package com.royalpadprint.mobile.ui.add_logo

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.royalpadprint.mobile.data.NewImprint
import com.royalpadprint.mobile.data.PreparedImage
import com.royalpadprint.mobile.data.TextLogo
import com.royalpadprint.mobile.data.prepareLogoImage
import com.royalpadprint.mobile.data.saveCustomer
import com.royalpadprint.mobile.data.toUserMessage
import com.royalpadprint.mobile.ui.cleanPlateNumbers
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.launch

// AndroidViewModel instead of ViewModel: it gives access to the app (getApplication()),
// which is needed to open the picture the camera or photo picker returns.
class AddLogoViewModel(application: Application) : AndroidViewModel(application) {

    // ---- The customer and the imprints added so far (left side of the web page) ----
    var customerName by mutableStateOf("")
        private set
    var imprints by mutableStateOf(listOf<NewImprint>())
        private set

    // ---- The "New imprint" form (right side of the web page) ----
    var imprintName by mutableStateOf("")
        private set
    var imprintType by mutableStateOf("picture") // "picture" (logo) or "text"
        private set
    var imprintText by mutableStateOf("")
        private set
    var plateNumbers by mutableStateOf(listOf("")) // one item per box; starts with one empty box
        private set
    var description by mutableStateOf("")
        private set
    var image by mutableStateOf<PreparedImage?>(null)
        private set
    var isPreparingImage by mutableStateOf(false)
        private set
    var formError by mutableStateOf<String?>(null)
        private set

    /** The existing text logo that will be used; null = a new one will be created. */
    var existingText by mutableStateOf<TextLogo?>(null)
        private set

    // ---- Saving ----
    var isSaving by mutableStateOf(false)
        private set
    var statusMessage by mutableStateOf<String?>(null)
        private set
    var statusIsError by mutableStateOf(false)
        private set

    fun onCustomerNameChange(value: String) { customerName = value }
    fun onImprintNameChange(value: String) { imprintName = value }
    fun onImprintTypeChange(value: String) { imprintType = value }
    fun onPlateNumbersChange(value: List<String>) { plateNumbers = value }
    fun onDescriptionChange(value: String) { description = value }

    fun onImprintTextChange(value: String, existing: TextLogo?) {
        imprintText = value
        existingText = existing
    }

    /** Called with the picture from the camera or the photo picker. Shrinks it in the background. */
    fun onImageChosen(uri: Uri) {
        isPreparingImage = true
        formError = null
        viewModelScope.launch {
            try {
                image = prepareLogoImage(getApplication(), uri)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                formError = "Couldn't open that picture. Try another one."
            } finally {
                isPreparingImage = false
            }
        }
    }

    fun onCameraUnavailable() {
        formError = "No camera app found on this phone. Use Choose photo instead."
    }

    /** The Add imprint button only works when the required fields are filled in. */
    val canAddImprint: Boolean
        get() = platesToSave.isNotEmpty() && !isPreparingImage &&
            if (imprintType == "picture") image != null else imprintText.isNotBlank()

    /** The typed plates, plus the ones an existing text logo is already on. */
    private val platesToSave: List<String>
        get() {
            val alreadyOn = if (imprintType == "text") existingText?.plateNumbers.orEmpty() else emptyList()
            return (alreadyOn + plateNumbers).cleanPlateNumbers()
        }

    fun addImprint() {
        if (!canAddImprint) return
        val isPicture = imprintType == "picture"
        val existing = if (isPicture) null else existingText
        imprints = imprints + NewImprint(
            // An existing text logo keeps its own name; the description belongs to this customer
            name = if (existing != null) existing.name.orEmpty() else imprintName.trim(),
            type = imprintType,
            image = if (isPicture) image else null,
            text = if (isPicture) null else imprintText.trim(),
            plateNumbers = platesToSave,
            description = description.trim(),
        )
        // Clear the form for the next imprint
        imprintName = ""
        imprintType = "picture"
        imprintText = ""
        plateNumbers = listOf("")
        existingText = null
        description = ""
        image = null
        formError = null
    }

    fun deleteImprint(key: String) {
        imprints = imprints.filter { it.key != key }
    }

    val canSave: Boolean
        get() = customerName.isNotBlank() && imprints.isNotEmpty() && !isSaving

    fun save() {
        if (!canSave) return
        val name = customerName.trim()
        val count = imprints.size
        isSaving = true
        statusMessage = null
        viewModelScope.launch {
            try {
                val existed = saveCustomer(name, imprints) { saved -> deleteImprint(saved.key) }
                statusMessage = if (existed) {
                    "Added $count imprint(s) to existing customer \"$name\"."
                } else {
                    "Saved new customer \"$name\" with $count imprint(s)."
                }
                statusIsError = false
                customerName = "" // ready for the next customer
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                statusMessage = "Saving \"$name\" failed: ${e.toUserMessage()}"
                statusIsError = true
            } finally {
                isSaving = false
            }
        }
    }
}
