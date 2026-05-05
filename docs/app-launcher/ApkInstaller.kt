package com.mealnight.tabletepos

import android.app.DownloadManager
import android.content.*
import android.net.Uri
import android.os.Environment
import android.provider.Settings
import android.util.Log
import java.security.MessageDigest

object ApkInstaller {

    fun downloadAndPromptInstall(ctx: Context, apkUrl: String, fileName: String, sha256Hex: String?) {
        val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val uri = Uri.parse(apkUrl)

        val req = DownloadManager.Request(uri)
            .setTitle(fileName)
            .setDescription("Downloading update…")
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(true)

        val downloadId = dm.enqueue(req)

        val rx = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                val doneId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
                if (doneId != downloadId) return

                try { ctx.unregisterReceiver(this) } catch (_: Exception) {}

                val fileUri = dm.getUriForDownloadedFile(downloadId) ?: run {
                    Log.e("ApkInstaller", "No URI for downloaded APK")
                    return
                }

                // Optional integrity check
                if (!sha256Hex.isNullOrBlank()) {
                    try {
                        if (!verifySha256(ctx, fileUri, sha256Hex)) {
                            Log.e("ApkInstaller", "SHA256 mismatch; aborting install")
                            return
                        }
                    } catch (e: Exception) {
                        Log.e("ApkInstaller", "SHA256 check failed", e)
                        return
                    }
                }

                // Ensure we can install unknown sources
                if (!ctx.packageManager.canRequestPackageInstalls()) {
                    val permIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                        data = Uri.parse("package:${ctx.packageName}")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(permIntent)
                    return
                }

                // Launch the system package installer (use ACTION_VIEW first, then fallback)
                try {
                    // Primary
                    val install = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(fileUri, "application/vnd.android.package-archive")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(install)
                } catch (e: ActivityNotFoundException) {
                    try {
                        // Fallback
                        val install2 = Intent(Intent.ACTION_INSTALL_PACKAGE).apply {
                            data = fileUri
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                            putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true)
                        }
                        ctx.startActivity(install2)
                    } catch (e2: Exception) {
                        Log.e("ApkInstaller", "No activity to handle APK install", e2)
                    }
                }
            }
        }

        ctx.registerReceiver(rx, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE))
    }

    private fun verifySha256(ctx: Context, uri: Uri, expectedHex: String): Boolean {
        val md = MessageDigest.getInstance("SHA-256")
        ctx.contentResolver.openInputStream(uri)?.use { input ->
            val buf = ByteArray(8 * 1024)
            while (true) {
                val r = input.read(buf)
                if (r <= 0) break
                md.update(buf, 0, r)
            }
        }
        val actual = md.digest().joinToString("") { "%02x".format(it) }
        return actual.equals(expectedHex.trim(), ignoreCase = true)
    }
}
