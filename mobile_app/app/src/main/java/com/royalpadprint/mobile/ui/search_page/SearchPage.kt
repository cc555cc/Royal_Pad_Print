package com.royalpadprint.mobile.ui.search_page

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SearchPage(
    onBack: () -> Unit,
    onCustomerClick: (Customer) -> Unit,
    viewModel: SearchViewModel = viewModel(),
) {
    // Used to put the cursor in the search bar (and open the keyboard) when the page opens.
    val focusRequester = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        focusRequester.requestFocus()
        viewModel.refresh() // on coming back from a customer, whose name may have changed
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Search") },
            )
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
        ) {
            OutlinedTextField(
                value = viewModel.query,
                onValueChange = viewModel::onQueryChange,
                placeholder = { Text("Search by company name") },
                singleLine = true,
                trailingIcon = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        // Spinner, only shown while searching
                        if (viewModel.isLoading) {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        }
                        // Clear button, only shown when something is typed
                        if (viewModel.query.isNotEmpty()) {
                            TextButton(onClick = { viewModel.onQueryChange("") }) { Text("Clear") }
                        }
                    }
                },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester),
            )
            val typed = viewModel.query.trim()
            val error = viewModel.errorMessage
            if (error != null) {
                Text(
                    "Search failed: $error",
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(top = 16.dp),
                )
                TextButton(onClick = viewModel::refresh, enabled = !viewModel.isLoading) { Text("Try again") }
            } else if (typed.isNotEmpty() && viewModel.searchedText == typed && viewModel.results.isEmpty()) {
                Text(
                    "No customers found for \"$typed\". Check the spelling or type fewer letters.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 16.dp),
                )
            }

            LazyColumn(
                contentPadding = PaddingValues(vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) { //show the list that match the typed queries//
                items(viewModel.results) { customer ->
                    OutlinedCard(
                        onClick = { onCustomerClick(customer) },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 80.dp)
                                .padding(horizontal = 20.dp, vertical = 16.dp),
                            contentAlignment = Alignment.CenterStart,
                        ) {
                            Text(customer.name, style = MaterialTheme.typography.titleLarge)
                        }
                    }
                }
            }
        }
    }
}
