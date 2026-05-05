package com.mealnight.tabletepos

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import androidx.work.*

import java.util.concurrent.TimeUnit

class KioskLauncher : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Schedule updater
        try {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val periodic = PeriodicWorkRequestBuilder<UpdateWorker>(24, TimeUnit.HOURS)
                .setConstraints(constraints)
                .addTag(UpdateWorker.WORK_TAG)
                .build()

            WorkManager.getInstance(applicationContext).enqueueUniquePeriodicWork(
                UpdateWorker.UNIQUE_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                periodic
            )

            val once = OneTimeWorkRequestBuilder<UpdateWorker>()
                .setConstraints(constraints)
                .addTag(UpdateWorker.WORK_TAG)
                .build()
            WorkManager.getInstance(applicationContext).enqueue(once)
        } catch (e: Exception) {
            Log.e("KioskLauncher", "Failed to schedule updater", e)
        }

        // Launch RN app
        try {
            val launch = packageManager.getLaunchIntentForPackage(packageName)
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                startActivity(launch)
            }
        } catch (e: Exception) {
            Log.e("KioskLauncher", "Failed to start app", e)
        } finally {
            finish()
        }
    }
}
