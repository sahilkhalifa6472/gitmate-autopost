package site.gitmate.dashboard

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.KeyboardArrowRight
import androidx.compose.material3.*
import androidx.compose.runtime.*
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

/** Run one API call with a toast; reloads the screen after. */
@Composable
fun rememberAction(l: Loader? = null): (suspend () -> Any?, String) -> Unit {
    val scope = rememberCoroutineScope()
    return { call, ok -> scope.launch { try { call(); Toast.msg = ok; l?.refresh() } catch (e: Exception) { Toast.msg = e.message } } }
}

@Composable
fun BackTitle(text: String, sub: String? = null, onBack: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = onBack, modifier = Modifier.offset(x = (-12).dp)) { Icon(Icons.Filled.ArrowBack, "Back", tint = C.text) }
        Title(text, sub)
    }
}

// ---------------- Login ----------------
@Composable
fun LoginScreen(onDone: () -> Unit) {
    val scope = rememberCoroutineScope()
    var pw by remember { mutableStateOf("") }
    var base by remember { mutableStateOf(Api.base) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var adv by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().statusBarsPadding().imePadding().padding(24.dp), verticalArrangement = Arrangement.Center) {
        Text(">_", fontFamily = Mono, fontSize = 44.sp, color = C.fg, fontWeight = FontWeight.Bold)
        Text("git.mate", fontSize = 32.sp, fontWeight = FontWeight.Bold, color = C.text)
        Text("Dashboard · Instagram + YouTube", color = C.mut, fontSize = 14.sp)
        Spacer(Modifier.height(28.dp))
        Field(pw, { pw = it }, "Dashboard password", password = true)
        if (adv) { Spacer(Modifier.height(8.dp)); Field(base, { base = it }, "Dashboard URL") }
        err?.let { Spacer(Modifier.height(10.dp)); ErrorBox(it) }
        Spacer(Modifier.height(14.dp))
        Btn(if (busy) "Logging in…" else "Log in", Modifier.fillMaxWidth(), primary = true, enabled = pw.isNotEmpty() && !busy) {
            busy = true; err = null
            scope.launch {
                try { Api.login(pw, base); onDone() } catch (e: Exception) { err = e.message }
                busy = false
            }
        }
        Text(if (adv) "Hide URL" else "Change dashboard URL", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp).clickable { adv = !adv })
    }
}

