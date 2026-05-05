package com.mealnight.tabletepos

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class UpdateWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {

    companion object {
        const val MANIFEST_URL = "https://mealnight.com/public/tablet/manifest.json"
        const val WORK_TAG = "MN-Tablet-UpdateWork"
        const val UNIQUE_NAME = "MN-Tablet-UpdateCheck"
        private const val CONNECT_MS = 15000
        private const val READ_MS = 20000
    }

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        try {
            val json = httpGet(MANIFEST_URL)
            val manifest = JSONObject(json)
            val latest = manifest.getInt("latestVersionCode")
            val current = BuildConfig.VERSION_CODE

            Log.i("UpdateWorker", "current=$current, latest=$latest")

            if (latest > current) {
                val apkUrl = manifest.getString("apkUrl")
                val sha = manifest.optString("sha256", "")
                ApkInstaller.downloadAndPromptInstall(applicationContext, apkUrl, "MealNightEposTablet-v$latest.apk", sha)
            }

            Result.success()
        } catch (e: Exception) {
            Log.e("UpdateWorker", "Update check failed", e)
            Result.retry()
        }
    }

    private fun httpGet(urlStr: String): String {
        val url = URL(urlStr)
        val conn = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = CONNECT_MS
            readTimeout = READ_MS
            requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "MealNightEposTablet/1 WorkManager")
        }
        conn.inputStream.use { stream ->
            return BufferedReader(InputStreamReader(stream)).readText()
        }
    }
}
