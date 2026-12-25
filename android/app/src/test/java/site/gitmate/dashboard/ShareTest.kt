package site.gitmate.dashboard

import android.app.NotificationManager
import android.content.Intent
import androidx.test.core.app.ApplicationProvider
import androidx.work.Configuration
import androidx.work.testing.WorkManagerTestInitHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Sharing a link must not show any screen: the activity finishes in onCreate and a notification shows. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ShareTest {
    @Test fun shareFinishesAtOnceAndNotifies() {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>()
        WorkManagerTestInitHelper.initializeTestWorkManager(app, Configuration.Builder().build())
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "look https://github.com/localsend/localsend cool")
        val c = Robolectric.buildActivity(ShareActivity::class.java, i).create()
        assertTrue("finished in onCreate", c.get().isFinishing)
        val nm = app.getSystemService(NotificationManager::class.java)
        val n = shadowOf(nm).getNotification(ShareNotify.ID)
        // the test WorkManager runs the worker at once; not logged in here, so the same notification turns into the error
        assertEquals("Could not add it", n.extras.getString("android.title"))
        assertEquals("Open git.mate and log in first", n.extras.getString("android.text"))
    }
}
