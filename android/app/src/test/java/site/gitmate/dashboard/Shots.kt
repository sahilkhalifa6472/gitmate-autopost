package site.gitmate.dashboard

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Renders every screen to build/shots/<name>.png to check the design without a phone.
 * Data: build/fixtures (json) (real dashboard answers) + build/fixtures/img (thumbnails), made by a helper script.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w400dp-h880dp-xxhdpi")
class Shots {
    @get:Rule val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()
    private val fx = File("build/fixtures")

    private fun json(n: String): JSONObject? = File(fx, "$n.json").takeIf { it.exists() }?.let { JSONObject(it.readText()) }

    @Before fun setup() {
        Api.init(rule.activity)
        rule.activity.getSharedPreferences("gitmate_site", 0).edit().putString("cookie", "gms_admin=test").commit()
        Site.init(rule.activity)
        rule.activity.getSharedPreferences("gitmate", 0).edit().putString("cookie", "gm_session=test").commit()
        Img.offline = true
        val idx = File(fx, "img/index.json")
        if (idx.exists()) JSONObject(idx.readText()).let { o ->
            o.keys().forEach { k -> BitmapFactory.decodeFile(File(fx, "img/" + o.getString(k)).path)?.let { Img.cache.put(k, it) } }
        }
    }

    private fun capture(name: String) {
        rule.waitForIdle()
        Thread.sleep(300); rule.mainClock.advanceTimeBy(1000); rule.waitForIdle()
        val v = rule.activity.window.decorView
        val bmp = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(android.graphics.Canvas(bmp))
        File("build/shots/$name.png").apply { parentFile!!.mkdirs() }.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private var current by androidx.compose.runtime.mutableStateOf<(@Composable () -> Unit)?>(null)
    private var started = false

    private fun screen(name: String, dark: Boolean, tab: Tab?, inset: Boolean = true, body: @Composable BoxScope.() -> Unit) {
        ThemeState.mode = if (dark) "dark" else "light"
        current = null
        if (!started) { started = true; rule.setContent { GitmateTheme { current?.let { key(it) { it() } } } } }
        rule.waitForIdle()
        current = {
            Box(Modifier.fillMaxSize().background(C.bg)) {
                Box(Modifier.fillMaxSize().padding(top = if (inset) 24.dp else 0.dp)) { body() }
                if (tab != null) TabBar(tab, Modifier.align(Alignment.BottomCenter)) {}
            }
        }
        capture(name)
    }

    private fun list(name: String, dark: Boolean, tab: Tab?, content: LazyListScope.() -> Unit) = screen(name, dark, tab) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp)) { content() }
    }

    private val noAct: (suspend () -> Any?, String) -> Unit = { _, _ -> }

    private fun inbox() = JSONObject().put("convos", JSONArray().apply {
        val now = System.currentTimeMillis()
        val iso = { ms: Long -> java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'").apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }.format(java.util.Date(ms)) }
        listOf(Triple("rahul.codes", "GITMATE 🙏 link please", 4), Triple("devika.builds", "Bro I made a CLI for screenshots, can you feature it?", 38),
            Triple("tech_with_ankit", "Thanks for the BatteryHub link!", 120), Triple("the.vibecoder", "Which editor do you use for these reels?", 300),
            Triple("sam_ships", "GITMATE", 1500), Triple("priya.dev", "Loved the Penpot one 🔥", 3000)).forEachIndexed { i, (u, t, m) ->
            put(JSONObject().put("id", "c$i").put("user_id", "u$i").put("username", u).put("can_reply", m < 1440)
                .put("messages", JSONArray().put(JSONObject().put("id", "m1$i").put("text", "Hey! Saw your reel").put("at", iso(now - (m + 6) * 60000L)).put("me", false))
                    .put(JSONObject().put("id", "m2$i").put("text", "Here you go: gitmate.site/r/batteryhub ✌️").put("at", iso(now - (m + 3) * 60000L)).put("me", true))
                    .put(JSONObject().put("id", "m3$i").put("text", t).put("at", iso(now - m * 60000L)).put("me", false))))
        }
    })

    private fun all(dark: Boolean) {
        val s = if (dark) "dark" else "light"
        list("01-stats-$s", dark, Tab.Stats) { statsContent(json("stats"), "all", "7d", {}, {}, {}) }
        list("02-queue-$s", dark, null) { queueContent(json("queue"), {}) }
        val q = json("queue")!!.getJSONArray("items")
        val waiting = (0 until q.length()).map { q.getJSONObject(it) }.first { it.optString("status") == "queued" }
        screen("03-reel-waiting-$s", dark, null) { ReelDetail(waiting) {} }
        val posted = (0 until q.length()).map { q.getJSONObject(it) }.filter { it.optString("status") == "posted" && it.has("latest") && it.has("thumb") }.maxByOrNull { it.optString("posted_at") }
        if (posted != null) screen("04-reel-posted-$s", dark, null) { ReelDetail(posted) {} }
        list("05-ideas-$s", dark, null) { ideasContent(json("ideas"), { _, _ -> }, { _, _ -> }, {}) }
        list("07-inbox-$s", dark, null) { inboxContent(inbox(), json("autoreply"), {}, {}, {}) }
        screen("08-chat-$s", dark, null) { ChatScreen(inbox().getJSONArray("convos").getJSONObject(1), {}) }
        list("10-youtube-$s", dark, null) { youtubeContent(json("youtube"), {}, noAct) }
        list("11-posting-time-$s", dark, null) { settingsContent(json("settings"), {}, noAct) }
        list("12-auto-reply-$s", dark, null) { autoReplyContent(json("autoreply"), {}, noAct) }
        list("13-orders-$s", dark, null) { ordersContent(json("orders"), {}, noAct) }
        list("14-logs-$s", dark, null) { logsContent(json("logs"), {}) }
    }

    /** Website admin screens. Data: build/fixtures/site.json = an answer of the site's /api/admin/data. */
    private fun site(dark: Boolean) {
        val s = if (dark) "dark" else "light"; val d = json("site") ?: return
        Site.data = d
        val open: (String, JSONObject?) -> Unit = { _, _ -> }
        list("20-site-$s", dark, null) { siteHomeContent(d, open) }
        list("21-site-listings-$s", dark, null) { siteListingsContent(d, {}, open, null, false, {}, {}) }
        screen("22-site-edit-$s", dark, null) { SiteEditScreen(d.getJSONArray("repos").getJSONObject(0)) {} }
        screen("23-site-add-$s", dark, null) { SiteEditScreen(null) {} }
        list("24-site-orders-$s", dark, null) { siteOrdersContent(d, "", {}) { _, _ -> } }
        list("25-site-waitlist-$s", dark, null) { siteWaitlistContent(d) {} }
        list("26-site-collections-$s", dark, null) { siteCollectionsContent(d, {}, open) }
        screen("27-site-collection-$s", dark, null) { SiteCollectionScreen(d.getJSONArray("collections").getJSONObject(0)) {} }
        list("28-site-design-$s", dark, null) { siteDesignContent(d, {}, open, null) }
        screen("29-site-settings-$s", dark, null) { SiteSettingsForm(d) {} }
        json("site-stats")?.let { a ->
            list("31-site-analytics-$s", dark, null) { siteAnalyticsContent(a, "7d", {}, {}, {}) }
            screen("32-site-analytics-more-$s", dark, null) {
                androidx.compose.foundation.lazy.LazyColumn(Modifier.fillMaxSize(), state = androidx.compose.foundation.lazy.rememberLazyListState(6), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp)) { siteAnalyticsContent(a, "7d", {}, {}, {}) }
            }
        }
        Site.logout()
        screen("30-site-login-$s", dark, null) { SiteLogin() }
    }

    /** The five main pages + side menu in all four designs. */
    private fun design(u: Ui, mode: String = "own") {
        UiState.ui = u
        val dark = if (mode == "own") UiState.ownDark else mode == "dark"
        val sc = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Main)
        fun l(n: String) = Loader(sc) { JSONObject() }.apply { data = json(n) }
        val f = Feeds(l("schedule"), l("research"), l("messages"), l("stats24"), sc)
        Clock.fixed = parseIso(json("schedule")!!.optString("now"))
        Badge.open = f.studies.count { it.open }
        val nav = Nav({}, {}, {}, {}, {})
        val n = "ui-${u.name.lowercase()}" + if (mode == "own") "" else "-$mode"
        fun page(k: String, t: Tab, body: @Composable () -> Unit) = screen("$n-$k", dark, t, inset = !(u == Ui.Cover && t == Tab.Today)) {
            androidx.compose.runtime.CompositionLocalProvider(LocalMenu provides {}) { body() }
        }
        page("1-today", Tab.Today) { TodayScreen(f, nav) }
        page("2-schedule", Tab.Schedule) { ScheduleScreen(f, nav) }
        page("3-research", Tab.Research) { ResearchScreen(f, nav) }
        page("4-messages", Tab.Messages) { MessagesScreen(f, nav) }
        page("5-stats", Tab.Stats) { LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp)) { statsContent(json("stats24"), "all", "24h", {}, {}, {}) } }
        screen("$n-6-menu", dark, null) { SideMenu(false, {}, {}, {}) }
    }
    @Test fun cover() = design(Ui.Cover)
    @Test fun timetable() = design(Ui.Timetable)
    @Test fun chat() = design(Ui.Chat)
    @Test fun widgets() = design(Ui.Widgets)
    @Test fun otherModes() { design(Ui.Cover, "light"); design(Ui.Timetable, "dark"); design(Ui.Chat, "dark"); design(Ui.Widgets, "light") }

    @Test fun siteLight() = site(false)
    @Test fun siteDark() = site(true)
    @Test fun light() = all(false)
    @Test fun dark() = all(true)
}
