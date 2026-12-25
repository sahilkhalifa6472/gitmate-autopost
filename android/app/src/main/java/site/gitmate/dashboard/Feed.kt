package site.gitmate.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.*

// Data behind Today / Schedule / Research / Messages. The four designs only draw it.

class Post(val j: JSONObject) {
    val key: String = j.optString("key")
    val yt = j.optString("platform") == "yt"
    val at: Long = parseIso(j.str("at")) ?: 0L
    val done = j.optBoolean("done")
    val exact = j.optBoolean("exact", true)
    val views: Long? = j.num("views")
    val title: String = j.optString("title")
    /** the app name in front of "Name: what it does" */
    val short: String = title.substringBefore(": ").let { if (it.length in 3..40) it else title }
    val item: JSONObject = j.optJSONObject("item") ?: JSONObject()
    val thumb: String? = item.str("thumb")
    val video: String? = item.str("video_url").takeIf { !item.optBoolean("blob_deleted") && item.optString("kind") != "carousel" }
    val offset: Long = item.optLong("cover_offset_ms", 2500)
    val kind = if (yt) "YouTube Short" else if (item.optString("kind") == "carousel") "Carousel" else "Reel"
    val time: String get() = (if (exact) "" else "~") + clock(at)
    val day: String = dayOf(at)
    /** "1557 views" for posts that are out, the kind for the ones to come */
    val note: String get() = if (done) (views?.let { "${fmtNum(it)} views" } ?: "Posted") else kind
}

class Study(val j: JSONObject) {
    val id: String = j.optString("id")
    val note = j.optString("kind") == "note"
    val title: String = j.optString("title")
    val source: String = j.str("source") ?: "Research"
    val summary: String? = j.str("summary")
    val at: Long = parseIso(j.str("at")) ?: 0L
    val learned: List<String> = j.optJSONArray("learned").strs()
    val numbers: List<JSONObject> = j.optJSONArray("numbers").objs()
    val question: String? = j.optJSONObject("question")?.str("text")
    val options: List<String> = j.optJSONObject("question")?.optJSONArray("options").strs()
    val reply: String? = j.optJSONObject("reply")?.str("text")
    val replyAt: Long = parseIso(j.optJSONObject("reply")?.str("at")) ?: 0L
    val ack: String? = j.optJSONObject("ack")?.let { it.str("text") ?: "Got it." }
    val open get() = question != null && reply == null
}

private fun JSONArray?.strs(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }

val IST: TimeZone = TimeZone.getTimeZone("Asia/Kolkata")
private fun f(p: String, ms: Long) = SimpleDateFormat(p, Locale.US).apply { timeZone = IST }.format(Date(ms))
fun clock(ms: Long) = f("h:mm a", ms)
fun hm(ms: Long) = f("h:mm", ms)
fun ampm(ms: Long) = f("a", ms).uppercase()
fun dayOf(ms: Long) = f("yyyy-MM-dd", ms)
fun fmtDay(p: String, ms: Long) = f(p, ms)
/** hour of the day in India, 0..24 */
fun hourOf(ms: Long) = f("H", ms).toInt() + f("m", ms).toInt() / 60f
object Clock { /** tests set a fixed time */ var fixed: Long? = null; val now get() = fixed ?: System.currentTimeMillis() }
fun dayName(day: String, long: Boolean = true): String {
    val n = Clock.now
    return when (day) {
        dayOf(n) -> "Today"; dayOf(n + 864e5.toLong()) -> "Tomorrow"; dayOf(n - 864e5.toLong()) -> "Yesterday"
        else -> dayMs(day).let { fmtDay(if (long) "EEEE" else "EEE", it) }
    }
}
/** noon in India on that day */
fun dayMs(day: String): Long = SimpleDateFormat("yyyy-MM-dd HH", Locale.US).apply { timeZone = IST }.parse("$day 12")!!.time
fun left(ms: Long): String { val m = (ms - Clock.now) / 60000; return when { m <= 0 -> "any minute"; m < 60 -> "${m}m"; m < 1440 -> "${m / 60}h ${m % 60}m"; else -> "${m / 1440}d ${m % 1440 / 60}h" } }
fun since(ms: Long): String { val m = (Clock.now - ms) / 60000; return when { m < 1 -> "now"; m < 60 -> "${m}m"; m < 1440 -> "${m / 60}h"; else -> "${m / 1440}d" } }

class Feeds(val schedule: Loader, val research: Loader, val messages: Loader, val stats: Loader, private val scope: kotlinx.coroutines.CoroutineScope) {
    val all = listOf(schedule, research, messages, stats)
    private var loadedAt = System.currentTimeMillis()
    fun refreshIfOld() { if (System.currentTimeMillis() - loadedAt > 60_000) { loadedAt = System.currentTimeMillis(); all.forEach { it.refresh() } } }

