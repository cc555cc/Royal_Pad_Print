package com.royalpadprint.mobile.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/** One box per plate, with a button to add another. Used by the Add page and the customer page. */
@Composable
fun PlateNumberFields(
    plateNumbers: List<String>,
    onChange: (List<String>) -> Unit,
    label: String = "Plate number",
) {
    val boxes = plateNumbers.ifEmpty { listOf("") } // always show at least one box

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        boxes.forEachIndexed { index, number ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = number,
                    onValueChange = { typed -> onChange(boxes.mapIndexed { i, old -> if (i == index) typed else old }) },
                    label = { Text(if (boxes.size > 1) "$label ${index + 1}" else label) },
                    placeholder = { Text("e.g. ABC123") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                if (boxes.size > 1) {
                    TextButton(onClick = { onChange(boxes.filterIndexed { i, _ -> i != index }) }) { Text("Remove") }
                }
            }
        }
        TextButton(
            onClick = { onChange(boxes + "") },
            enabled = boxes.last().isNotBlank(), // fill in the last box before adding another
        ) {
            Text("+ Add another plate")
        }
    }
}

/** The plate numbers ready to save: no spaces around them, no empty boxes, no repeats. */
fun List<String>.cleanPlateNumbers(): List<String> = map { it.trim() }.filter { it.isNotEmpty() }.distinct()
