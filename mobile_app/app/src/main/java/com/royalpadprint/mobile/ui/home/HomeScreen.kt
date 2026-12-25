package com.royalpadprint.mobile.ui.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(onSearchClick: () -> Unit, viewModel: HomeViewModel = viewModel()) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Royal Pad Print") },
                actions = {
                    TextButton(onClick = viewModel::logOut) { Text("Log out") }
                },
            )
        },
    ) { innerPadding ->
        // Home page content goes here. innerPadding keeps it below the top bar.
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically)
        ) {
            Button(onClick = onSearchClick, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors = ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00A7FF),
                contentColor = Color.White
            )){
                Text("Search")
            }
            Button(onClick = {}, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors=ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00CA1D),
                contentColor = Color.White
            )){
                Text("Add new imprints")
            }
            Button(onClick = {}, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors=ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00CA1D),
                contentColor = Color.White
            )){
                Text("Update imprints")
            }
        }
    }
}
