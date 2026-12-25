package com.royalpadprint.mobile.data

import com.royalpadprint.mobile.BuildConfig
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.exceptions.HttpRequestException
import io.github.jan.supabase.exceptions.RestException
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.storage.Storage

/**
 * The one Supabase connection the whole app shares.
 *
 * The URL and public key come from local.properties (see app/build.gradle.kts).
 * The login session is saved on the phone automatically, so staff stay logged in.
 */
object Supabase {

    /** False when supabase.url / supabase.key are missing from local.properties. */
    val isConfigured: Boolean =
        BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_KEY.isNotBlank()

    val client: SupabaseClient by lazy {
        createSupabaseClient(
            supabaseUrl = BuildConfig.SUPABASE_URL,
            supabaseKey = BuildConfig.SUPABASE_KEY,
        ) {
            install(Auth)
            install(Postgrest)
            install(Storage) // picture files in the "logos" bucket
        }
    }
}

/** Turns a Supabase error into a short message staff can understand. */
fun Throwable.toUserMessage(): String = when (this) {
    is HttpRequestException ->
        "Can't reach the database. Check the phone's internet connection and try again."
    is RestException -> description ?: error
    else -> message ?: "Something went wrong."
}
