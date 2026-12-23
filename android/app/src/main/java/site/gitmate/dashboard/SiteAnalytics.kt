package site.gitmate.dashboard

import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

// Visits of gitmate.site (the website counts them, see site/lib/an.ts). Instagram + YouTube views are on the Home tab.

private val RANGES = listOf("today" to "Today", "7d" to "7 days", "30d" to "30 days", "90d" to "90 days")
private val PAGES = mapOf("/" to "Home", "/explore" to "Explore", "/search" to "Search", "/collections" to "Collections", "/feature" to "Get featured", "/submit" to "Order form",
    "/thanks" to "After the order", "/blog" to "Blog", "/privacy" to "Privacy", "/terms" to "Terms")
private val DEVICES = mapOf("phone" to "Phone", "pc" to "Computer", "tablet" to "Tablet")
private val barColor get() = if (ThemeState.isDark) Color(0xFF93B4FF) else Color(0xFF1D4ED8)

private fun hourText(h: Int) = "${if (h % 12 == 0) 12 else h % 12} ${if (h % 24 < 12) "AM" else "PM"}"
private fun dayText(d: String, pattern: String): String {
    val utc = TimeZone.getTimeZone("UTC")
    val t = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = utc }.parse(d.take(10)) ?: return d
    return SimpleDateFormat(pattern, Locale.US).apply { timeZone = utc }.format(t)
}
private fun duration(s: Long) = if (s >= 60) "${s / 60}m ${s % 60}s" else "${s}s"
private fun country(c: String) = if (c == "??") "Unknown" else Locale("", c).getDisplayCountry(Locale.US).ifEmpty { c }
private fun count(n: Long, one: String) = "${fmtNum(n)} $one" + if (n == 1L) "" else "s"
private fun pairs(d: JSONObject, k: String, name: (String) -> String = { it }) = d.optJSONArray(k).objs().map { name(it.optString("name")) to it.optLong("n") }

@Composable
fun SiteAnalyticsScreen(onBack: () -> Unit) {
    if (!Site.loggedIn) { SiteLogin(); return }
    var range by rememberSaveable { mutableStateOf("7d") }
    val l = rememberLoader(range) { Site.stats(range) }
    val ctx = LocalContext.current
    Page(l) { siteAnalyticsContent(l.data, range, { range = it }, onBack) { openUrl(ctx, Site.base + it) } }
}

