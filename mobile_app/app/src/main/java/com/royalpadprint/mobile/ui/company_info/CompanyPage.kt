package com.royalpadprint.mobile.ui.company_info

import android.content.ActivityNotFoundException
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import coil3.compose.SubcomposeAsyncImage
import com.royalpadprint.mobile.data.TextLogo
import com.royalpadprint.mobile.ui.PlateNumberFields
import com.royalpadprint.mobile.ui.TextImprintSearch
import com.royalpadprint.mobile.ui.cleanPlateNumbers
import java.io.File
import kotlinx.coroutines.launch
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.ui.graphics.Color
import android.net.Uri
import androidx.compose.runtime.saveable.rememberSaveable


private val SaveGreen = Color(0xFF2E7D32)
private val RemoveRed = Color(0xFFC62828)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CompanyPage(onBack: () -> Unit, viewModel: CompanyViewModel = viewModel()) {
    // The "Saved" message that pops up at the bottom of the page
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val context = LocalContext.current

    fun showMessage(message: String) {
        scope.launch {
            snackbar.currentSnackbarData?.dismiss()     // replace an older message
            snackbar.showSnackbar(message)
        }
    }

    var customerNameInput by rememberSaveable { mutableStateOf(viewModel.customerName) }
    val nameChanged = customerNameInput.trim() != viewModel.customerName

    // Logos with edits that aren't saved yet. Kept here because a logo scrolled off the screen can't report its own.
    var unsavedLogoIds by rememberSaveable { mutableStateOf(emptyList<Long>()) }
    val hasUnsavedChanges = viewModel.editMode &&
        (nameChanged || viewModel.logos.any { it.id in unsavedLogoIds })
    val isSaving = viewModel.isSavingName || viewModel.savingLogoId != null

    // Catches the phone's back button while there is something to lose
    var askDiscard by remember { mutableStateOf(false) }
    BackHandler(enabled = hasUnsavedChanges || isSaving) {
        if (isSaving) showMessage("Still saving, please wait") else askDiscard = true
    }
    if (askDiscard) {
        ConfirmDialog(
            title = "Discard changes?",
            message = "You have changes that aren't saved. They will be lost if you leave.",
            confirmLabel = "Discard",
            dismissLabel = "Keep editing",
            onConfirm = {
                askDiscard = false
                onBack()
            },
            onDismiss = { askDiscard = false },
        )
    }

    // A text can be shared, so say who else gets the change before saving it
    viewModel.sharedTextWarning?.let { warning ->
        val others = warning.otherCustomers
        val shown = others.take(5).joinToString("\n") { "• $it" }
        val more = if (others.size > 5) "\n…and ${others.size - 5} more" else ""
        ConfirmDialog(
            title = "Change shared text?",
            message = "\"${warning.edit.text}\" is also used by:\n$shown$more\n\n" +
                "Its name and plate numbers will change for them too. The description is only for ${viewModel.customerName}.",
            confirmLabel = "Save for everyone",
            onConfirm = {
                viewModel.confirmSharedChange {
                    unsavedLogoIds = unsavedLogoIds - warning.edit.logoId
                    showMessage("Changes saved")
                }
            },
            onDismiss = viewModel::dismissSharedTextWarning,
        )
    }

    // The logo whose Remove button was tapped; null = the confirmation window is closed
    var logoToRemove by remember { mutableStateOf<Logo?>(null) }

    logoToRemove?.let { logo ->
        // The logo's name, or its text if it has no name
        val label = listOf(logo.name, logo.text).firstOrNull { !it.isNullOrBlank() }
        ConfirmDialog(
            title = "Remove logo?",
            message = "Remove ${if (label != null) "\"$label\"" else "this logo"} from ${viewModel.customerName}?",
            onConfirm = { 
                viewModel.removeLogo(logo)
                logoToRemove = null  
            },
            onDismiss = { logoToRemove = null },
        )
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                title = { Text(viewModel.customerName) },
            )
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
        ) {
            // first load: nothing to show yet
            if (viewModel.isLoading && viewModel.logos.isEmpty()) {
                LoadingSpinner(Modifier.fillMaxSize())
            }

            viewModel.errorMessage?.let { message ->
                Text(message, color = MaterialTheme.colorScheme.error)
            }

            LazyColumn (
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(24.dp),
            ){ //show the list of imprints//
                if (viewModel.editMode) {
                    item(key = "customer name") {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            OutlinedTextField(
                                value = customerNameInput,
                                onValueChange = { customerNameInput = it },
                                label = { Text("Customer name") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            Button(
                                onClick = {
                                    focusManager.clearFocus()
                                    viewModel.saveCustomerName(customerNameInput) { showMessage("Customer name saved") }
                                },
                                enabled = nameChanged && customerNameInput.isNotBlank() && !viewModel.isSavingName,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = SaveGreen,
                                    contentColor = Color.White,
                                ),
                            ) {
                                Text(if (viewModel.isSavingName) "Saving…" else "Save")
                            }
                        }
                    }
                }

                items(viewModel.logos, key = { it.id }) { logo ->
                    var name by rememberSaveable { mutableStateOf(logo.name ?: "") }
                    var text by rememberSaveable { mutableStateOf(logo.text ?: "") }
                    var plates by rememberSaveable { mutableStateOf(logo.plates.map { it.plates.plateNumber }) }    // one item per box
                    var des by rememberSaveable { mutableStateOf(logo.description ?: "") }
                    var newImageUri by rememberSaveable { mutableStateOf<Uri?>(null) }      // the new picture, if one was chosen
                    var pictureRemoved by rememberSaveable { mutableStateOf(false) }        // true after the ✕ is confirmed

                    // Text imprints: changing the text switches this customer to another text logo
                    var existingText by remember { mutableStateOf<TextLogo?>(null) }        // that logo, if it already exists
                    var newTextPlates by rememberSaveable { mutableStateOf(listOf("")) }    // plates typed for the new text
                    val textChanged = logo.type == "text" && !text.trim().equals(logo.text, ignoreCase = true)

                    // Tell the page whether this logo has edits that aren't saved
                    val hasChanges = name.trim() != logo.name.orEmpty().trim() ||
                        (logo.type == "text" && text.trim() != logo.text.orEmpty().trim()) ||
                        plates.cleanPlateNumbers().toSet() != logo.plates.map { it.plates.plateNumber }.toSet() ||
                        des.trim() != logo.description.orEmpty().trim() ||
                        newImageUri != null || pictureRemoved
                    LaunchedEffect(hasChanges, logo) {
                        unsavedLogoIds = if (hasChanges) (unsavedLogoIds + logo.id).distinct() else unsavedLogoIds - logo.id
                    }

                    var askRemovePicture by remember { mutableStateOf(false) }              // true while the ✕ window is open
                    var cameraUri by rememberSaveable { mutableStateOf<Uri?>(null) }        // where the camera saves its photo

                    // These open the system camera / photo picker and get the picture back
                    val choosePhoto = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
                        if (uri != null) newImageUri = uri
                    }
                    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { saved ->
                        if (saved) newImageUri = cameraUri
                    }

                    if (askRemovePicture) {
                        ConfirmDialog(
                            title = "Remove picture?",
                            message = "You can then take or choose a new one. Nothing changes until you save.",
                            onConfirm = {
                                newImageUri = null
                                pictureRemoved = true
                                askRemovePicture = false
                            },
                            onDismiss = { askRemovePicture = false },
                        )
                    }

                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp),   // space between the lines inside a block
                    ) {

                        //logo name// 
                        if (viewModel.editMode) {
                            OutlinedTextField(
                                value = name,
                                onValueChange = { name = it },
                                label = { Text("Logo name") },
                                enabled = existingText == null,     // an existing text keeps its own name
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        } else if (!logo.name.isNullOrBlank()) {
                            Text(
                                text = logo.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                fontSize = 28.sp,
                            )
                        }

                        //imprints//
                        if (logo.type == "picture" && pictureRemoved && newImageUri == null) {
                            // the picture was removed: ask for a new one
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                OutlinedButton(
                                    onClick = {
                                        val uri = newCameraFileUri(context, logo.id)
                                        cameraUri = uri
                                        try {
                                            takePhoto.launch(uri)
                                        } catch (e: ActivityNotFoundException) {
                                            viewModel.onCameraUnavailable()
                                        }
                                    },
                                    modifier = Modifier.weight(1f),
                                ) { Text("Take photo") }
                                OutlinedButton(
                                    onClick = {
                                        choosePhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                                    },
                                    modifier = Modifier.weight(1f),
                                ) { Text("Choose photo") }
                            }
                        } else if (logo.type == "picture") {
                            val imageUrl = viewModel.imageUrls[logo.id]
                            val imageModifier = Modifier
                                .size(360.dp)
                                .align(Alignment.CenterHorizontally)

                            Box(modifier = imageModifier) {
                                if (newImageUri == null && imageUrl == null && viewModel.isLoading) {
                                    LoadingSpinner(Modifier.fillMaxSize())  // still getting the picture's link
                                } else {
                                    SubcomposeAsyncImage(
                                        model = newImageUri ?: imageUrl,    // the new picture, if one was chosen
                                        contentDescription = logo.name ?: "Logo",
                                        contentScale = ContentScale.Fit,
                                        loading = { LoadingSpinner() },     // downloading the picture
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                }

                                // red circle with a cross, on top of the picture
                                if (viewModel.editMode) {
                                    FilledIconButton(
                                        onClick = { askRemovePicture = true },
                                        enabled = viewModel.savingLogoId != logo.id,
                                        colors = IconButtonDefaults.filledIconButtonColors(
                                            containerColor = RemoveRed,
                                            contentColor = Color.White,
                                        ),
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .size(36.dp)
                                            .semantics { contentDescription = "Remove picture" },
                                    ) {
                                        Text("✕", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        } else {
                            if (viewModel.editMode) {
                                TextImprintSearch(
                                    text = text,
                                    existing = existingText,
                                    onChange = { newText, existing ->
                                        text = newText
                                        existingText = existing?.takeIf { it.id != logo.id }   // picking its own text is no change
                                    },
                                    label = "Imprint text",
                                    currentText = logo.text,
                                    minLines = 3,
                                    textStyle = MaterialTheme.typography.headlineSmall,
                                )
                            } else {
                                Text(
                                    text = logo.text ?: "",
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.align(Alignment.CenterHorizontally),
                                )
                            }
                        }

                        //other info//
                        if (!viewModel.editMode) {
                            Text("Plate: " + logo.plates.joinToString(", ") { it.plates.plateNumber })
                            if (!logo.description.isNullOrBlank()) {
                                Text("Description: " + logo.description)
                            }
                        } else {

                            if (textChanged) {
                                // the old text's plates don't belong to the new text, so start with an empty box
                                PlateNumberFields(
                                    plateNumbers = newTextPlates,
                                    onChange = { newTextPlates = it },
                                    label = if (existingText?.plateNumbers.isNullOrEmpty()) "Plate number" else "Extra plate (optional)",
                                )
                            } else {
                                PlateNumberFields(plateNumbers = plates, onChange = { plates = it })
                            }
                            OutlinedTextField(
                                value = des,
                                onValueChange = { des = it },
                                label = { Text("Description") },
                                minLines = 2,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }

                        if (viewModel.editMode) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Button(
                                    onClick = {
                                        focusManager.clearFocus()           // close the keyboard, so it doesn't cover the message
                                        viewModel.saveLogo(
                                            LogoEdit(
                                                logoId = logo.id,
                                                name = name.trim(),
                                                text = if (logo.type == "text") text.trim() else null,
                                                newImageUri = newImageUri,
                                                plateNumbers = (
                                                    if (textChanged) existingText?.plateNumbers.orEmpty() + newTextPlates else plates
                                                ).cleanPlateNumbers(),
                                                description = des.trim(),
                                            )
                                        ) {
                                            newImageUri = null              // it's now the current picture
                                            pictureRemoved = false
                                            unsavedLogoIds = unsavedLogoIds - logo.id
                                            showMessage("Changes saved")
                                        }
                                    },
                                    // off during a save, and while a picture logo has no picture
                                    enabled = viewModel.savingLogoId == null && !(pictureRemoved && newImageUri == null),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = SaveGreen,
                                        contentColor = Color.White,
                                    ),
                                    contentPadding = PaddingValues(horizontal = 8.dp),
                                    modifier = Modifier.weight(1f),         // each button takes half the row
                                ) {
                                    Text(if (viewModel.savingLogoId == logo.id) "Saving…" else "Save")
                                }
                                Button(
                                    onClick = { logoToRemove = logo },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = RemoveRed,
                                        contentColor = Color.White,
                                    ),
                                    contentPadding = PaddingValues(horizontal = 8.dp),
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Text("Remove")
                                }
                            }
                        }

                        HorizontalDivider()                                 // line on bottom
                    }
                }               
            }
        }
    }
}

/** Asks before something that can't simply be undone. */
@Composable
private fun ConfirmDialog(
    title: String,
    message: String,
    confirmLabel: String = "Remove",
    dismissLabel: String = "Cancel",
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,                                       // back button, or a tap outside
        title = { Text(title) },
        text = { Text(message) },
        confirmButton = {
            TextButton(
                onClick = onConfirm,
                colors = ButtonDefaults.textButtonColors(contentColor = RemoveRed),
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(dismissLabel) }
        },
    )
}

/** A new file in the app's cache for the camera to save into. Each logo has its own, so photos don't mix. */
private fun newCameraFileUri(context: Context, logoId: Long): Uri {
    val folder = File(context.cacheDir, "camera").apply { mkdirs() }
    val prefix = "logo_${logoId}_"
    folder.listFiles { file -> file.name.startsWith(prefix) }?.forEach { it.delete() }  // this logo's earlier photos
    // A new name each time, so the page never shows an earlier photo from its image cache
    val file = File(folder, "$prefix${System.currentTimeMillis()}.jpg")
    return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
}

/** A spinning circle in the middle of the space it is given. */
@Composable
private fun LoadingSpinner(modifier: Modifier = Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}