// ---------------- Inbox ----------------
@Composable
fun InboxScreen() {
    val l = rememberLoader { Api.get("/api/inbox") }
    val convos = l.data?.optJSONArray("convos").objs()
    var open by remember { mutableStateOf<String?>(null) }
    Page(l) {
        item { Title("Inbox", "Instagram DMs · reply works within 24h of their last message") }
        if (l.data != null && convos.isEmpty()) item { Empty("No DMs found.") }
        items(convos, key = { it.optString("id") }) { c ->
            ConvoCard(c, open == c.optString("id"), { open = if (open == c.optString("id")) null else c.optString("id") }) { l.refresh() }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
fun ConvoCard(c: JSONObject, expanded: Boolean, toggle: () -> Unit, sent: () -> Unit) {
    val msgs = c.optJSONArray("messages").objs()
    var text by remember { mutableStateOf("") }
    val act = rememberAction()
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).clickable(onClick = toggle).padding(14.dp).animateContentSize()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("@${c.optString("username", "user")}", color = C.text, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, modifier = Modifier.weight(1f))
            if (c.optBoolean("can_reply")) { Pill("open", C.ok); Spacer(Modifier.width(6.dp)) }
            Text(ago(c.str("updated_time")), color = C.mut, fontSize = 12.sp)
        }
        if (!expanded) Text(msgs.lastOrNull()?.optString("text") ?: "", color = C.mut, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp))
        else {
            Spacer(Modifier.height(8.dp))
            msgs.forEach { m ->
                val me = m.optBoolean("me")
                Box(Modifier.fillMaxWidth(), contentAlignment = if (me) Alignment.CenterEnd else Alignment.CenterStart) {
                    Text(m.optString("text"), color = if (me) C.onFg else C.text, fontSize = 14.sp,
                        modifier = Modifier.padding(vertical = 3.dp).widthIn(max = 280.dp).clip(RoundedCornerShape(14.dp))
                            .background(if (me) C.fg else C.card2).padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
            if (c.optBoolean("can_reply") && c.str("user_id") != null) {
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Field(text, { text = it }, "Reply", Modifier.weight(1f))
                    Spacer(Modifier.width(8.dp))
                    Btn("Send", primary = true, enabled = text.isNotBlank()) {
                        val t = text; text = ""
                        act({ Api.post("/api/inbox", jo("recipient_id" to c.str("user_id"), "username" to c.str("username"), "text" to t)); sent() }, "Sent to @${c.optString("username")}")
                    }
                }
            }
        }
    }
}

// ---------------- YouTube ----------------
@Composable
fun YouTubeScreen() {
    val ctx = LocalContext.current
    val l = rememberLoader { Api.get("/api/youtube") }
    val d = l.data
    val act = rememberAction(l)
    var slots by remember(d) { mutableStateOf(d?.optJSONArray("slots")?.let { a -> (0 until a.length()).joinToString(",") { a.optString(it) } } ?: "") }
    Page(l) {
        item { Title("YouTube", d?.str("channel_title")?.let { "Channel: $it" } ?: "Shorts auto-upload") }
        if (d != null) {
            item {
                Card {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(if (d.optBoolean("connected")) "Connected" else "Not connected", color = if (d.optBoolean("connected")) C.ok else C.err, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        Btn("Open channel") { openUrl(ctx, "https://www.youtube.com/channel/${d.optString("channel_id")}") }
                    }
                    Spacer(Modifier.height(8.dp))
                    SwitchRow("Auto-upload Shorts", "Every posted reel goes to YouTube in the next slot", d.optBoolean("enabled")) { v -> act({ Api.post("/api/youtube", jo("enabled" to v)) }, if (v) "Auto-upload ON" else "Auto-upload off") }
                    val cb = d.optJSONObject("comment_bot")
                    SwitchRow("Comment bot", "Link comment + replies on Shorts", cb?.optBoolean("comments") == true) { v -> act({ Api.post("/api/youtube", jo("comments" to v)) }, if (v) "Comment bot ON" else "Comment bot off") }
                    Spacer(Modifier.height(8.dp))
                    Field(slots, { slots = it }, "Slots IST, e.g. 13:00,17:30")
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Btn("Save slots", Modifier.weight(1f)) { act({ Api.post("/api/youtube", jo("slots" to slots)) }, "Slots saved") }
                        Btn("Upload next now", Modifier.weight(1f), primary = true) { act({ Api.post("/api/youtube", jo("run" to true)) }, "YouTube run done") }
                    }
                }
            }
            item { Label("Uploads") }
            val items = d.optJSONArray("items").objs().reversed()
            if (items.isEmpty()) item { Empty("No uploads from the dashboard yet.") }
            items(items, key = { it.optInt("id") }) { y ->
                Row(Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(RoundedCornerShape(16.dp)).background(C.card)
                    .clickable { y.str("yt_id")?.let { openUrl(ctx, "https://www.youtube.com/shorts/$it") } }.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    NetImage(y.str("yt_id")?.let { "https://i.ytimg.com/vi/$it/mqdefault.jpg" }, Modifier.size(64.dp, 40.dp).clip(RoundedCornerShape(8.dp)))
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(y.optString("title"), color = C.text, fontSize = 13.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(y.str("error") ?: y.str("publish_at")?.let { "Goes public ${istTime(it)} IST" } ?: "", color = if (y.str("error") != null) C.err else C.mut, fontSize = 11.sp, maxLines = 1)
                    }
                    Text("#${y.optInt("id")}", color = C.mut, fontFamily = Mono, fontSize = 12.sp)
                }
            }
        }
    }
}

// ---------------- More ----------------
@Composable
fun MoreScreen(open: (String) -> Unit, onLogout: () -> Unit) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 120.dp)) {
        Title("More", "git.mate app v${BuildConfig.VERSION_NAME}")
        listOf(
            Triple("settings", "Posting settings", "Pause, posts per day, time windows, run now"),
            Triple("autoreply", "Auto-reply", "Comment → link replies, DMs, keyword"),
            Triple("orders", "Orders", "\$9 feature orders + free repos"),
            Triple("logs", "Logs", "Every run, post and error"),
        ).forEach { (k, t, s) -> MenuRow(t, s) { open(k) } }
        Label("Theme")
        Segmented(listOf("system" to "Auto", "light" to "Light", "dark" to "Dark"), ThemeState.mode, { ThemeState.mode = it; Api.saveTheme(it) })
        Label("App")
        MenuRow("Check for update", "Installed: v${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})") { UpdateCheck.trigger++ }
        MenuRow("Open web dashboard", Api.base.removePrefix("https://")) { openUrl(ctx, Api.base) }
        MenuRow("Log out", null) { onLogout() }
    }
}

