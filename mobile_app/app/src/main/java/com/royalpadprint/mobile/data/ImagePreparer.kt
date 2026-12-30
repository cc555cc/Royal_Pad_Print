package com.royalpadprint.mobile.data

import android.content.ContentResolver
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import androidx.annotation.RequiresApi
import io.ktor.http.ContentType
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlin.math.max
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// Phone photos are big (often 3–8 MB). Before uploading, the picture is shrunk so its
// longest side is at most MAX_SIDE pixels and compressed, so it stays well under the
// storage bucket's size limit. See "Preparing photos" in docs/mobile-app-plan.md.

private const val MAX_SIDE = 1000
private const val JPEG_QUALITY = 85

/**
 * Reads the picture at [uri] (from the camera or the photo picker) and returns it ready to upload.
 * PNG files stay PNG, so a logo with a see-through background keeps it. Everything else becomes JPEG.
 */
suspend fun prepareLogoImage(context: Context, uri: Uri): PreparedImage = withContext(Dispatchers.IO) {
    val resolver = context.contentResolver
    val isPng = resolver.getType(uri) == "image/png"

    val bitmap = if (Build.VERSION.SDK_INT >= 28) decodeWithImageDecoder(resolver, uri) else decodeWithBitmapFactory(resolver, uri)

    val out = ByteArrayOutputStream()
    if (isPng) {
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
    } else {
        bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
    }
    bitmap.recycle()

    if (isPng) PreparedImage(out.toByteArray(), "png", ContentType.Image.PNG)
    else PreparedImage(out.toByteArray(), "jpg", ContentType.Image.JPEG)
}

/** How much to shrink a picture of this size (1 = keep as is). */
private fun scaleFor(width: Int, height: Int): Float {
    val longest = max(width, height)
    return if (longest > MAX_SIDE) MAX_SIDE.toFloat() / longest else 1f
}

/** Android 9 and newer: decodes at the smaller size directly, and turns photos the right way up. */
@RequiresApi(28)
private fun decodeWithImageDecoder(resolver: ContentResolver, uri: Uri): Bitmap {
    val source = ImageDecoder.createSource(resolver, uri)
    return ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
        val scale = scaleFor(info.size.width, info.size.height)
        if (scale < 1f) {
            decoder.setTargetSize(
                (info.size.width * scale).roundToInt().coerceAtLeast(1),
                (info.size.height * scale).roundToInt().coerceAtLeast(1),
            )
        }
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE // so the bitmap can be compressed afterwards
    }
}

/** Android 7 and 8: the older way. Shrinks and rotates by hand. */
private fun decodeWithBitmapFactory(resolver: ContentResolver, uri: Uri): Bitmap {
    // 1. Read only the size, so a huge photo is never fully loaded into memory
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IOException("That file isn't a picture the app can read.")

    // 2. Load it roughly shrunk (by halves), then shrink to the exact size
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    var bitmap = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        ?: throw IOException("That file isn't a picture the app can read.")

    val scale = scaleFor(bitmap.width, bitmap.height)
    if (scale < 1f) {
        val scaled = Bitmap.createScaledBitmap(
            bitmap,
            (bitmap.width * scale).roundToInt().coerceAtLeast(1),
            (bitmap.height * scale).roundToInt().coerceAtLeast(1),
            true,
        )
        if (scaled !== bitmap) bitmap.recycle()
        bitmap = scaled
    }

    // 3. Cameras often save photos sideways with a note saying which way is up. Apply it.
    val degrees = runCatching {
        resolver.openInputStream(uri)?.use { stream ->
            when (ExifInterface(stream).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                else -> 0f
            }
        }
    }.getOrNull() ?: 0f

    if (degrees != 0f) {
        val matrix = Matrix().apply { postRotate(degrees) }
        val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
        if (rotated !== bitmap) bitmap.recycle()
        bitmap = rotated
    }
    return bitmap
}
