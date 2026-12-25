package site.gitmate.dashboard

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import androidx.core.content.ContextCompat
import androidx.work.*
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Research notifications. No push service: Android runs this check about every 15 minutes (its shortest period),
 * and once each time the app opens. A new study shows as a notification; a question can be answered right there.
 */
class ResearchCheck(ctx: Context, p: WorkerParameters) : CoroutineWorker(ctx, p) {
    override suspend fun doWork(): Result {
        Api.init(applicationContext)
        if (!Api.loggedIn) return Result.success()
        return try {
            fresh(Api.get("/api/research").optJSONArray("items").objs()).forEach { ResearchNotify.show(applicationContext, it) }
            Result.success()
        } catch (_: Exception) { if (runAttemptCount < 2) Result.retry() else Result.success() }
    }

    companion object {
        fun schedule(ctx: Context) {
            val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            val wm = WorkManager.getInstance(ctx.applicationContext)
            wm.enqueueUniquePeriodicWork("research", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<ResearchCheck>(15, TimeUnit.MINUTES).setConstraints(net).build())
            wm.enqueueUniqueWork("research-now", ExistingWorkPolicy.KEEP, OneTimeWorkRequestBuilder<ResearchCheck>().setConstraints(net).build())
        }

        /** Studies newer than the last one shown (oldest first). The first check ever shows only the newest. */
        fun fresh(items: List<JSONObject>): List<JSONObject> {
            val studies = items.filter { it.optString("kind") != "note" }.sortedBy { it.optString("at") }
            val seen = Api.pref("research_seen")
            val new = if (seen.isEmpty()) studies.takeLast(1) else studies.filter { it.optString("at") > seen }.takeLast(4)
            studies.lastOrNull()?.let { Api.setPref("research_seen", it.optString("at")) }
            return new
        }
    }
}

object ResearchNotify {
    private const val CHANNEL = "research"
    const val TEXT = "answer"

    private fun flags(mutable: Boolean) = PendingIntent.FLAG_UPDATE_CURRENT or if (mutable && Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else if (mutable) 0 else PendingIntent.FLAG_IMMUTABLE
    fun nid(id: String) = 5000 + (id.hashCode() and 0xfffff)

    private fun base(ctx: Context, id: String): NotificationCompat.Builder {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Research and questions", NotificationManager.IMPORTANCE_HIGH).apply { description = "What Claude learned, and questions you can answer from the notification" })
        val open = PendingIntent.getActivity(ctx, nid(id), Intent(ctx, MainActivity::class.java).putExtra("tab", "research").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP), flags(false))
        return NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_gitmate).setContentIntent(open).setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
    }

    fun build(ctx: Context, j: JSONObject): android.app.Notification {
        val s = Study(j)
        val learned = s.learned.joinToString("\n") { "• $it" }.ifEmpty { s.summary ?: "" }
        val b = base(ctx, s.id).setContentTitle(s.title).setSubText(s.source).setContentText(if (s.open) s.question else s.learned.firstOrNull() ?: s.summary ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(if (s.open) "$learned\n\n${s.question}" else learned))
        if (s.open) {
            fun intent(k: Int, text: String?) = PendingIntent.getBroadcast(ctx, nid(s.id) * 4 + k,
                Intent(ctx, AnswerReceiver::class.java).putExtra("id", s.id).putExtra("title", s.title).apply { if (text != null) putExtra("text", text) }, flags(text == null))
            s.options.take(2).forEachIndexed { i, o -> b.addAction(0, o, intent(i, o)) }
            b.addAction(NotificationCompat.Action.Builder(0, "Reply", intent(3, null)).addRemoteInput(RemoteInput.Builder(TEXT).setLabel("Your answer").build()).setAllowGeneratedReplies(false).build())
        }
        return b.build()
    }

    fun status(ctx: Context, id: String, title: String, text: String) = post(ctx, id, base(ctx, id).setContentTitle(title).setContentText(text).setStyle(NotificationCompat.BigTextStyle().bigText(text)).setSilent(true).build())
    fun show(ctx: Context, j: JSONObject) = post(ctx, j.optString("id"), build(ctx, j))

    private fun post(ctx: Context, id: String, n: android.app.Notification) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        try { NotificationManagerCompat.from(ctx).notify(nid(id), n) } catch (_: SecurityException) {}
    }
}

/** A button or typed answer in the notification -> AnswerWorker (keeps trying when the phone is offline). */
class AnswerReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        val id = i.getStringExtra("id") ?: return
        val text = (RemoteInput.getResultsFromIntent(i)?.getCharSequence(ResearchNotify.TEXT)?.toString() ?: i.getStringExtra("text"))?.trim()
        if (text.isNullOrEmpty()) return
        ResearchNotify.status(ctx, id, "Sending your answer…", text)
        WorkManager.getInstance(ctx.applicationContext).enqueueUniqueWork("answer-$id", ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<AnswerWorker>().setInputData(workDataOf("id" to id, "text" to text))
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
    }
}

class AnswerWorker(ctx: Context, p: WorkerParameters) : CoroutineWorker(ctx, p) {
    override suspend fun doWork(): Result {
        val id = inputData.getString("id") ?: return Result.failure()
        val text = inputData.getString("text") ?: return Result.failure()
        Api.init(applicationContext)
        if (!Api.loggedIn) { ResearchNotify.status(applicationContext, id, "Not sent", "Open git.mate, log in and answer again."); return Result.failure() }
        return try {
            Api.post("/api/research", jo("action" to "reply", "id" to id, "text" to text))
            ResearchNotify.status(applicationContext, id, "Answer sent to Claude", "\"$text\"\nClaude reads it before its next plan.")
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < 4) return Result.retry()
            ResearchNotify.status(applicationContext, id, "Not sent", "${e.message ?: "Network error"}. Open git.mate and answer again.")
            Result.failure()
        }
    }
}
