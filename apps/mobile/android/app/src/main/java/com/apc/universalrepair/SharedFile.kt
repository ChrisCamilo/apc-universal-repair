package com.apc.universalrepair

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import java.io.File
import java.io.OutputStream

/** The cache's folder the file being shared is in (see res/xml/shared_files.xml). */
private const val FOLDER = "shared"

/** Lets the app the user picks in the share sheet read the file shared, and nothing else of the app's. */
class SharedFileProvider : FileProvider()

/**
 * Writes a file and opens the share sheet with it. The file stays in the app's cache, out of reach of other apps but
 * the one picked in the share sheet, until the next one shared.
 * @param context The app.
 * @param name The file's name, e.g. "cartoes-estoque-2026-12-15.pdf".
 * @param type What it is, e.g. "application/pdf", which picks the apps offered.
 * @param write Writes its content.
 */
fun shareFile(context: Context, name: String, type: String, write: (OutputStream) -> Unit) {
  val folder = File(context.cacheDir, FOLDER)
  folder.deleteRecursively()
  folder.mkdirs()
  val file = File(folder, name)
  file.outputStream().use(write)
  val uri = FileProvider.getUriForFile(context, "${context.packageName}.shared", file)
  val send =
    Intent(Intent.ACTION_SEND)
      .setType(type)
      .putExtra(Intent.EXTRA_STREAM, uri)
      .putExtra(Intent.EXTRA_SUBJECT, name)
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  send.clipData = ClipData.newRawUri(name, uri)
  context.startActivity(Intent.createChooser(send, name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