@Composable
fun MenuRow(title: String, sub: String?, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(RoundedCornerShape(18.dp)).background(C.card).clickable(onClick = onClick).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = C.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            if (sub != null) Text(sub, color = C.mut, fontSize = 12.sp)
        }
        Icon(Icons.Filled.KeyboardArrowRight, null, tint = C.mut)
    }
}

// ---------------- Settings ----------------
@Composable
fun SettingsScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/settings") }
    val d = l.data
    val act = rememberAction(l)
    var ppd by remember(d) { mutableStateOf(d?.optInt("posts_per_day", 1) ?: 1) }
    var windows by remember(d) { mutableStateOf(d?.optJSONArray("windows")?.let { a -> (0 until a.length()).joinToString(",") { i -> a.optJSONArray(i).let { "${it.optInt(0)}-${it.optInt(1)}" } } } ?: "") }
    var tz by remember(d) { mutableStateOf(d?.optString("timezone") ?: "") }
    Page(l) {
        item { BackTitle("Posting", d?.str("username")?.let { "@$it" }, onBack) }
        if (d != null) item {
            Card {
                SwitchRow("Auto-posting", if (d.optBoolean("paused")) "Paused" else "Running", !d.optBoolean("paused")) { on -> act({ Api.post("/api/settings", jo("paused" to !on)) }, if (on) "Resumed" else "Paused") }
                Row(Modifier.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Posts per day", color = C.text, modifier = Modifier.weight(1f))
                    Btn("−") { if (ppd > 0) ppd-- }
                    Text("$ppd", fontFamily = Mono, color = C.text, fontSize = 18.sp, modifier = Modifier.padding(horizontal = 14.dp))
                    Btn("+") { if (ppd < 5) ppd++ }
                }
                Field(windows, { windows = it }, "Time windows (hours), e.g. 7-9,9-11")
                Spacer(Modifier.height(8.dp))
                Field(tz, { tz = it }, "Timezone")
                Spacer(Modifier.height(12.dp))
                Btn("Save", Modifier.fillMaxWidth(), primary = true) { act({ Api.post("/api/settings", jo("posts_per_day" to ppd, "windows" to windows, "timezone" to tz)) }, "Settings saved") }
            }
            Spacer(Modifier.height(12.dp))
            Card {
                Text("Run now", color = C.text, fontWeight = FontWeight.SemiBold)
                Text("Runs the posting engine once (same as the 5-minute cron).", color = C.mut, fontSize = 12.sp)
                Spacer(Modifier.height(10.dp))
                Btn("Run now", Modifier.fillMaxWidth()) { act({ Api.post("/api/run", JSONObject()) }, "Run finished") }
            }
        }
    }
}

// ---------------- Auto-reply ----------------
@Composable
fun AutoReplyScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/autoreply") }
    val c = l.data?.optJSONObject("config")
    val act = rememberAction(l)
    var kw by remember(c) { mutableStateOf(c?.optString("keyword") ?: "") }
    fun set(k: String, v: Boolean) = act({ Api.post("/api/autoreply", jo(k to v)) }, "Saved")
    Page(l) {
        item { BackTitle("Auto-reply", c?.let { "${it.optInt("sent_total")} sent in total" }, onBack) }
        if (c != null) {
            item {
                Card {
                    SwitchRow("Comments → reply", "People who comment the keyword get the link", c.optBoolean("enabled")) { set("enabled", it) }
                    SwitchRow("DM keyword reply", "Keyword in a DM gets the latest links", c.optBoolean("dm_enabled")) { set("dm_enabled", it) }
                    SwitchRow("Reply to every comment", null, c.optBoolean("reply_all")) { set("reply_all", it) }
                    SwitchRow("Link in public reply", "Use while DMs are blocked", c.optBoolean("link_in_comment")) { set("link_in_comment", it) }
                    SwitchRow("Link comment on every post", null, c.optBoolean("pin_comment")) { set("pin_comment", it) }
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Field(kw, { kw = it }, "Keyword", Modifier.weight(1f)); Spacer(Modifier.width(8.dp))
                        Btn("Save") { act({ Api.post("/api/autoreply", jo("keyword" to kw)) }, "Keyword saved") }
                    }
                    Spacer(Modifier.height(10.dp))
                    Btn("Run now", Modifier.fillMaxWidth(), primary = true) { act({ Api.post("/api/autoreply", jo("action" to "run")) }, "Auto-reply run done") }
                    c.str("last_error")?.let { Spacer(Modifier.height(8.dp)); ErrorBox(it) }
                }
            }
            item { Label("Activity") }
            items(l.data?.optJSONArray("events").objs().take(80)) { e ->
                val st = e.optString("status")
                Row(Modifier.padding(vertical = 5.dp)) {
                    Text(ago(e.str("at")), color = C.mut, fontSize = 11.sp, modifier = Modifier.width(58.dp))
                    Text("@${e.optString("username")}: ${e.optString("text").take(80)}", color = C.text, fontSize = 13.sp, modifier = Modifier.weight(1f))
                    Pill(st, if (st == "sent") C.ok else if (st == "failed") C.err else C.mut)
                }
            }
        }
    }
}