fun LazyListScope.siteAnalyticsContent(d: JSONObject?, range: String, onRange: (String) -> Unit, onBack: () -> Unit, open: (String) -> Unit) {
    item {
        Header("Analytics", d?.optLong("live")?.takeIf { it > 0 }?.let { "$it on the site now" } ?: "Visits on gitmate.site", onBack)
        Segmented(RANGES, range, onRange)
        Spacer(Modifier.height(10.dp))
    }
    val now = d?.optJSONObject("now") ?: return
    val prev = d.optJSONObject("prev")
    val today = d.optString("range") == "today"
    val visits = now.optLong("visits"); val views = now.optLong("views"); val visitors = now.optLong("visitors")
    if (d.str("since").isNullOrEmpty()) item { Card(Modifier.fillMaxWidth()) { Empty("No visits counted yet. Counting starts with the new version of the website.") }; Spacer(Modifier.height(10.dp)) }

    item {
        Card(Modifier.fillMaxWidth(), pad = 0) {
            Row(Modifier.height(IntrinsicSize.Min)) {
                Kpi("Visitors", fmtNum(visitors), visitors, prev?.optLong("visitors"), "different people per day", Modifier.weight(1f))
                Box(Modifier.width(1.dp).fillMaxHeight().background(C.line))
                Kpi("Page views", fmtNum(views), views, prev?.optLong("views"), if (visits > 0) String.format(Locale.US, "%.1f per visit", views.toDouble() / visits) else "", Modifier.weight(1f))
            }
            HorizontalDivider(color = C.line)
            Row(Modifier.height(IntrinsicSize.Min)) {
                Kpi("Time per visit", duration(if (visits > 0) now.optLong("seconds") / visits else 0), null, null, count(visits, "visit"), Modifier.weight(1f))
                Box(Modifier.width(1.dp).fillMaxHeight().background(C.line))
                Kpi("GitHub clicks", fmtNum(now.optLong("github")), now.optLong("github"), if (today) null else prev?.optLong("github"), "went to get an app", Modifier.weight(1f))
            }
        }
        Spacer(Modifier.height(10.dp))
    }
    item {
        val bars = d.optJSONArray("series").objs().map { s ->
            val at = s.optString("at"); val h = at.substringAfter('T', "0").toInt()
            ChartBar(if (today) hourText(h) else dayText(at, if (d.optString("range") == "7d") "EEE" else "d MMM"),
                if (today) "${hourText(h)} to ${hourText(h + 1)}" else dayText(at, "EEE d MMM"), s.optLong("views"), count(s.optLong("visitors"), if (today) "new visitor" else "visitor"), s.optBoolean("future"))
        }
        Card(Modifier.fillMaxWidth()) { TapChart(if (today) "Page views per hour" else "Page views per day", bars) }
    }
    item {
        Section("Listings people open")
        Card(Modifier.fillMaxWidth()) {
            val list = d.optJSONArray("listings").objs()
            if (list.isEmpty()) Text("No listing was opened in this time.", color = C.mut, fontSize = 14.sp)
            else {
                TableRow("Listing", "Views", "GitHub", "Reel", head = true)
                list.forEach { r -> HorizontalDivider(color = C.line); TableRow(r.optString("name"), fmtNum(r.optLong("views")), fmtNum(r.optLong("github")), fmtNum(r.optLong("reel"))) { open("/r/" + r.optString("slug")) } }
            }
        }
    }
    ranked("Where visits come from", pairs(d, "sources"), visits, "No visits yet.")
    ranked("Countries", pairs(d, "countries", ::country), visitors, "No visitors yet.")
    ranked("From visit to paid order", pairs(d, "funnel"), 0, "", if (d.optDouble("money", 0.0) > 0) "$${fmtNum(d.optLong("money"))} from orders made in this time" else null)
    item {
        Section("What people search")
        Card(Modifier.fillMaxWidth()) {
            val list = d.optJSONArray("searches").objs()
            Text(if (list.isEmpty()) "No searches yet." else "Not found = an app to add next", color = C.mut, fontSize = 13.sp)
            list.forEach { s ->
                Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(s.optString("q"), color = C.text, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                    if (s.optBoolean("none")) Chip("Not found", C.warn)
                    Text(fmtNum(s.optLong("n")), color = C.text, fontSize = 14.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.End, modifier = Modifier.width(48.dp))
                }
            }
        }
    }
    ranked("What people tap", pairs(d, "clicks"), 0, "No taps yet.")
    ranked("Other pages", pairs(d, "pages") { PAGES[it] ?: it }, 0, "No page views yet.")
    ranked("Phone or computer", pairs(d, "devices") { DEVICES[it] ?: it }, visitors, "No visitors yet.")
    if (!today) item {
        val hours = d.optJSONArray("hours"); val v = (0 until 24).map { hours?.optLong(it) ?: 0L }
        Spacer(Modifier.height(16.dp))
        Card(Modifier.fillMaxWidth()) { TapChart("Busy hours, India time", v.mapIndexed { h, n -> ChartBar(hourText(h), "${hourText(h)} to ${hourText(h + 1)}", n, "", false) }) }
    }
    d.str("since")?.ifEmpty { null }?.let { since -> item {
        Text("Counted since ${dayText(since, "d MMMM yyyy")}. Someone who comes on two days counts as two visitors. Your own visits are left out.", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 16.dp))
    } }
}

@Composable
private fun Kpi(label: String, value: String, now: Long?, prev: Long?, sub: String, modifier: Modifier) {
    Column(modifier.padding(horizontal = 16.dp, vertical = 13.dp)) {
        Text(label, color = C.mut, fontSize = 13.sp)
        Text(value, color = C.text, fontSize = 26.sp, fontWeight = FontWeight.Bold)
        if (now != null && prev != null && prev > 0) {
            val p = Math.round((now - prev) * 100.0 / prev)
            Row { Text("${if (p >= 0) "▲" else "▼"} ${kotlin.math.abs(p)}%", color = if (p >= 0) C.ok else C.err, fontSize = 13.sp, fontWeight = FontWeight.Bold); Text(" vs ${fmtNum(prev)}", color = C.mut, fontSize = 13.sp) }
        } else Text(sub, color = C.mut, fontSize = 13.sp)
    }
}

class ChartBar(val label: String, val long: String, val v: Long, val note: String, val off: Boolean)

