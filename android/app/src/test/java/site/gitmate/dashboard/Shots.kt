package site.gitmate.dashboard

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Renders the Stats home with sample data to PNGs (build/shots) to check the design. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w400dp-h2000dp-xxhdpi")
class Shots {
    @get:Rule val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()

    private fun sample(): JSONObject {
        val now = System.currentTimeMillis(); val h = 3600_000L
        val series = JSONArray()
        var v = 800_000L
        for (i in 26 downTo 0) { v += (500 + (i * 137 % 7) * 900 + if (i in 8..12) 6000 else 0).toLong(); series.put(JSONObject().put("t", now - i * h).put("v", v)) }
        val iso = { ms: Long -> java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'").apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }.format(java.util.Date(ms)) }
        val top = JSONArray()
        listOf(Triple("ig", "BatteryHub: battery % of your phone, watch and buds in one place", 63501L), Triple("ig", "RealSaves: turn the reels you save into a real library", 1145L),
            Triple("yt", "Sync Spotify playlists without paying", 320L), Triple("yt", "RealSaves: turn the reels you save", 240L), Triple("ig", "Phone to PC file transfer, no cable", 198L))
            .forEachIndexed { i, (p, t, g) -> top.put(JSONObject().put("platform", p).put("id", "x$i").put("title", t).put("gained", g).put("views", g * 3 + 900).put("likes", g / 30).put("comments", g / 400).put("posted_at", iso(now - (i + 2) * 7 * h)).put("new", i == 0)) }
        return JSONObject().put("ready", true).put("updated_at", iso(now - 5 * 60000)).put("partial", false)
            .put("totals", JSONObject().put("ig", JSONObject().put("views", 824979).put("gained", 64646).put("posts", 89).put("new_posts", 2).put("prev", 41200))
                .put("yt", JSONObject().put("views", 8261).put("gained", 867).put("posts", 10).put("new_posts", 4).put("prev", 1300)))
            .put("top", top).put("series", series)
    }

    private fun shot(name: String, dark: Boolean) {
        ThemeState.mode = if (dark) "dark" else "light"
        rule.setContent {
            GitmateTheme {
                LazyColumn(Modifier.fillMaxSize().background(C.bg), contentPadding = PaddingValues(16.dp)) {
                    statsContent(sample(), "all", "24h", {}, {}, {})
                }
            }
        }
        rule.waitForIdle()
        val v = rule.activity.window.decorView
        val bmp = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(android.graphics.Canvas(bmp))
        val f = File("build/shots/$name.png").apply { parentFile!!.mkdirs() }
        f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test fun statsDark() = shot("stats-dark", true)
    @Test fun statsLight() = shot("stats-light", false)
}
