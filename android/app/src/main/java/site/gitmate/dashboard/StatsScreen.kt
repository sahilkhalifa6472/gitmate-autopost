package site.gitmate.dashboard

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Loads JSON from the dashboard; refresh() reloads. Shared by every screen. */
class Loader(private val scope: kotlinx.coroutines.CoroutineScope, private val fetch: suspend (Boolean) -> JSONObject) {
    var data by mutableStateOf<JSONObject?>(null)
    var error by mutableStateOf<String?>(null)
    var loading by mutableStateOf(false)
    fun refresh(force: Boolean = false) {
        scope.launch {
            loading = true
            try { data = fetch(force); error = null } catch (e: Exception) { error = e.message ?: "Network error" }
            loading = false
        }
    }
}

@Composable
fun rememberLoader(vararg keys: Any?, fetch: suspend (Boolean) -> JSONObject): Loader {
    val scope = rememberCoroutineScope()
    val l = remember(*keys) { Loader(scope, fetch) }
    LaunchedEffect(l) { l.refresh() }
    return l
}

/** Screen scaffold: pull to refresh + list with bottom space for the tab bar. */
@Composable
fun Page(l: Loader, content: LazyListScope.() -> Unit) {
    PullToRefreshBox(isRefreshing = l.loading && l.data != null, onRefresh = { l.refresh(true) }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp)) {
            content()
            l.error?.let { e -> item { Spacer(Modifier.height(12.dp)); ErrorBox(e) } }
            if (l.data == null && l.loading) item {
                Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = C.fg, strokeWidth = 2.dp) }
            }
        }
    }
}

@Composable
fun StatsScreen() {
    var platform by rememberSaveable { mutableStateOf("all") }
    var range by rememberSaveable { mutableStateOf("24h") }
    val l = rememberLoader(platform, range) { force -> Api.get("/api/stats?platform=$platform&range=$range&limit=30" + if (force) "&refresh=1" else "") }
    val ctx = LocalContext.current
    Page(l) { statsContent(l.data, platform, range, { platform = it }, { range = it }) { openUrl(ctx, it) } }
}

private val RANGE_TEXT = mapOf("24h" to "24 hours", "48h" to "48 hours", "7d" to "7 days")
private fun pColor(p: String) = when (p) { "ig" -> C.ig; "yt" -> C.yt; else -> C.fg }
private fun pName(p: String) = when (p) { "ig" -> "Instagram"; "yt" -> "YouTube"; else -> "Both" }