/** Columns; tap or slide a finger over them to read one. Without a finger the line above shows the total. */
@Composable
private fun TapChart(title: String, bars: List<ChartBar>) {
    var on by remember(bars.size, title) { mutableStateOf<Int?>(null) }
    val top = bars.maxOfOrNull { it.v }?.coerceAtLeast(1) ?: 1
    val b = on?.let { bars.getOrNull(it) }
    Text(title, color = C.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
    Text(if (b != null) listOf(b.long, if (b.off) "not yet" else "${fmtNum(b.v)} views", if (b.off) "" else b.note).filter { it.isNotEmpty() }.joinToString(" · ")
        else bars.maxByOrNull { it.v }?.takeIf { it.v > 0 }?.let { "Best: ${it.long}, ${fmtNum(it.v)} views" } ?: "Nothing yet",
        color = if (b != null) C.text else C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 2.dp, bottom = 12.dp))
    fun at(x: Float, w: Int) = (x / w * bars.size).toInt().coerceIn(0, bars.lastIndex)
    Row(Modifier.fillMaxWidth().height(140.dp)
        .semantics { contentDescription = "$title: " + bars.filter { !it.off && it.v > 0 }.joinToString { "${it.long} ${it.v}" } }
        .pointerInput(bars.size) { detectTapGestures { p -> on = at(p.x, size.width).let { if (it == on) null else it } } }
        .pointerInput(bars.size) { detectHorizontalDragGestures { c, _ -> on = at(c.position.x, size.width) } },
        verticalAlignment = Alignment.Bottom) {
        bars.forEachIndexed { i, x ->
            Box(Modifier.weight(1f).fillMaxHeight().padding(horizontal = if (bars.size > 40) 0.5.dp else 1.dp), contentAlignment = Alignment.BottomCenter) {
                if (!x.off && x.v > 0) Box(Modifier.widthIn(max = 26.dp).fillMaxWidth().fillMaxHeight((x.v.toFloat() / top).coerceAtLeast(0.015f))
                    .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp)).background(if (on == null || on == i) barColor else barColor.copy(alpha = 0.45f)))
            }
        }
    }
    HorizontalDivider(color = C.line)
    Row(Modifier.fillMaxWidth().padding(top = 5.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        val n = bars.size
        (if (n <= 7) bars else listOf(0, n / 3, 2 * n / 3, n - 1).map { bars[it] }).forEach { Text(it.label, color = C.mut, fontSize = 11.sp, maxLines = 1, textAlign = TextAlign.Center, modifier = if (n <= 7) Modifier.weight(1f) else Modifier) }
    }
}

@Composable
private fun TableRow(name: String, a: String, b: String, c: String, head: Boolean = false, onClick: (() -> Unit)? = null) {
    val color = if (head) C.mut else C.text; val size = if (head) 12.sp else 14.sp
    Row(Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(vertical = if (head) 0.dp else 11.dp).padding(bottom = if (head) 8.dp else 0.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(name, color = color, fontSize = size, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
        listOf(a, b, c).forEach { Text(it, color = color, fontSize = size, textAlign = TextAlign.End, modifier = Modifier.width(58.dp)) }
    }
}

private fun LazyListScope.ranked(title: String, rows: List<Pair<String, Long>>, total: Long, empty: String, hint: String? = null) = item {
    Section(title)
    Card(Modifier.fillMaxWidth()) {
        hint?.let { Text(it, color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(bottom = 10.dp)) }
        if (rows.isEmpty()) Text(empty, color = C.mut, fontSize = 14.sp)
        val max = rows.maxOfOrNull { it.second }?.coerceAtLeast(1) ?: 1
        rows.forEachIndexed { i, (name, n) ->
            if (i > 0) Spacer(Modifier.height(11.dp))
            Row {
                Text(name, color = C.text, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                Text(fmtNum(n), color = C.text, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                if (total > 0) Text("${Math.round(n * 100.0 / total)}%", color = C.mut, fontSize = 13.sp, textAlign = TextAlign.End, modifier = Modifier.width(42.dp))
            }
            Box(Modifier.padding(top = 5.dp).fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)).background(C.card2)) {
                if (n > 0) Box(Modifier.fillMaxWidth((n.toFloat() / max).coerceAtLeast(0.012f)).fillMaxHeight().clip(RoundedCornerShape(4.dp)).background(barColor))
            }
        }
    }
}
