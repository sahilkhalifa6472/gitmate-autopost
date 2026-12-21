package site.gitmate.dashboard

import android.Manifest
import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ForegroundInfo
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf

/**
 * Target of Android's Share menu ("git.mate"). Theme.NoDisplay: no window is ever drawn, so the
 * user stays in Instagram (or wherever they shared from). The link goes to ShareWorker and we
 * finish() inside onCreate, before onResume (required for Theme.NoDisplay).
 */
class ShareActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val text = listOfNotNull(intent?.getStringExtra(Intent.EXTRA_TEXT), intent?.getStringExtra(Intent.EXTRA_SUBJECT)).joinToString(" ")
        val url = shareUrl(text)
        if (url == null) {
            ShareNotify.show(this, ShareNotify.State.ERROR, "No link found in what you shared")
        } else {
            ShareNotify.show(this, ShareNotify.State.WORKING, url)
            val req = OneTimeWorkRequestBuilder<ShareWorker>()
                .setInputData(workDataOf("url" to url))
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .build()
            WorkManager.getInstance(applicationContext).enqueue(req)
        }
        finish()
        @Suppress("DEPRECATION") overridePendingTransition(0, 0)
    }
}

/** Sends the shared link to /api/ideas and updates the same notification with the result. */
class ShareWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val url = inputData.getString("url") ?: return Result.failure()
        Api.init(applicationContext)
        if (!Api.loggedIn) { ShareNotify.show(applicationContext, ShareNotify.State.ERROR, "Open git.mate and log in first"); return Result.failure() }
        return try {
            val r = Api.post("/api/ideas", jo("url" to url, "note" to ""))
            val title = r.optJSONObject("idea")?.str("title") ?: url.removePrefix("https://").removePrefix("www.")
            ShareNotify.show(applicationContext, ShareNotify.State.DONE,
                if (r.optBoolean("duplicate")) "Already in your ideas: $title" else "$title · reel at the next daily run")
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < 2) return Result.retry()
            ShareNotify.show(applicationContext, ShareNotify.State.ERROR, "Couldn't send: ${e.message ?: "network error"}")
            Result.failure()
        }
    }

    // Needed for expedited work on Android 11 and older (runs as a short foreground service there).
    override suspend fun getForegroundInfo(): ForegroundInfo {
        val n = ShareNotify.build(applicationContext, ShareNotify.State.WORKING, inputData.getString("url") ?: "")
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ForegroundInfo(ShareNotify.ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else ForegroundInfo(ShareNotify.ID, n)
    }
}

/** One heads-up notification (same id) that goes "Kar raha hoon…" -> "Ho gaya ✓" / error. Toast if notifications are off. */
object ShareNotify {
    const val ID = 4207
    private const val CHANNEL = "share"
    enum class State { WORKING, DONE, ERROR }

    private fun channel(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) != null) return
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Shared links", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Shows when a link you shared reaches git.mate"
            setSound(null, null); enableVibration(false)
        })
    }

    fun build(ctx: Context, st: State, text: String): android.app.Notification {
        channel(ctx)
        val open = android.app.PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            android.app.PendingIntent.FLAG_IMMUTABLE or android.app.PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_gitmate)
            .setContentTitle(when (st) { State.WORKING -> "Kar raha hoon…"; State.DONE -> "Ho gaya ✓ git.mate me add"; State.ERROR -> "Nahi hua" })
            .setContentText(text)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setSilent(false).setDefaults(0).setOnlyAlertOnce(false)
            .setContentIntent(open).setAutoCancel(true)
            .apply {
                if (st == State.WORKING) setProgress(0, 0, true).setOngoing(true)
                else setTimeoutAfter(if (st == State.DONE) 4000 else 8000)
            }
            .build()
    }

    fun show(ctx: Context, st: State, text: String) {
        val allowed = Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (allowed && NotificationManagerCompat.from(ctx).areNotificationsEnabled()) {
            try { NotificationManagerCompat.from(ctx).notify(ID, build(ctx, st, text)); return } catch (_: SecurityException) {}
        }
        val msg = when (st) { State.WORKING -> "git.mate: kar raha hoon…"; State.DONE -> "git.mate: ho gaya ✓"; State.ERROR -> "git.mate: $text" }
        Handler(Looper.getMainLooper()).post { Toast.makeText(ctx.applicationContext, msg, Toast.LENGTH_SHORT).show() }
    }
}
