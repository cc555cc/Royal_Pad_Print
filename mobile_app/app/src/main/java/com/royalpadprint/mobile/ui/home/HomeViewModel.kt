package com.royalpadprint.mobile.ui.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.royalpadprint.mobile.data.Supabase
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.launch

class HomeViewModel : ViewModel() {

    fun logOut() {
        viewModelScope.launch {
            try {
                Supabase.client.auth.signOut()
            } catch (e: Exception) {
                // No connection: still log out on this phone.
                Supabase.client.auth.clearSession()
            }
            // AppRoot sees the session end and shows the login screen.
        }
    }
}
