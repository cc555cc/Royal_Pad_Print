package com.royalpadprint.mobile.ui.company_info

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import coil3.compose.AsyncImage
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.layout.Arrangement

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CompanyPage(onBack: () -> Unit, viewModel: CompanyViewModel = viewModel()) {
    Scaffold(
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
            LazyColumn (
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(24.dp),
            ){ //show the list of imprints//
                items(viewModel.logos) { logo ->
                    if (logo.type == "picture") {
                        AsyncImage(
                            model = viewModel.imageUrls[logo.id],
                            contentDescription = logo.name ?: "Logo",
                            contentScale = ContentScale.Fit,          // whole logo visible, not cropped
                            modifier = Modifier.size(120.dp),
                        )
                    } else {
                        Text(
                            text = logo.text ?: "",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                    Text("Plates: " + logo.plates.joinToString(", ") { it.plates.plateNumber })
                    if(!logo.description.isNullOrBlank()){
                        Text("Description: " + logo.description)
                    }
                }                
            }
        }
    }
}
