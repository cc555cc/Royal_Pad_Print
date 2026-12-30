package com.royalpadprint.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.royalpadprint.mobile.data.TextLogo
import com.royalpadprint.mobile.data.searchTextLogos
import com.royalpadprint.mobile.data.toUserMessage
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.delay

/**
 * The box for an imprint's text. Works like a search bar: suggests the texts that already exist.
 * Used by the Add page and the customer page.
 *
 * [existing] is the text logo that will be used, or null when a new one will be created.
 * [currentText] is the text the logo already has when it is being edited; it isn't searched for.
 */
@Composable
fun TextImprintSearch(
    text: String,
    existing: TextLogo?,
    onChange: (String, TextLogo?) -> Unit,
    label: String = "Text to print",
    currentText: String? = null,
    minLines: Int = 1,
    textStyle: TextStyle = MaterialTheme.typography.bodyLarge,
) {
    var suggestions by remember { mutableStateOf<List<TextLogo>>(emptyList()) }
    var searchedText by remember { mutableStateOf("") } // what the last finished search was for
    var isSearching by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val latestOnChange by rememberUpdatedState(onChange)

    // Starts again whenever the text changes, which also cancels the search for the previous letters
    LaunchedEffect(text) {
        val typed = text.trim()
        error = null
        if (typed.isEmpty() || typed.equals(currentText, ignoreCase = true) || existing?.text == text) {
            suggestions = emptyList()
            return@LaunchedEffect
        }
        delay(300) // wait until typing pauses
        isSearching = true
        try {
            val found = searchTextLogos(typed)
            // Typing the whole text is the same as picking it from the list
            val same = found.find { it.text.equals(typed, ignoreCase = true) }
            if (same != null) latestOnChange(text, same)
            suggestions = found.filter { it != same }.take(8)
            searchedText = typed
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            suggestions = emptyList()
            error = "Couldn't search the existing texts: ${e.toUserMessage()}"
        } finally {
            isSearching = false
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(
            value = text,
            onValueChange = { onChange(it, null) },
            label = { Text(label) },
            placeholder = { Text("e.g. Edmonton") },
            singleLine = minLines == 1,
            minLines = minLines,
            textStyle = textStyle,
            trailingIcon = {
                if (isSearching) CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
            },
            modifier = Modifier.fillMaxWidth(),
        )

        if (existing != null) {
            Text(
                "\"${existing.text}\" already exists and will be used. " + platesLabel(existing.plateNumbers),
                color = Color(0xFF00862F),
            )
        } else if (text.isNotBlank() && searchedText == text.trim()) {
            Text(
                "\"${text.trim()}\" will be added as a new text.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }

        if (suggestions.isNotEmpty()) {
            OutlinedCard(modifier = Modifier.fillMaxWidth()) {
                suggestions.forEachIndexed { index, logo ->
                    if (index > 0) HorizontalDivider()
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                suggestions = emptyList()
                                onChange(logo.text, logo)
                            }
                            .padding(12.dp),
                    ) {
                        Text(logo.text, fontWeight = FontWeight.Bold)
                        Text(
                            platesLabel(logo.plateNumbers),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

fun platesLabel(numbers: List<String>): String = when (numbers.size) {
    0 -> "No plate yet"
    1 -> "Plate ${numbers.first()}"
    else -> "Plates " + numbers.joinToString(", ")
}
