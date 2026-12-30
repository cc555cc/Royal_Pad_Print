package com.royalpadprint.mobile.ui.search_page

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.royalpadprint.mobile.data.Supabase
import com.royalpadprint.mobile.data.toUserMessage
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.query.Order
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable

@Serializable
data class Customer(val id: Long, val name: String) // shape of a customer

class SearchViewModel : ViewModel() {
    var query by mutableStateOf("")
        private set
    var results by mutableStateOf<List<Customer>>(emptyList())
        private set
    var isLoading by mutableStateOf(false)
        private set
    var errorMessage by mutableStateOf<String?>(null)
        private set

    // What the last finished search was for, so "no customers found" never shows before the search is done
    var searchedText by mutableStateOf("")
        private set

    private var searchJob: Job? = null

    fun onQueryChange(value: String) {
        query = value
        searchJob?.cancel() // drop the search for the previous letters
        searchJob = viewModelScope.launch {
            delay(300) // wait until typing pauses
            search(value.trim())
        }
    }

    /** Searches again without waiting: after an error, or on coming back, as a customer may have been renamed. */
    fun refresh() {
        if (query.isBlank()) return
        searchJob?.cancel()
        searchJob = viewModelScope.launch { search(query.trim()) }
    }

    private suspend fun search(text: String) {
        if (text.isEmpty()) {
            results = emptyList()
            errorMessage = null
            searchedText = ""
            return
        }
        isLoading = true
        errorMessage = null
        try {
            results = Supabase.client.from("customers")
                .select(Columns.list("id", "name")) {
                    filter { ilike("name", "%$text%") } // contains, ignoring upper/lower case
                    order("name", Order.ASCENDING)
                    limit(50)
                }
                .decodeList<Customer>()
            searchedText = text
        } catch (e: CancellationException) {
            throw e // a newer search replaced this one: not an error
        } catch (e: Exception) {
            results = emptyList() // they were for an earlier search
            errorMessage = e.toUserMessage()
        } finally {
            isLoading = false
        }
    }
}
