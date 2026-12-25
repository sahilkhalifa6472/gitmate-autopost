package site.gitmate.dashboard

import android.app.Application
import android.app.NotificationManager
import android.content.Intent
import androidx.core.app.RemoteInput
import androidx.test.core.app.ApplicationProvider
import androidx.work.Configuration
import androidx.work.WorkManager
import androidx.work.testing.WorkManagerTestInitHelper
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Notification for a new study, its answer buttons, and which studies count as new. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ResearchTest {
    private val app = ApplicationProvider.getApplicationContext<Application>()
    private fun study(id: String, at: String, q: Boolean = false, kind: String = "study") = jo("id" to id, "at" to at, "kind" to kind, "title" to "T$id", "learned" to JSONArray(listOf("one", "two")))
        .apply { if (q) put("question", jo("text" to "Test it?", "options" to JSONArray(listOf("Yes", "No")))) }

    @Before fun setup() {
        Api.init(app); Api.setPref("research_seen", "")
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        WorkManagerTestInitHelper.initializeTestWorkManager(app, Configuration.Builder().build())
    }

    @Test fun eachStudyIsShownOnce() {
        val a = study("a", "2026-12-20T10:00:00.000Z"); val b = study("b", "2026-12-25T10:00:00.000Z")
        assertEquals(listOf("b"), ResearchCheck.fresh(listOf(b, a)).map { it.getString("id") })
        assertTrue(ResearchCheck.fresh(listOf(b, a)).isEmpty())
        val c = study("c", "2026-12-26T10:00:00.000Z"); val note = study("n", "2026-12-26T11:00:00.000Z", kind = "note")
        assertEquals(listOf("c"), ResearchCheck.fresh(listOf(note, c, b, a)).map { it.getString("id") })
    }

    @Test fun questionHasButtonsAndReply() {
        val n = ResearchNotify.build(app, study("q", "2026-12-25T10:00:00.000Z", q = true))
        assertEquals(listOf("Yes", "No", "Reply"), n.actions.map { it.title.toString() })
        assertEquals(1, n.actions[2].remoteInputs.size)
        assertEquals("Test it?", n.extras.getCharSequence("android.text").toString())
        assertNull(ResearchNotify.build(app, study("s", "2026-12-25T10:00:00.000Z")).actions)
    }

    @Test fun answersGoToTheServerQueue() {
        fun last() = shadowOf(app.getSystemService(NotificationManager::class.java)).getNotification(ResearchNotify.nid("q"))
        AnswerReceiver().onReceive(app, Intent().putExtra("id", "q").putExtra("text", "Yes"))
        assertEquals("Yes", last().extras.getCharSequence("android.text").toString())
        assertEquals(1, WorkManager.getInstance(app).getWorkInfosForUniqueWork("answer-q").get().size)
        val typed = Intent().putExtra("id", "q")
        RemoteInput.addResultsToIntent(arrayOf(RemoteInput.Builder(ResearchNotify.TEXT).build()), typed, android.os.Bundle().apply { putCharSequence(ResearchNotify.TEXT, "Yes, but later") })
        AnswerReceiver().onReceive(app, typed)
        assertEquals("Yes, but later", last().extras.getCharSequence("android.text").toString())
    }
}
