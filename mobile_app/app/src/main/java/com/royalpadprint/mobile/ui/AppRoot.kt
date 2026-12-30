package com.royalpadprint.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.royalpadprint.mobile.data.Supabase
import com.royalpadprint.mobile.ui.add_logo.AddLogoPage
import com.royalpadprint.mobile.ui.company_info.CompanyPage
import com.royalpadprint.mobile.ui.home.HomeScreen
import com.royalpadprint.mobile.ui.login.LoginScreen
import com.royalpadprint.mobile.ui.search_page.SearchPage
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.status.SessionStatus
import kotlinx.serialization.Serializable

// Screens of the logged-in app. More are added here as they are built (customer page, logo detail, ...).
@Serializable
object HomeRoute

@Serializable
object AddLogoRoute

// editMode = true when opened from "Update imprints": the company page then shows Edit buttons.
@Serializable
data class SearchRoute(val editMode: Boolean = false)

// A data class (not object) because it carries which customer to show.
@Serializable
data class CompanyRoute(val customerId: Long, val customerName: String, val editMode: Boolean = false)

/**
 * Shows the login screen or the app, depending on whether staff are logged in.
 * Like App.jsx in the web interface, this follows Supabase's login state, so logging in
 * or out switches screens automatically.
 */
@Composable
fun AppRoot() {
    Surface(modifier = Modifier.fillMaxSize()) {
        if (!Supabase.isConfigured) {
            CenteredMessage(
                "Supabase settings are missing. Add supabase.url and supabase.key to " +
                    "mobile_app/local.properties, then rebuild the app."
            )
            return@Surface
        }

        val status by Supabase.client.auth.sessionStatus.collectAsStateWithLifecycle()

        when (status) {
            is SessionStatus.Initializing -> Box(Modifier.fillMaxSize(), Alignment.Center) {
                CircularProgressIndicator()
            }
            is SessionStatus.NotAuthenticated -> LoginScreen()
            // RefreshFailure: still logged in, but the session couldn't be refreshed
            // (usually no internet). Show the app; its screens show connection errors.
            is SessionStatus.Authenticated, is SessionStatus.RefreshFailure -> LoggedInApp()
        }
    }
}

@Composable
private fun LoggedInApp() {
    val navController = rememberNavController()
    NavHost(navController = navController, startDestination = HomeRoute) {
        composable<HomeRoute> { 
            HomeScreen(
                onSearchClick = { navController.navigate(SearchRoute(editMode=false)) },
                onAddClick = { navController.navigate(AddLogoRoute) },
                onUpdateClick = { navController.navigate(SearchRoute(editMode=true)) },
            )
        }
        composable<SearchRoute> { backStackEntry ->
            val route = backStackEntry.toRoute<SearchRoute>()      // read the flag
            SearchPage(
                onBack = { navController.popBackStack() },
                onCustomerClick = { navController.navigate(CompanyRoute(it.id, it.name, route.editMode)) },
            )
        }
        composable<CompanyRoute>{
            CompanyPage(onBack = {navController.popBackStack() })
        }
        composable<AddLogoRoute> {
            AddLogoPage()
        }
    }
}

@Composable
private fun CenteredMessage(text: String) {
    Box(Modifier.fillMaxSize().padding(24.dp), Alignment.Center) {
        Text(text)
    }
}