// ---------------- Orders ----------------
@Composable
fun OrdersScreen(onBack: () -> Unit) {
    val ctx = LocalContext.current
    val l = rememberLoader { Api.get("/api/orders") }
    val act = rememberAction(l)
    val orders = l.data?.optJSONArray("orders").objs().sortedByDescending { it.optString("updated_at") }
    val free = l.data?.optJSONArray("free").objs().filter { it.optString("status") == "new" }
    Page(l) {
        item { BackTitle("Orders", "${orders.count { it.optString("status") in listOf("asked", "proof") }} waiting · ${free.size} free repos new", onBack) }
        item { Label("Paid orders") }
        if (l.data != null && orders.isEmpty()) item { Empty("No orders yet.") }
        items(orders, key = { "o" + it.optString("id") }) { o ->
            val st = o.optString("status")
            Card(Modifier.padding(bottom = 8.dp).fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("@${o.optString("user", "user")}", color = C.text, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                    Pill(st, when (st) { "proof" -> C.warn; "confirmed", "made", "live" -> C.ok; "rejected" -> C.err; else -> C.mut })
                }
                o.str("repo")?.let { r -> Text(r, color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp).clickable { openUrl(ctx, r) }) }
                o.str("date")?.let { Text("📅 $it", color = C.mut, fontSize = 12.sp) }
                o.optJSONArray("proof").objs().forEach { p -> Text("Proof: ${p.optString("kind")} ${p.str("note") ?: ""}", color = C.mut, fontSize = 12.sp, modifier = Modifier.clickable { openUrl(ctx, p.str("url")) }) }
                if (st == "proof" || st == "asked") {
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Btn("Confirm", Modifier.weight(1f), primary = true) { act({ Api.post("/api/orders", jo("action" to "confirm", "id" to o.optString("id"))) }, "Confirmed") }
                        Btn("Reject", Modifier.weight(1f), danger = true) { act({ Api.post("/api/orders", jo("action" to "reject", "id" to o.optString("id"))) }, "Rejected") }
                    }
                }
            }
        }
        item { Label("Free repos (new)") }
        items(free, key = { "f" + it.optString("repo") }) { f ->
            Card(Modifier.padding(bottom = 8.dp).fillMaxWidth()) {
                Text(f.optString("repo"), color = C.text, fontSize = 13.sp, modifier = Modifier.clickable { openUrl(ctx, f.optString("repo")) })
                Text("@${f.optString("user", "user")} · ${ago(f.str("at"))}", color = C.mut, fontSize = 12.sp)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Btn("Featured", Modifier.weight(1f)) { act({ Api.post("/api/orders", jo("action" to "free", "repo" to f.optString("repo"), "status" to "featured")) }, "Marked featured") }
                    Btn("Dismiss", Modifier.weight(1f), danger = true) { act({ Api.post("/api/orders", jo("action" to "free", "repo" to f.optString("repo"), "status" to "dismissed")) }, "Dismissed") }
                }
            }
        }
    }
}

// ---------------- Logs ----------------
@Composable
fun LogsScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/logs?n=300") }
    Page(l) {
        item { BackTitle("Logs", "Newest first", onBack) }
        items(l.data?.optJSONArray("logs").objs()) { e ->
            val lv = e.optString("level")
            Row(Modifier.padding(vertical = 6.dp)) {
                Text(lv, color = when (lv) { "ok" -> C.ok; "error" -> C.err; "warn" -> C.warn; else -> C.mut }, fontFamily = Mono, fontSize = 11.sp, modifier = Modifier.width(44.dp))
                Column(Modifier.weight(1f)) {
                    Text(e.optString("msg"), color = C.text, fontSize = 13.sp)
                    Text(istTime(e.str("at")) + " IST", color = C.mut, fontSize = 11.sp)
                }
            }
        }
    }
}