    val posts by derivedStateOf { schedule.data?.optJSONArray("posts").objs().map(::Post) }
    val waiting by derivedStateOf { schedule.data?.optJSONArray("waiting").objs() }
    val paused get() = schedule.data?.optBoolean("paused") == true
    val next: Post? get() = posts.firstOrNull { !it.done && !it.yt } ?: posts.firstOrNull { !it.done }
    fun on(day: String) = posts.filter { it.day == day }
    val today get() = on(dayOf(Clock.now))
    val studies by derivedStateOf { research.data?.optJSONArray("items").objs().map(::Study) }
    val question: Study? get() = studies.firstOrNull { it.open }
    fun n(k: String): Long? = messages.data?.num(k)
    val interested: Long? get() = n("yes")?.plus(n("maybe") ?: 0)
    val needs by derivedStateOf { messages.data?.optJSONArray("needs").objs() }
    val views24: Long? get() = stats.data?.optJSONObject("totals")?.let { t -> listOf("ig", "yt").sumOf { t.optJSONObject(it)?.optLong("gained") ?: 0L } }

    /** Text on its way to Claude (shown at once in the chat design). */
    var sending by mutableStateOf(false)
    fun answer(id: String, text: String) = send(jo("action" to "reply", "id" to id, "text" to text), "Answer sent. Claude reads it before its next plan.")
    fun note(text: String) = send(jo("action" to "note", "text" to text), "Sent. Claude reads it at its next run.")
    private fun send(b: JSONObject, ok: String) {
        if (sending) return
        sending = true
        scope.launch {
            try { Api.post("/api/research", b); Toast.msg = ok; research.refresh() } catch (e: Exception) { Toast.msg = "Not sent: ${e.message}" }
            sending = false
        }
    }
}

@Composable
fun rememberFeeds(): Feeds {
    val a = rememberLoader { Api.get("/api/schedule") }
    val b = rememberLoader { Api.get("/api/research") }
    val c = rememberLoader { Api.get("/api/messages") }
    val d = rememberLoader { force -> Api.get("/api/stats?platform=all&range=24h&limit=5" + if (force) "&refresh=1" else "") }
    val scope = rememberCoroutineScope()
    val f = remember { Feeds(a, b, c, d, scope) }
    LaunchedEffect(b.data) { Badge.open = f.studies.count { it.open } }
    return f
}

/** Pull to refresh around a design screen; errors show as a bar on top of old data. */
@Composable
fun FeedPage(ls: List<Loader>, content: @Composable () -> Unit) {
    PullToRefreshBox(isRefreshing = ls.any { it.loading && it.data != null }, onRefresh = { ls.forEach { it.refresh(true) } }, modifier = Modifier.fillMaxSize()) {
        if (ls.all { it.data == null && it.error == null }) Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = C.fg, strokeWidth = 2.dp) }
        else content()
        ls.firstNotNullOfOrNull { it.error }?.let { Box(Modifier.align(Alignment.BottomCenter).padding(start = 16.dp, end = 16.dp, bottom = 110.dp).background(C.bg)) { ErrorBox("Could not load: $it. Pull down to try again.") } }
    }
}

@Composable fun TodayScreen(f: Feeds, nav: Nav) = when (UiState.ui) { Ui.Cover -> CoverToday(f, nav); Ui.Timetable -> TimeToday(f, nav); Ui.Chat -> ChatToday(f, nav); Ui.Widgets -> WidToday(f, nav) }
@Composable fun ScheduleScreen(f: Feeds, nav: Nav) = when (UiState.ui) { Ui.Cover -> CoverSchedule(f, nav); Ui.Timetable -> TimeSchedule(f, nav); Ui.Chat -> ChatSchedule(f, nav); Ui.Widgets -> WidSchedule(f, nav) }
@Composable fun ResearchScreen(f: Feeds, nav: Nav) = when (UiState.ui) { Ui.Cover -> CoverResearch(f, nav); Ui.Timetable -> TimeResearch(f, nav); Ui.Chat -> ChatResearch(f, nav); Ui.Widgets -> WidResearch(f, nav) }
@Composable fun MessagesScreen(f: Feeds, nav: Nav) = when (UiState.ui) { Ui.Cover -> CoverMessages(f, nav); Ui.Timetable -> TimeMessages(f, nav); Ui.Chat -> ChatMessages(f, nav); Ui.Widgets -> WidMessages(f, nav) }

// ---------------- shared parts ----------------
@Composable
fun Tx(t: String, size: Int, color: Color = C.text, w: FontWeight = FontWeight.Normal, m: Modifier = Modifier, lines: Int = Int.MAX_VALUE, big: Boolean = false, tight: Float = 0f) =
    Text(t, m, color = color, fontSize = size.sp, fontWeight = w, maxLines = lines, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
        fontFamily = if (big) UiState.display else null, letterSpacing = (size * tight).sp, lineHeight = (size * if (big) 1.06f else 1.34f).sp)

