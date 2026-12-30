package com.royalpadprint.mobile.ui.home

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.royalpadprint.mobile.R
import androidx.compose.ui.text.font.FontWeight

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(onSearchClick: () -> Unit, onAddClick: () -> Unit, viewModel: HomeViewModel = viewModel(), onUpdateClick: () -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("") },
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
            Image(
                painter = painterResource(R.drawable.home_logo), // res/drawable/home_logo.gif
                contentDescription = "Royal Pad Print logo",
                contentScale = ContentScale.Fit,
                modifier = Modifier.size(360.dp),
            )
            Button(onClick = onSearchClick, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors = ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00A7FF),
                contentColor = Color.White
            )){
                Text(
                    text = "Search",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
            Button(onClick = onAddClick, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors=ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00CA1D),
                contentColor = Color.White
            )){
                Text(
                    text = "Add new imprints",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
            Button(onClick = onUpdateClick, modifier= Modifier.fillMaxWidth(0.8f).height(64.dp), colors=ButtonDefaults.buttonColors(
                containerColor = Color(0xFF00CA1D),
                contentColor = Color.White
            )){
                Text(
                    text = "Update imprints",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }
}
