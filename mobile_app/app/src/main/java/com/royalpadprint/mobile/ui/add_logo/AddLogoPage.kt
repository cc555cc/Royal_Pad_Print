package com.royalpadprint.mobile.ui.add_logo

import android.content.ActivityNotFoundException
import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import coil3.compose.AsyncImage
import com.royalpadprint.mobile.data.NewImprint
import com.royalpadprint.mobile.ui.PlateNumberFields
import com.royalpadprint.mobile.ui.TextImprintSearch
import com.royalpadprint.mobile.ui.platesLabel
import java.io.File

// The phone version of the web interface's upload page (web_interface/src/component/uploader.jsx).
// On the web the two parts sit side by side; on a phone they are stacked:
// customer name and added imprints at the top, the "New imprint" form below, then Save.

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddLogoPage(viewModel: AddLogoViewModel = viewModel()) {
    val context = LocalContext.current

    // Where the camera saves its photo. rememberSaveable keeps it even if Android
    // closes the app in the background while the camera is open.
    var cameraUri by rememberSaveable { mutableStateOf<Uri?>(null) }

    // These open the system camera / photo picker and get the picture back
    val choosePhoto = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) viewModel.onImageChosen(uri)
    }
    val takePhoto = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { saved ->
        val uri = cameraUri
        if (saved && uri != null) viewModel.onImageChosen(uri)
    }

    Scaffold(
        topBar = {
            TopAppBar(title = { Text("Add new imprints") })
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .consumeWindowInsets(innerPadding)
                .imePadding()                         // keeps fields above the keyboard
                .verticalScroll(rememberScrollState()) // the page scrolls as imprints are added
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // ---- Customer and added imprints ----
            OutlinedTextField(
                value = viewModel.customerName,
                onValueChange = viewModel::onCustomerNameChange,
                label = { Text("Customer name") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )

            Text(
                "Added imprints (${viewModel.imprints.size})",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            if (viewModel.imprints.isEmpty()) {
                Text(
                    "No imprints yet. Use the form below to add logos or texts.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                viewModel.imprints.forEach { imprint ->
                    ImprintRow(imprint = imprint, onDelete = { viewModel.deleteImprint(imprint.key) })
                }
            }

            HorizontalDivider()

            // ---- New imprint form ----
            NewImprintForm(
                viewModel = viewModel,
                onTakePhoto = {
                    val uri = newCameraFileUri(context)
                    cameraUri = uri
                    try {
                        takePhoto.launch(uri)
                    } catch (e: ActivityNotFoundException) {
                        viewModel.onCameraUnavailable()
                    }
                },
                onChoosePhoto = {
                    choosePhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                },
            )

            HorizontalDivider()

            // ---- Save ----
            Button(
                onClick = viewModel::save,
                enabled = viewModel.canSave,
                modifier = Modifier.fillMaxWidth().height(64.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF00A7FF),
                    contentColor = Color.White,
                ),
            ) {
                Text(if (viewModel.isSaving) "Saving…" else "Save customer")
            }
            viewModel.statusMessage?.let { message ->
                Text(
                    message,
                    color = if (viewModel.statusIsError) MaterialTheme.colorScheme.error else Color(0xFF00862F),
                )
            }
        }
    }
}

/** The "New imprint" form: name, logo or text, plate number, description, and Add imprint. */
@Composable
private fun NewImprintForm(
    viewModel: AddLogoViewModel,
    onTakePhoto: () -> Unit,
    onChoosePhoto: () -> Unit,
) {
    // The existing text logo that will be used, if there is one
    val existing = if (viewModel.imprintType == "text") viewModel.existingText else null

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("New imprint", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

        OutlinedTextField(
            value = viewModel.imprintName,
            onValueChange = viewModel::onImprintNameChange,
            label = { Text("Imprint name (optional)") },
            singleLine = true,
            enabled = existing == null, // an existing text keeps its own name
            modifier = Modifier.fillMaxWidth(),
        )

        // Logo or Text
        Row(verticalAlignment = Alignment.CenterVertically) {
            RadioButton(
                selected = viewModel.imprintType == "picture",
                onClick = { viewModel.onImprintTypeChange("picture") },
            )
            Text("Logo")
            RadioButton(
                selected = viewModel.imprintType == "text",
                onClick = { viewModel.onImprintTypeChange("text") },
                modifier = Modifier.padding(start = 24.dp),
            )
            Text("Text")
        }

        if (viewModel.imprintType == "picture") {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedButton(onClick = onTakePhoto, modifier = Modifier.weight(1f)) { Text("Take photo") }
                OutlinedButton(onClick = onChoosePhoto, modifier = Modifier.weight(1f)) { Text("Choose photo") }
            }
            if (viewModel.isPreparingImage) {
                CircularProgressIndicator(modifier = Modifier.align(Alignment.CenterHorizontally))
            }
            viewModel.image?.let { image ->
                AsyncImage(
                    model = image.bytes,
                    contentDescription = "Chosen logo",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .size(200.dp)
                        .align(Alignment.CenterHorizontally),
                )
            }
        } else {
            TextImprintSearch(
                text = viewModel.imprintText,
                existing = viewModel.existingText,
                onChange = viewModel::onImprintTextChange,
            )
        }

        PlateNumberFields(
            plateNumbers = viewModel.plateNumbers,
            onChange = viewModel::onPlateNumbersChange,
            label = if (existing != null && existing.plateNumbers.isNotEmpty()) "Extra plate (optional)" else "Plate number",
        )

        OutlinedTextField(
            value = viewModel.description,
            onValueChange = viewModel::onDescriptionChange,
            label = { Text("Description (optional)") },
            placeholder = { Text("e.g. ink colour, size, anything to remember") },
            minLines = 3,
            modifier = Modifier.fillMaxWidth(),
        )

        viewModel.formError?.let { Text(it, color = MaterialTheme.colorScheme.error) }

        Button(
            onClick = viewModel::addImprint,
            enabled = viewModel.canAddImprint,
            modifier = Modifier.fillMaxWidth().height(56.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00CA1D),
                contentColor = Color.White,
            ),
        ) {
            Text("Add imprint")
        }
    }
}

/** One added imprint: small preview, name, type and plate, description, and Delete. */
@Composable
private fun ImprintRow(imprint: NewImprint, onDelete: () -> Unit) {
    OutlinedCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top,
        ) {
            if (imprint.type == "picture" && imprint.image != null) {
                AsyncImage(
                    model = imprint.image.bytes,
                    contentDescription = imprint.name.ifBlank { "Logo" },
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.size(80.dp),
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(80.dp)
                        .border(1.dp, MaterialTheme.colorScheme.outline)
                        .padding(4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(imprint.text.orEmpty(), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                }
            }

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(imprint.name.ifBlank { "(no name)" }, fontWeight = FontWeight.Bold)
                Text(
                    (if (imprint.type == "picture") "Logo" else "Text") + " · " + platesLabel(imprint.plateNumbers),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (imprint.description.isNotBlank()) {
                    Text(imprint.description, style = MaterialTheme.typography.bodySmall)
                }
            }

            TextButton(
                onClick = onDelete,
                colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
            ) {
                Text("Delete")
            }
        }
    }
}

/** A file in the app's cache for the camera to save into. FileProvider lets the camera app write to it. */
private fun newCameraFileUri(context: Context): Uri {
    val folder = File(context.cacheDir, "camera").apply { mkdirs() }
    val file = File(folder, "photo.jpg") // reused each time: the picture is copied out right after
    return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
}