/** Text box with a send button. */
@Composable
fun Composer(hint: String, modifier: Modifier = Modifier, bg: Color = C.card, fg: Color = C.text, hintColor: Color = C.mut, btn: Color = C.fg, onBtn: Color = C.onFg, enabled: Boolean = true, onSend: (String) -> Unit) {
    var t by remember { mutableStateOf("") }
    Row(modifier.fillMaxWidth().clip(rr(26)).background(bg).padding(start = 16.dp, end = 6.dp, top = 5.dp, bottom = 5.dp), verticalAlignment = Alignment.CenterVertically) {
        BasicTextField(t, { t = it }, Modifier.weight(1f).padding(vertical = 10.dp), textStyle = TextStyle(color = fg, fontSize = 16.sp, fontFamily = UiState.body), cursorBrush = SolidColor(fg), maxLines = 5,
            decorationBox = { inner -> Box { if (t.isEmpty()) Tx(hint, 16, hintColor); inner() } })
        val ok = t.isNotBlank() && enabled
        Box(Modifier.size(44.dp).clip(rr(22)).background(if (ok) btn else Color.Transparent).clickable(enabled = ok) { onSend(t.trim()); t = "" }, contentAlignment = Alignment.Center) {
            Icon(Icons.AutoMirrored.Filled.Send, "Send", tint = if (ok) onBtn else hintColor, modifier = Modifier.size(20.dp))
        }
    }
}

@Composable
fun Choice(t: String, bg: Color, fg: Color, modifier: Modifier = Modifier, line: Color? = null, onClick: () -> Unit) {
    Box(modifier.heightIn(min = 46.dp).clip(rr(22)).background(bg).then(if (line != null) Modifier.border(2.dp, line, rr(22)) else Modifier).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
        Tx(t, 15, fg, FontWeight.SemiBold, lines = 2)
    }
}

/** Picture of a post (reel cover, first slide, or a frame of the video). */
@Composable
fun PostPic(p: Post, m: Modifier) = NetImage(p.thumb, m, p.video, p.offset, align = Alignment.TopCenter)

enum class Who(val label: String) { Needs("Needs you"), Active("Active"), Interested("Interested") }
class Person(val j: JSONObject, val need: Boolean) {
    val name: String = j.str("user") ?: "Instagram user"
    val line: String = (if (need) j.str("said")?.replace(Regex("\\s+"), " ")?.takeIf { it.isNotBlank() } ?: j.str("why") else j.str("note")) ?: ""
    val ago: String = since(parseIso(j.str("at")) ?: 0L)
    val interest: String = when (j.optString("interest")) { "yes" -> "Yes"; "maybe" -> "Maybe"; "no" -> "No"; else -> "" }
}
fun people(f: Feeds, w: Who): List<Person> = when (w) {
    Who.Needs -> f.needs.map { Person(it, true) }
    Who.Active -> f.messages.data?.optJSONArray("chats").objs().map { Person(it, false) }
    Who.Interested -> f.messages.data?.optJSONArray("interested").objs().map { Person(it, false) }
}
fun count(f: Feeds, w: Who): Long? = when (w) { Who.Needs -> f.messages.data?.let { f.needs.size.toLong() }; Who.Active -> f.n("active"); Who.Interested -> f.n("yes") }

/** Saved chat with one person, with the reply box when Instagram allows it. */
@Composable
fun PersonScreen(p: JSONObject, onBack: () -> Unit, changed: () -> Unit) {
    val id = p.optString("igsid")
    val l = rememberLoader(id) { Api.get("/api/sales?history=$id") }
    val scope = rememberCoroutineScope()
    val d = l.data
    if (d == null) {
        Column(Modifier.padding(horizontal = 16.dp)) {
            Header(p.str("user")?.let { "@$it" } ?: "Chat", null, onBack)
            if (l.error != null) ErrorBox(l.error!!) else Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = C.fg, strokeWidth = 2.dp) }
        }
        return
    }
    val convo = remember(d) {
        val msgs = d.optJSONArray("chat").objs()
        val lastIn = msgs.lastOrNull { it.optString("from") == "them" }?.let { parseIso(it.str("at")) } ?: parseIso(p.str("at")) ?: 0L
        jo("user_id" to id, "username" to (p.str("user") ?: d.optJSONObject("lead")?.str("user") ?: "Instagram user"), "can_reply" to (System.currentTimeMillis() - lastIn < 864e5),
            "messages" to JSONArray().apply { msgs.forEach { put(jo("text" to it.optString("text"), "at" to it.str("at"), "me" to (it.optString("from") == "us"))) } })
    }
    ChatScreen(convo, onBack, trailing = if (!p.has("why")) null else ({
        Btn("Done") { scope.launch { try { Api.post("/api/sales", jo("action" to "done", "igsid" to id)); Toast.msg = "Removed from Needs you"; changed(); onBack() } catch (e: Exception) { Toast.msg = e.message } } }
    }))
}