/** Stats home content (separate from loading so it can be previewed/screenshotted). */
fun LazyListScope.statsContent(d: JSONObject?, platform: String, range: String, onPlatform: (String) -> Unit, onRange: (String) -> Unit, open: (String?) -> Unit) {
    item {
        Row(Modifier.padding(top = 8.dp, bottom = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Insights", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = C.text)
                Text(d?.str("updated_at")?.let { "Updated ${ago(it)} · pull down to refresh" } ?: "Instagram + YouTube", fontSize = 13.sp, color = C.mut)
            }
            ThemeButton()
        }
        PlatformTabs(platform, onPlatform)
        Spacer(Modifier.height(8.dp))
        Segmented(listOf("24h" to "24h", "48h" to "48h", "7d" to "7 days"), range, onRange)
    }
    if (d == null) return
    if (!d.optBoolean("ready")) { item { Spacer(Modifier.height(16.dp)); Empty("Collecting the first numbers… pull down in a minute.") }; return }

    val totals = d.optJSONObject("totals") ?: JSONObject()
    val ps = if (platform == "all") listOf("ig", "yt") else listOf(platform)
    fun t(p: String, k: String) = totals.optJSONObject(p)?.optLong(k) ?: 0L
    val gained = ps.sumOf { t(it, "gained") }
    val total = ps.sumOf { t(it, "views") }
    val newPosts = ps.sumOf { t(it, "new_posts") }
    val prev = if (ps.all { totals.optJSONObject(it)?.has("prev") == true }) ps.sumOf { t(it, "prev") } else null
    val top = d.optJSONArray("top").objs()
    val rt = RANGE_TEXT[range] ?: range

    // 1. hero: views in this range
    item {
        Spacer(Modifier.height(14.dp))
        Card(pad = 18) {
            Text("Views in the last $rt", fontSize = 13.sp, color = C.mut)
            Row(verticalAlignment = Alignment.Bottom) {
                Text(fmtNum(gained), fontSize = 46.sp, fontWeight = FontWeight.Bold, color = C.text, fontFamily = Mono)
                Spacer(Modifier.width(10.dp))
                if (prev != null && prev > 0) {
                    val pct = ((gained - prev) * 100.0 / prev).toInt()
                    Text((if (pct >= 0) "▲ " else "▼ ") + "${kotlin.math.abs(pct)}%", color = if (pct >= 0) C.ok else C.err,
                        fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 10.dp))
                }
            }
            prev?.let { Text("vs ${fmtNum(it)} in the $rt before", fontSize = 12.sp, color = C.mut) }
            Text("${fmtNum(total)} views all time  ·  $newPosts new post${if (newPosts == 1L) "" else "s"}", fontSize = 12.sp, color = C.mut)
            if (platform == "all" && gained > 0) {
                Spacer(Modifier.height(16.dp))
                SplitBar(t("ig", "gained"), t("yt", "gained"))
            }
        }
    }
    // 2. per platform cards (tap to filter)
    if (platform == "all") item {
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            listOf("ig", "yt").forEach { p ->
                PlatformCard(p, t(p, "gained"), t(p, "views"), t(p, "posts"), top.firstOrNull { it.optString("platform") == p }, Modifier.weight(1f)) { onPlatform(p) }
            }
        }
    }
    // 3. views per hour / day
    val bars = bucketGains(d.optJSONArray("series").objs().map { it.optLong("t") to it.optLong("v") }, range)
    if (bars.count { it.second > 0 } >= 2) item {
        Spacer(Modifier.height(10.dp))
        Card {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (range == "7d") "Views per day" else if (range == "48h") "Views every 2 hours" else "Views per hour", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = C.text, modifier = Modifier.weight(1f))
                Text("peak ${fmtNum(bars.maxOf { it.second })}", fontSize = 12.sp, color = C.mut)
            }
            Spacer(Modifier.height(12.dp))
            BarChart(bars, range, pColor(platform), Modifier.fillMaxWidth().height(130.dp))
        }
    }
    // 4. simple insights in words
    val insights = buildList {
        top.firstOrNull()?.let { r ->
            val share = if (gained > 0) (r.optLong("gained") * 100 / gained) else 0
            add("🔥" to "\"${short(r.optString("title"), 40)}\" is your best ${if (r.optString("platform") == "yt") "Short" else "reel"} right now: +${fmtNum(r.num("gained"))} views ($share% of all).")
        }
        if (platform == "all" && gained > 0) {
            val ig = t("ig", "gained"); val yt = t("yt", "gained")
            val (big, small) = if (ig >= yt) "Instagram" to "YouTube" else "YouTube" to "Instagram"
            add("📊" to "$big brings ${maxOf(ig, yt) * 100 / gained}% of your views, $small ${minOf(ig, yt) * 100 / gained}%.")
        }
        if (prev != null && prev > 0) add((if (gained >= prev) "📈" to "Views are up ${fmtNum(gained - prev)} vs the $rt before." else "📉" to "Views are down ${fmtNum(prev - gained)} vs the $rt before."))
        val fresh = top.filter { it.optBoolean("new") }
        if (fresh.isNotEmpty()) add("🆕" to "${fresh.size} new post${if (fresh.size > 1) "s" else ""} in this time, best: \"${short(fresh.first().optString("title"), 32)}\" (+${fmtNum(fresh.first().num("gained"))}).")
        if (d.optBoolean("partial")) add("⏳" to "History started ${istTime(d.str("history_from"))} IST, so older posts count from then. The $rt numbers get exact once history is that long.")
    }
    if (insights.isNotEmpty()) item {
        Spacer(Modifier.height(10.dp))
        Card {
            Text("What's happening", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = C.text)
            insights.forEach { (icon, text) ->
                Row(Modifier.padding(top = 10.dp)) {
                    Text(icon, fontSize = 15.sp, modifier = Modifier.width(28.dp))
                    Text(text, fontSize = 13.sp, color = C.text, lineHeight = 18.sp)
                }
            }
        }
    }
    // 5. top performing
    item { Label("Top performing · last $rt") }
    if (top.isEmpty()) item { Empty("No posts yet.") }
    top.firstOrNull()?.let { first -> item(key = "top1") { TopHero(first) { open(first.str("url")) }; Spacer(Modifier.height(10.dp)) } }
    val maxGain = top.firstOrNull()?.optLong("gained")?.coerceAtLeast(1) ?: 1
    items(top.drop(1).withIndex().toList(), key = { (_, r) -> r.optString("platform") + r.optString("id") }) { (i, r) ->
        TopRow(i + 2, r, maxGain) { open(r.str("url")) }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
fun ThemeButton() {
    val dark = ThemeState.isDark
    Box(Modifier.size(42.dp).clip(CircleShape).background(C.card).clickable { ThemeState.mode = if (dark) "light" else "dark"; Api.saveTheme(ThemeState.mode) },
        contentAlignment = Alignment.Center) { Text(if (dark) "☀" else "☾", fontSize = 18.sp, color = C.text) }
}

@Composable
fun PlatformTabs(selected: String, onSelect: (String) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("all", "ig", "yt").forEach { p ->
            val on = p == selected
            val c = pColor(p)
            Row(
                Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(if (on) c.copy(alpha = if (p == "all") 1f else 0.14f) else C.card)
                    .border(1.5.dp, if (on) c else C.line, RoundedCornerShape(14.dp)).clickable { onSelect(p) }.padding(vertical = 11.dp),
                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
            ) {
                if (p != "all") { Box(Modifier.size(9.dp).clip(CircleShape).background(c)); Spacer(Modifier.width(6.dp)) }
                Text(pName(p), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = if (on && p == "all") C.onFg else C.text)
            }
        }
    }
}

