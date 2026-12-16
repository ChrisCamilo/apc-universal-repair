package com.apc.universalrepair

import android.util.Base64
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Hands the stock's spreadsheet to the share sheet (see src/features/inventory/transfer/spreadsheetFile.ts, as
 * NativeModules.SpreadsheetFile). JavaScript makes the whole file and gives it in base64; here it is only written and
 * shared (see [shareFile]).
 */
class SpreadsheetFileModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = NAME

  /**
   * Writes the spreadsheet and opens the share sheet with it, to open, save or send.
   * @param name The file's name, e.g. "estoque-2026-12-16.xlsx".
   * @param base64 The file's bytes.
   * @param promise Resolved once the share sheet opens, or rejected when the file couldn't be written.
   */
  @ReactMethod
  fun share(name: String, base64: String, promise: Promise) {
    Thread {
      try {
        shareFile(context, name, TYPE) { it.write(Base64.decode(base64, Base64.DEFAULT)) }
        promise.resolve(null)
      } catch (error: Exception) {
        promise.reject("spreadsheet_file", error)
      }
    }.start()
  }

  companion object {
    /** The name JavaScript reaches the module by, as NativeModules.SpreadsheetFile. */
    const val NAME = "SpreadsheetFile"

    /** What an .xlsx file is. */
    private const val TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  }
}
