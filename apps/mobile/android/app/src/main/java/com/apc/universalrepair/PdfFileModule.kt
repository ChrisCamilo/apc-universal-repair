package com.apc.universalrepair

import android.content.ClipData
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import java.io.File

/** Lets the app the user picks in the share sheet read the PDF shared, and nothing else of the app's. */
class PdfFileProvider : FileProvider()

/**
 * Writes A4 PDFs and hands them to the share sheet (see src/features/inventory/transfer/pdfFile.ts, as
 * NativeModules.PdfFile), with Android's own PdfDocument and the fonts the app carries. JavaScript lays the pages out:
 * it asks how many lines each text takes, then gives the boxes and the texts of each page, in px at 96 dpi, as a web
 * page is measured, and the same wrapping draws them. A character the font doesn't have comes from the phone's fonts.
 * The file stays in the app's cache, out of reach of other apps but the one picked in the share sheet, until the next.
 */
class PdfFileModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = NAME

  /**
   * Measures texts as they are drawn.
   * @param texts Each { text, font, size, width }, the width it wraps at.
   * @param promise Resolved with each one's { lines, width }, the width of its longest line.
   */
  @ReactMethod
  fun measure(texts: ReadableArray, promise: Promise) =
    inBackground(promise) {
      val fonts = Fonts()
      Arguments.createArray().apply {
        for (index in 0 until texts.size()) {
          val layout = wrapped(texts.getMap(index)!!, fonts)
          pushMap(
            Arguments.createMap().apply {
              putInt("lines", layout.lineCount)
              putDouble("width", (0 until layout.lineCount).maxOf { layout.getLineWidth(it) }.toDouble())
            },
          )
        }
      }
    }

  /**
   * Writes a PDF and opens the share sheet with it, to print, save or send.
   * @param name The file's name, e.g. "cartoes-estoque-2026-12-15.pdf".
   * @param pages Each page's marks, in the order they are drawn: a box, { x, y, width, height, radius, color }, or a
   *   text, which has a "text" too: { text, font, size, bold, x, y, width, lineHeight, align, color }.
   * @param promise Resolved once the share sheet opens, or rejected when the file couldn't be written.
   */
  @ReactMethod
  fun share(name: String, pages: ReadableArray, promise: Promise) =
    inBackground(promise) {
      val folder = File(context.cacheDir, FOLDER)
      folder.deleteRecursively()
      folder.mkdirs()
      val file = File(folder, name)
      val document = PdfDocument()
      try {
        val fonts = Fonts()
        for (index in 0 until pages.size()) {
          val page = document.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, index + 1).create())
          page.canvas.scale(POINTS_PER_PX, POINTS_PER_PX)
          val marks = pages.getArray(index)!!
          for (mark in 0 until marks.size()) {
            draw(page.canvas, marks.getMap(mark)!!, fonts)
          }
          document.finishPage(page)
        }
        file.outputStream().use { document.writeTo(it) }
      } finally {
        document.close()
      }
      val uri = FileProvider.getUriForFile(context, "${context.packageName}.pdf", file)
      val send =
        Intent(Intent.ACTION_SEND)
          .setType("application/pdf")
          .putExtra(Intent.EXTRA_STREAM, uri)
          .putExtra(Intent.EXTRA_SUBJECT, name)
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      send.clipData = ClipData.newRawUri(name, uri)
      context.startActivity(Intent.createChooser(send, name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      null
    }

  /**
   * Draws a box, or a text wrapped at its width, each line centered in its line height as a browser does.
   * @param canvas The page.
   * @param mark The box or the text.
   * @param fonts The app's fonts.
   */
  private fun draw(canvas: Canvas, mark: ReadableMap, fonts: Fonts) {
    val x = mark.getDouble("x").toFloat()
    val y = mark.getDouble("y").toFloat()
    val width = mark.getDouble("width").toFloat()
    if (!mark.hasKey("text")) {
      val paint = Paint(Paint.ANTI_ALIAS_FLAG)
      paint.color = mark.getInt("color")
      val radius = mark.getDouble("radius").toFloat()
      canvas.drawRoundRect(x, y, x + width, y + mark.getDouble("height").toFloat(), radius, radius, paint)
      return
    }
    val layout = wrapped(mark, fonts)
    val paint = layout.paint
    paint.color = mark.getInt("color")
    val lineHeight = mark.getDouble("lineHeight").toFloat()
    val metrics = paint.fontMetrics
    val baseline = (lineHeight - (metrics.descent - metrics.ascent)) / 2 - metrics.ascent
    for (line in 0 until layout.lineCount) {
      val room = width - layout.getLineWidth(line)
      val start =
        when (mark.getString("align")) {
          "right" -> room
          "center" -> room / 2
          else -> 0f
        }
      canvas.drawText(layout.text, layout.getLineStart(line), layout.getLineVisibleEnd(line), x + start, y + line * lineHeight + baseline, paint)
    }
  }

  /**
   * Wraps a text at its width, between words, or inside one longer than the line.
   * @param text The text, with its font, size and width.
   * @param fonts The app's fonts.
   * @return The text in lines.
   */
  private fun wrapped(text: ReadableMap, fonts: Fonts): StaticLayout {
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.LINEAR_TEXT_FLAG)
    paint.typeface = fonts.of(text.getString("font")!!)
    paint.textSize = text.getDouble("size").toFloat()
    paint.isFakeBoldText = text.hasKey("bold") && text.getBoolean("bold")
    val value = text.getString("text")!!
    return StaticLayout.Builder.obtain(value, 0, value.length, paint, text.getDouble("width").toInt()).build()
  }

  /**
   * Runs a job off JavaScript's thread and settles its promise.
   * @param promise Resolved with what the job returns, or rejected when it fails.
   * @param job The job.
   */
  private fun inBackground(promise: Promise, job: () -> Any?) {
    Thread {
      try {
        promise.resolve(job())
      } catch (error: Exception) {
        promise.reject("pdf_file", error)
      }
    }.start()
  }

  /** The app's fonts, by their file's name, each read once. */
  private inner class Fonts {
    private val read = mutableMapOf<String, Typeface>()

    /**
     * Finds a font.
     * @param name Its file's name, e.g. "Barlow-SemiBold".
     * @return The font.
     */
    fun of(name: String) = read.getOrPut(name) { Typeface.createFromAsset(context.assets, "fonts/$name.ttf") }
  }

  companion object {
    /** The name JavaScript reaches the module by, as NativeModules.PdfFile. */
    const val NAME = "PdfFile"

    /** The cache's folder the PDF being shared is in (see res/xml/pdf_files.xml). */
    private const val FOLDER = "pdf"
    /** A4's size in points, 72 to the inch. */
    private const val PAGE_WIDTH = 595
    private const val PAGE_HEIGHT = 842
    /** A px, 96 to the inch, in points. */
    private const val POINTS_PER_PX = 0.75f
  }
}
