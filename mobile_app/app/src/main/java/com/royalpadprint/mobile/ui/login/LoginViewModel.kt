package com.royalpadprint.mobile.ui.login

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.royalpadprint.mobile.data.Supabase
import com.royalpadprint.mobile.data.toUserMessage
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.exception.AuthRestException
import io.github.jan.supabase.auth.providers.builtin.Email
import kotlinx.coroutines.launch

class LoginViewModel : ViewModel() {

    var email by mutableStateOf("")
        private set
    var password by mutableStateOf("")
        private set
    var isLoggingIn by mutableStateOf(false)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set

    fun onEmailChange(value: String) {
        email = value
        errorMessage = null
    }

    fun onPasswordChange(value: String) {
        password = value
        errorMessage = null
    }

    fun logIn() {
        if (isLoggingIn) return
        if (email.isBlank() || password.isEmpty()) {
            errorMessage = "Enter your email and password."
            return
        }

        isLoggingIn = true
        errorMessage = null
        viewModelScope.launch {
            try {
                Supabase.client.auth.signInWith(Email) {
                    email = this@LoginViewModel.email.trim()
                    password = this@LoginViewModel.password
                }
                // Nothing else to do: AppRoot sees the new session and opens the app.
            } catch (e: AuthRestException) {
                errorMessage = if (e.error == "invalid_credentials") {
                    "Wrong email or password."
                } else {
                    "Login failed: ${e.toUserMessage()}"
                }
            } catch (e: Exception) {
                errorMessage = "Login failed: ${e.toUserMessage()}"
            } finally {
                isLoggingIn = false
            }
        }
    }
}