@Composable
fun SplitBar(ig: Long, yt: Long) {
    val sum = (ig + yt).coerceAtLeast(1)
    val igF = (ig.toFloat() / sum).coerceIn(0.02f, 0.98f)
    Row(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(50))) {
        Box(Modifier.weight(igF).fillMaxHeight().background(C.ig))
        Box(Modifier.weight(1 - igF).fillMaxHeight().background(C.yt))
    }
    Spacer(Modifier.height(8.dp))
    Row {
        Legend(C.ig, "Instagram", "${fmtNum(ig)} · ${ig * 100 / sum}%", Modifier.weight(1f))
        Legend(C.yt, "YouTube", "${fmtNum(yt)} · ${yt * 100 / sum}%", Modifier.weight(1f))
    }
}

@Composable
fun Legend(c: Color, name: String, value: String, modifier: Modifier = Modifier) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(c)); Spacer(Modifier.width(6.dp))
        Text(name, fontSize = 12.sp, color = C.mut); Spacer(Modifier.width(6.dp))
        Text(value, fontSize = 12.sp, color = C.text, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun PlatformCard(p: String, gained: Long, total: Long, posts: Long, best: JSONObject?, modifier: Modifier, onClick: () -> Unit) {
    val c = pColor(p)
    Column(modifier.clip(RoundedCornerShape(20.dp)).background(C.card).border(1.dp, C.line, RoundedCornerShape(20.dp)).clickable(onClick = onClick)) {
        Box(Modifier.fillMaxWidth().height(4.dp).background(c))
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(c)); Spacer(Modifier.width(6.dp))
                Text(pName(p), fontSize = 13.sp, color = C.text, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.height(6.dp))
            Text("+" + fmtNum(gained), fontSize = 24.sp, fontWeight = FontWeight.Bold, color = C.text, fontFamily = Mono)
            Text("${fmtNum(total)} total · $posts posts", fontSize = 11.sp, color = C.mut, maxLines = 1)
            if (best != null) {
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    NetImage(best.str("thumb"), Modifier.size(26.dp, 40.dp).clip(RoundedCornerShape(6.dp)))
                    Spacer(Modifier.width(8.dp))
                    Column {
                        Text("Best", fontSize = 10.sp, color = C.mut)
                        Text(best.optString("title"), fontSize = 11.sp, color = C.text, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 13.sp)
                    }
                }
            }
        }
    }
}

/** Views gained per bucket from the cumulative series: 24h = per hour, 48h = per 2h, 7d = per day. */
fun bucketGains(series: List<Pair<Long, Long>>, range: String): List<Pair<Long, Long>> {
    if (series.size < 2) return emptyList()
    val size = when (range) { "7d" -> 24 * 3600_000L; "48h" -> 2 * 3600_000L; else -> 3600_000L }
    val n = when (range) { "7d" -> 7; else -> 24 }
    val end = series.last().first
    val start = end - n * size
    val out = LongArray(n)
    for (i in 1 until series.size) {
        val (t, v) = series[i]; val g = (v - series[i - 1].second).coerceAtLeast(0)
        if (t <= start) continue
        out[((t - start - 1) / size).toInt().coerceIn(0, n - 1)] += g
    }
    return out.mapIndexed { i, g -> (start + (i + 1) * size) to g }
}

