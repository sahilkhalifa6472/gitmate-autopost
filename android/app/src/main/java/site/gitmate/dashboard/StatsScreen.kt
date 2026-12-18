package site.gitmate.dashboard

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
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
                Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp) }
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
    val d = l.data
    Page(l) {
        item { Title("Stats", d?.str("updated_at")?.let { "Updated ${ago(it)} · pull down to refresh" } ?: "Instagram + YouTube views") }
        item {
            Segmented(listOf("all" to "Both", "ig" to "Instagram", "yt" to "YouTube"), platform, { platform = it })
            Spacer(Modifier.height(8.dp))
            Segmented(listOf("24h" to "24 hours", "48h" to "48 hours", "7d" to "7 days"), range, { range = it })
        }
        if (d != null && !d.optBoolean("ready")) item { Spacer(Modifier.height(16.dp)); Empty("Collecting the first numbers… pull down in a minute.") }
        if (d != null && d.optBoolean("ready")) {
            val totals = d.optJSONObject("totals") ?: JSONObject()
            val ps = if (platform == "all") listOf("ig", "yt") else listOf(platform)
            val gained = ps.sumOf { totals.optJSONObject(it)?.optLong("gained") ?: 0 }
            val total = ps.sumOf { totals.optJSONObject(it)?.optLong("views") ?: 0 }
            val newPosts = ps.sumOf { totals.optJSONObject(it)?.optLong("new_posts") ?: 0 }
            val rangeLabel = mapOf("24h" to "24h", "48h" to "48h", "7d" to "7 days")[range]
            item {
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Stat("Views · last $rangeLabel", "+" + fmtNum(gained), "$newPosts new post${if (newPosts == 1L) "" else "s"}", Modifier.weight(1f))
                    Stat("Total views", fmtNum(total), "all posts", Modifier.weight(1f))
                }
                if (platform == "all") {
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Stat("Instagram", "+" + fmtNum(totals.optJSONObject("ig")?.optLong("gained")), "${fmtNum(totals.optJSONObject("ig")?.optLong("views"))} total", Modifier.weight(1f).clickable { platform = "ig" }, C.ig)
                        Stat("YouTube", "+" + fmtNum(totals.optJSONObject("yt")?.optLong("gained")), "${fmtNum(totals.optJSONObject("yt")?.optLong("views"))} total", Modifier.weight(1f).clickable { platform = "yt" }, C.yt)
                    }
                }
            }
            val series = d.optJSONArray("series").objs().map { it.optLong("t") to it.optLong("v") }
            if (series.size >= 2) item {
                Spacer(Modifier.height(10.dp))
                Card {
                    Text("Total views over time", fontSize = 12.sp, color = C.mut)
                    Spacer(Modifier.height(8.dp))
                    LineChart(series, Modifier.fillMaxWidth().height(120.dp), when (platform) { "ig" -> C.ig; "yt" -> C.yt; else -> Color.White })
                }
            }
            if (d.optBoolean("partial")) item {
                Spacer(Modifier.height(10.dp))
                Text("Hourly history started ${istTime(d.str("history_from"))} IST, so older posts count from then. ${rangeLabel} numbers become exact once the history is that long.",
                    color = C.warn, fontSize = 12.sp)
            }
            item { Label("Top performing · last $rangeLabel") }
            val top = d.optJSONArray("top").objs()
            if (top.isEmpty()) item { Empty("No posts yet.") }
            items(top.withIndex().toList(), key = { (_, r) -> r.optString("platform") + r.optString("id") }) { (i, r) ->
                TopRow(i + 1, r) { openUrl(ctx, r.str("url")) }
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
fun TopRow(rank: Int, r: JSONObject, onClick: () -> Unit) {
    val p = r.optString("platform")
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).clickable(onClick = onClick).padding(10.dp).animateContentSize(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("$rank", fontFamily = Mono, color = if (rank <= 3) Color.White else C.mut, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.width(26.dp))
        NetImage(r.str("thumb"), Modifier.size(54.dp, 84.dp).clip(RoundedCornerShape(10.dp)))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(if (p == "yt") C.yt else C.ig))
                Spacer(Modifier.width(6.dp))
                Text(if (p == "yt") "YouTube" else "Instagram", fontSize = 11.sp, color = C.mut)
                if (r.optBoolean("new")) { Spacer(Modifier.width(6.dp)); Pill("NEW", C.ok) }
                Spacer(Modifier.weight(1f))
                Text(ago(r.str("posted_at")), fontSize = 11.sp, color = C.mut)
            }
            Text(r.optString("title"), color = C.text, fontSize = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(vertical = 3.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("+${fmtNum(r.num("gained"))}", color = C.ok, fontFamily = Mono, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Text("👁 ${fmtNum(r.num("views"))}", color = C.mut, fontSize = 12.sp)
                Text("♥ ${fmtNum(r.num("likes"))}", color = C.mut, fontSize = 12.sp)
                Text("💬 ${fmtNum(r.num("comments"))}", color = C.mut, fontSize = 12.sp)
            }
        }
    }
}
