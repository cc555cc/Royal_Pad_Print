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

    private var searchJob: Job? = null

    fun onQueryChange(value: String) {
        query = value
        searchJob?.cancel() // drop the search for the previous letters
        searchJob = viewModelScope.launch {
            delay(300) // wait until typing pauses
            search(value.trim())
        }
    }

    private suspend fun search(text: String) {
        if (text.isEmpty()) { results = emptyList(); return }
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
        } catch (e: CancellationException) {
            throw e // a newer search replaced this one: not an error
        } catch (e: Exception) {
            errorMessage = e.toUserMessage()
        } finally {
            isLoading = false
        }
    }
}