@Composable
fun BarChart(bars: List<Pair<Long, Long>>, range: String, color: Color, modifier: Modifier) {
    val maxV = bars.maxOf { it.second }.coerceAtLeast(1)
    val anim by androidx.compose.animation.core.animateFloatAsState(1f, androidx.compose.animation.core.tween(600), label = "bars")
    val fmt = java.text.SimpleDateFormat(if (range == "7d") "EEE" else "ha", java.util.Locale.US).apply { timeZone = java.util.TimeZone.getTimeZone("Asia/Kolkata") }
    Column(modifier) {
        Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(if (bars.size > 10) 3.dp else 8.dp), verticalAlignment = Alignment.Bottom) {
            bars.forEachIndexed { i, (_, v) ->
                val last = i == bars.lastIndex
                Box(Modifier.weight(1f).fillMaxHeight((v.toFloat() / maxV * anim).coerceAtLeast(0.02f))
                    .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp)).background(if (last) color else color.copy(alpha = 0.45f)))
            }
        }
        Spacer(Modifier.height(6.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            val idx = if (bars.size > 10) listOf(0, bars.size / 3, 2 * bars.size / 3, bars.lastIndex) else bars.indices.toList()
            idx.forEach { i ->
                val start = bars[i].first - if (range == "7d") 1 else (bars[1].first - bars[0].first)
                Text(if (i == bars.lastIndex && range != "7d") "now" else fmt.format(java.util.Date(start)).lowercase(), fontSize = 10.sp, color = C.mut, maxLines = 1)
            }
        }
    }
}

@Composable
fun TopHero(r: JSONObject, onClick: () -> Unit) {
    val p = r.optString("platform")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.card).border(1.5.dp, pColor(p).copy(alpha = 0.6f), RoundedCornerShape(22.dp))
        .clickable(onClick = onClick).padding(12.dp)) {
        Box {
            NetImage(r.str("thumb"), Modifier.size(104.dp, 168.dp).clip(RoundedCornerShape(14.dp)))
            Text("#1", color = C.onFg, fontWeight = FontWeight.Bold, fontSize = 13.sp,
                modifier = Modifier.padding(6.dp).clip(RoundedCornerShape(8.dp)).background(C.fg).padding(horizontal = 7.dp, vertical = 2.dp))
        }
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f).heightIn(min = 168.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(pColor(p))); Spacer(Modifier.width(6.dp))
                Text(pName(p), fontSize = 12.sp, color = C.mut)
                if (r.optBoolean("new")) { Spacer(Modifier.width(6.dp)); Pill("NEW", C.ok) }
            }
            Text(r.optString("title"), color = C.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
            Spacer(Modifier.weight(1f).heightIn(min = 8.dp))
            Text("+${fmtNum(r.num("gained"))} views", color = C.ok, fontFamily = Mono, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text("${fmtNum(r.num("views"))} total · ♥ ${fmtNum(r.num("likes"))} · 💬 ${fmtNum(r.num("comments"))}", color = C.mut, fontSize = 12.sp)
            Text("Posted ${ago(r.str("posted_at"))}  ·  tap to open", color = C.mut, fontSize = 11.sp, modifier = Modifier.padding(top = 2.dp))
        }
    }
}

@Composable
fun TopRow(rank: Int, r: JSONObject, maxGain: Long, onClick: () -> Unit) {
    val p = r.optString("platform")
    val frac = (r.optLong("gained").toFloat() / maxGain).coerceIn(0f, 1f)
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).clickable(onClick = onClick).padding(10.dp).animateContentSize(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("$rank", fontFamily = Mono, color = if (rank <= 3) C.text else C.mut, fontWeight = FontWeight.Bold, fontSize = 15.sp, modifier = Modifier.width(26.dp))
        NetImage(r.str("thumb"), Modifier.size(46.dp, 72.dp).clip(RoundedCornerShape(10.dp)))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(7.dp).clip(CircleShape).background(pColor(p))); Spacer(Modifier.width(5.dp))
                Text(pName(p), fontSize = 11.sp, color = C.mut)
                if (r.optBoolean("new")) { Spacer(Modifier.width(6.dp)); Pill("NEW", C.ok) }
                Spacer(Modifier.weight(1f))
                Text(ago(r.str("posted_at")), fontSize = 11.sp, color = C.mut)
            }
            Text(r.optString("title"), color = C.text, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(vertical = 3.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f).height(6.dp).clip(RoundedCornerShape(50)).background(C.card2)) {
                    Box(Modifier.fillMaxWidth(frac.coerceAtLeast(0.02f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(pColor(p)))
                }
                Spacer(Modifier.width(10.dp))
                Text("+${fmtNum(r.num("gained"))}", color = C.text, fontFamily = Mono, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Text("${fmtNum(r.num("views"))} total · ♥ ${fmtNum(r.num("likes"))} · 💬 ${fmtNum(r.num("comments"))}", color = C.mut, fontSize = 11.sp)
        }
    }
}

private fun short(s: String, n: Int) = if (s.length <= n) s else s.take(n).trimEnd() + "…"
