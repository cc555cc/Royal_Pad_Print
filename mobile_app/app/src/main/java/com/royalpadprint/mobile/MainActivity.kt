package com.royalpadprint.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.royalpadprint.mobile.ui.AppRoot
import com.royalpadprint.mobile.ui.theme.RoyalPadPrintTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            RoyalPadPrintTheme {
                AppRoot()
            }
        }
    }
}
