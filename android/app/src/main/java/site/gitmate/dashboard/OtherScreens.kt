package site.gitmate.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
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
import androidx.compose.material.icons.automirrored.filled.*

/** Run one API call with a toast; reloads the screen after. */
@Composable
fun rememberAction(l: Loader? = null): (suspend () -> Any?, String) -> Unit {
    val scope = rememberCoroutineScope()
    return { call, ok -> scope.launch { try { call(); Toast.msg = ok; l?.refresh() } catch (e: Exception) { Toast.msg = e.message } } }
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
        Text(">_", fontFamily = Mono, fontSize = 30.sp, color = C.onFg, fontWeight = FontWeight.Bold,
            modifier = Modifier.clip(RoundedCornerShape(18.dp)).background(C.fg).padding(horizontal = 16.dp, vertical = 8.dp))
        Spacer(Modifier.height(20.dp))
        Text("git.mate", fontSize = 34.sp, fontWeight = FontWeight.Bold, color = C.text)
        Text("Your Instagram + YouTube control room", color = C.mut, fontSize = 15.sp)
        Spacer(Modifier.height(32.dp))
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
        Text(if (adv) "Hide URL" else "Change dashboard URL", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 16.dp).clickable { adv = !adv })
    }
}

// ---------------- Inbox ----------------
@Composable
fun InboxScreen(open: (JSONObject) -> Unit, openAutoReply: () -> Unit) {
    val l = rememberLoader { Api.get("/api/inbox") }
    val ar = rememberLoader { Api.get("/api/autoreply") }
    Page(l) { inboxContent(l.data, ar.data, open, openAutoReply) }
}

fun LazyListScope.inboxContent(d: JSONObject?, ar: JSONObject?, open: (JSONObject) -> Unit, openAutoReply: () -> Unit) {
    val convos = d?.optJSONArray("convos").objs()
    val openCount = convos.count { it.optBoolean("can_reply") }
    item { Header("Inbox", if (d == null) null else "$openCount chats you can reply to now") }
    ar?.optJSONObject("config")?.let { c ->
        item {
            Card(Modifier.fillMaxWidth(), pad = 6) {
                RowItem(Icons.Filled.AutoMode, "Auto-reply is ${if (c.optBoolean("enabled")) "ON" else "OFF"}",
                    "${fmtNum(c.optLong("sent_total"))} links sent · keyword \"${c.optString("keyword")}\"", if (c.optBoolean("enabled")) C.ok else C.mut, onClick = openAutoReply)
            }
            Spacer(Modifier.height(10.dp))
        }
    }
    if (d != null && convos.isEmpty()) item { Empty("No DMs found.") }
    items(convos, key = { it.optString("id") }) { c -> ConvoRow(c) { open(c) } }
}

@Composable
fun ConvoRow(c: JSONObject, onClick: () -> Unit) {
    val last = c.optJSONArray("messages").objs().lastOrNull()
    val name = c.optString("username", "user")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).clickable(onClick = onClick).padding(vertical = 10.dp, horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Box {
            Avatar(name)
            if (c.optBoolean("can_reply")) Box(Modifier.align(Alignment.BottomEnd).size(14.dp).clip(CircleShape).background(C.bg).padding(2.dp).clip(CircleShape).background(C.ok))
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("@$name", color = C.text, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(ago(c.str("updated_time")), color = C.mut, fontSize = 12.sp)
            }
            Text((if (last?.optBoolean("me") == true) "You: " else "") + (last?.optString("text") ?: ""), color = if (last?.optBoolean("me") == false && c.optBoolean("can_reply")) C.text else C.mut,
                fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
        }
    }
}

@Composable
fun ChatScreen(c: JSONObject, onBack: () -> Unit) {
    val msgs = c.optJSONArray("messages").objs()
    var text by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val sent = remember { mutableStateListOf<String>() }
    val name = c.optString("username", "user")
    val list = rememberLazyListState()
    LaunchedEffect(msgs.size + sent.size) { list.scrollToItem(maxOf(0, msgs.size + sent.size - 1)) }
    Column(Modifier.fillMaxSize().imePadding()) {
        Box(Modifier.padding(horizontal = 16.dp)) { Header("@$name", if (c.optBoolean("can_reply")) "Active · you can reply" else "Reply window closed (24h rule)", onBack) }
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = list, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(msgs) { m -> Bubble(m.optString("text"), m.optBoolean("me"), istTime(m.str("at"))) }
            items(sent) { t -> Bubble(t, true, "just now") }
        }
        if (c.optBoolean("can_reply") && c.str("user_id") != null) Row(Modifier.fillMaxWidth().background(C.bg).navigationBarsPadding().padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Field(text, { text = it }, "Message…", Modifier.weight(1f))
            Spacer(Modifier.width(8.dp))
            Box(Modifier.size(52.dp).clip(CircleShape).background(if (text.isBlank()) C.card2 else C.fg).clickable(enabled = text.isNotBlank()) {
                val t = text; text = ""
                scope.launch {
                    try { Api.post("/api/inbox", jo("recipient_id" to c.str("user_id"), "username" to name, "text" to t)); sent.add(t) }
                    catch (e: Exception) { Toast.msg = e.message; text = t }
                }
            }, contentAlignment = Alignment.Center) { Icon(Icons.AutoMirrored.Filled.Send, "Send", tint = if (text.isBlank()) C.mut else C.onFg) }
        } else Text("Instagram only allows replies within 24 hours of their last message.", color = C.mut, fontSize = 12.sp,
            modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 16.dp))
    }
}

@Composable
fun Bubble(text: String, me: Boolean, time: String) {
    Column(Modifier.fillMaxWidth(), horizontalAlignment = if (me) Alignment.End else Alignment.Start) {
        Text(text, color = if (me) C.onFg else C.text, fontSize = 15.sp, lineHeight = 20.sp,
            modifier = Modifier.widthIn(max = 290.dp).clip(RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = if (me) 18.dp else 4.dp, bottomEnd = if (me) 4.dp else 18.dp))
                .background(if (me) C.fg else C.card).padding(horizontal = 14.dp, vertical = 9.dp))
        Text(time, color = C.mut, fontSize = 10.sp, modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp))
    }
}

// ---------------- More ----------------
@Composable
fun MoreScreen(open: (String) -> Unit, onLogout: () -> Unit) {
    val l = rememberLoader { Api.get("/api/settings") }
    val act = rememberAction(l)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 120.dp)) {
        MoreContent(l.data, open, onLogout) { paused -> act({ Api.post("/api/settings", jo("paused" to paused)) }, if (paused) "Auto-posting paused" else "Auto-posting resumed") }
    }
}

@Composable
fun MoreContent(s: JSONObject?, open: (String) -> Unit, onLogout: () -> Unit, setPaused: (Boolean) -> Unit) {
    val ctx = LocalContext.current
    Header("More")
    Card(pad = 16) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(">_", fontFamily = Mono, fontWeight = FontWeight.Bold, color = C.onFg, fontSize = 18.sp, modifier = Modifier.clip(RoundedCornerShape(14.dp)).background(C.fg).padding(horizontal = 12.dp, vertical = 8.dp))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text("@${s?.str("username") ?: "git.mate"}", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = C.text)
                Text(if (s?.optBoolean("ig_connected") == false) "Instagram not connected" else "Instagram connected", fontSize = 12.sp, color = if (s?.optBoolean("ig_connected") == false) C.err else C.ok)
            }
        }
        if (s != null) {
            HorizontalDivider(Modifier.padding(vertical = 10.dp), color = C.line)
            SwitchRow("Auto-posting", if (s.optBoolean("paused")) "Paused: nothing will post" else "${s.optInt("posts_per_day")} reel a day at the best time", !s.optBoolean("paused")) { setPaused(!it) }
        }
    }
    Section("Manage")
    Card(pad = 6) {
        RowItem(Icons.Filled.SmartDisplay, "YouTube", "Shorts auto-upload, times, comment bot", C.yt) { open("youtube") }
        RowItem(Icons.Filled.Schedule, "Posting time", "Reels per day, time windows, run now", Color(0xFF2563EB)) { open("settings") }
        RowItem(Icons.Filled.AutoMode, "Auto-reply", "Comment keyword → repo link", C.ok) { open("autoreply") }
        RowItem(Icons.Filled.Payments, "Orders", "\$9 feature orders + free repos", Color(0xFFD97706)) { open("orders") }
        RowItem(Icons.AutoMirrored.Filled.ReceiptLong, "Logs", "Every run, post and error", C.mut) { open("logs") }
    }
    Section("Theme")
    Segmented(listOf("system" to "Auto", "light" to "Light", "dark" to "Dark"), ThemeState.mode, { ThemeState.mode = it; Api.saveTheme(it) })
    Section("App")
    Card(pad = 6) {
        RowItem(Icons.Filled.SystemUpdate, "Check for update", "Installed v${BuildConfig.VERSION_NAME}") { UpdateCheck.trigger++ }
        RowItem(Icons.Filled.Language, "Open web dashboard", Api.base.removePrefix("https://")) { openUrl(ctx, Api.base) }
        RowItem(Icons.AutoMirrored.Filled.Logout, "Log out", null, C.err) { onLogout() }
    }
}

// ---------------- YouTube ----------------
@Composable
fun YouTubeScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/youtube") }
    val act = rememberAction(l)
    Page(l) { youtubeContent(l.data, onBack, act) }
}

fun LazyListScope.youtubeContent(d: JSONObject?, onBack: () -> Unit, act: (suspend () -> Any?, String) -> Unit) {
    item { Header("YouTube", d?.str("channel_title")?.let { "Channel: $it" } ?: "Shorts auto-upload", onBack) }
    if (d == null) return
    item {
        val ctx = LocalContext.current
        var slots by remember(d) { mutableStateOf(d.optJSONArray("slots")?.let { a -> (0 until a.length()).joinToString(", ") { a.optString(it) } } ?: "") }
        Card {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconTile(Icons.Filled.SmartDisplay, C.yt, C.yt.copy(alpha = 0.12f))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(d.optString("channel_title", "YouTube"), color = C.text, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(4.dp))
                    Chip(if (d.optBoolean("connected")) "Connected" else "Not connected", if (d.optBoolean("connected")) C.ok else C.err)
                }
                Btn("Open") { openUrl(ctx, "https://www.youtube.com/channel/${d.optString("channel_id")}") }
            }
            HorizontalDivider(Modifier.padding(vertical = 10.dp), color = C.line)
            SwitchRow("Auto-upload Shorts", "Every posted reel is scheduled on YouTube", d.optBoolean("enabled")) { v -> act({ Api.post("/api/youtube", jo("enabled" to v)) }, if (v) "Auto-upload ON" else "Auto-upload off") }
            val cb = d.optJSONObject("comment_bot")
            SwitchRow("Comment bot", "Link comment + replies on every Short", cb?.optBoolean("comments") == true) { v -> act({ Api.post("/api/youtube", jo("comments" to v)) }, if (v) "Comment bot ON" else "Comment bot off") }
            Spacer(Modifier.height(10.dp))
            Field(slots, { slots = it }, "Upload times IST, e.g. 13:00, 17:30")
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Btn("Save times", Modifier.weight(1f)) { act({ Api.post("/api/youtube", jo("slots" to slots.replace(" ", ""))) }, "Times saved") }
                Btn("Upload next now", Modifier.weight(1f), primary = true) { act({ Api.post("/api/youtube", jo("run" to true)) }, "YouTube run done") }
            }
        }
    }
    item { Section("Uploads") }
    val items = d.optJSONArray("items").objs().reversed()
    if (items.isEmpty()) item { Empty("No uploads from the dashboard yet.") }
    items(items, key = { it.optInt("id") }) { y ->
        val ctx = LocalContext.current
        val err = y.str("error")
        val pub = parseIso(y.str("publish_at"))
        val live = pub != null && pub < System.currentTimeMillis()
        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp).clip(RoundedCornerShape(18.dp)).background(C.card)
            .clickable { y.str("yt_id")?.let { openUrl(ctx, "https://www.youtube.com/shorts/$it") } }.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            NetImage(y.str("yt_id")?.let { "https://i.ytimg.com/vi/$it/hqdefault.jpg" }, Modifier.size(54.dp, 92.dp).clip(RoundedCornerShape(10.dp)))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Chip(if (err != null) "Failed" else if (live) "Live" else "Scheduled", if (err != null) C.err else if (live) C.ok else C.warn)
                Text(y.optString("title").removeSuffix(" #shorts"), color = C.text, fontSize = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(vertical = 5.dp))
                Text(err ?: y.str("publish_at")?.let { (if (live) "Went live " else "Goes live ") + istTime(it) + " IST" } ?: "", color = if (err != null) C.err else C.mut, fontSize = 12.sp, maxLines = 2)
            }
        }
    }
}

// ---------------- Posting settings ----------------
@Composable
fun SettingsScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/settings") }
    val act = rememberAction(l)
    Page(l) { settingsContent(l.data, onBack, act) }
}

fun LazyListScope.settingsContent(d: JSONObject?, onBack: () -> Unit, act: (suspend () -> Any?, String) -> Unit) {
    item { Header("Posting time", d?.str("username")?.let { "@$it · audience ${d.optString("timezone")}" }, onBack) }
    if (d == null) return
    item {
        var ppd by remember(d) { mutableIntStateOf(d.optInt("posts_per_day", 1)) }
        var windows by remember(d) { mutableStateOf(d.optJSONArray("windows")?.let { a -> (0 until a.length()).joinToString(", ") { i -> a.optJSONArray(i).let { "${it.optInt(0)}-${it.optInt(1)}" } } } ?: "") }
        var tz by remember(d) { mutableStateOf(d.optString("timezone")) }
        Column {
            Card {
                SwitchRow("Auto-posting", if (d.optBoolean("paused")) "Paused" else "Running", !d.optBoolean("paused")) { on -> act({ Api.post("/api/settings", jo("paused" to !on)) }, if (on) "Resumed" else "Paused") }
                HorizontalDivider(Modifier.padding(vertical = 8.dp), color = C.line)
                Text("Reels per day", color = C.text, fontWeight = FontWeight.SemiBold)
                Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    (0..5).forEach { n -> FilterChip("$n", null, ppd == n) { ppd = n } }
                }
            }
            Section("When to post")
            Card {
                Text("A random time inside these hours (audience time) is picked, and hours that get more views are picked more often.", color = C.mut, fontSize = 13.sp)
                Spacer(Modifier.height(10.dp))
                Field(windows, { windows = it }, "Hour windows, e.g. 7-9, 9-11")
                Spacer(Modifier.height(8.dp))
                Field(tz, { tz = it }, "Audience timezone")
            }
            Spacer(Modifier.height(14.dp))
            Btn("Save", Modifier.fillMaxWidth(), primary = true) { act({ Api.post("/api/settings", jo("posts_per_day" to ppd, "windows" to windows.replace(" ", ""), "timezone" to tz)) }, "Settings saved") }
            Spacer(Modifier.height(8.dp))
            Btn("Run the posting engine now", Modifier.fillMaxWidth()) { act({ Api.post("/api/run", JSONObject()) }, "Run finished") }
        }
    }
}

// ---------------- Auto-reply ----------------
@Composable
fun AutoReplyScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/autoreply") }
    val act = rememberAction(l)
    Page(l) { autoReplyContent(l.data, onBack, act) }
}

fun LazyListScope.autoReplyContent(d: JSONObject?, onBack: () -> Unit, act: (suspend () -> Any?, String) -> Unit) {
    val c = d?.optJSONObject("config")
    item { Header("Auto-reply", c?.let { "${fmtNum(it.optLong("sent_total"))} links sent in total" }, onBack) }
    if (c == null) return
    fun set(k: String, v: Boolean) = act({ Api.post("/api/autoreply", jo(k to v)) }, "Saved")
    item {
        var kw by remember(c) { mutableStateOf(c.optString("keyword")) }
        Column {
            Card {
                SwitchRow("Reply to comments", "People who comment the keyword get the link", c.optBoolean("enabled")) { set("enabled", it) }
                SwitchRow("Reply to every comment", "Not only the keyword", c.optBoolean("reply_all")) { set("reply_all", it) }
                SwitchRow("Link in the public reply", "Use while DMs are blocked", c.optBoolean("link_in_comment")) { set("link_in_comment", it) }
                SwitchRow("Link comment on every post", null, c.optBoolean("pin_comment")) { set("pin_comment", it) }
                SwitchRow("DM keyword reply", "Keyword in a DM gets the latest links", c.optBoolean("dm_enabled")) { set("dm_enabled", it) }
            }
            Spacer(Modifier.height(12.dp))
            Card {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Field(kw, { kw = it }, "Keyword", Modifier.weight(1f)); Spacer(Modifier.width(8.dp))
                    Btn("Save") { act({ Api.post("/api/autoreply", jo("keyword" to kw)) }, "Keyword saved") }
                }
            }
            Spacer(Modifier.height(12.dp))
            Btn("Run auto-reply now", Modifier.fillMaxWidth(), primary = true) { act({ Api.post("/api/autoreply", jo("action" to "run")) }, "Auto-reply run done") }
            c.str("last_error")?.let { Spacer(Modifier.height(8.dp)); ErrorBox(it) }
        }
    }
    item { Section("Latest activity") }
    items(d.optJSONArray("events").objs().take(60)) { e ->
        val st = e.optString("status")
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(e.optString("username"), 36)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("@${e.optString("username")}", color = C.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Text(e.optString("text").take(80), color = C.mut, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Column(horizontalAlignment = Alignment.End) {
                Chip(if (st == "sent") "Sent" else if (st == "failed") "Failed" else "Skipped", if (st == "sent") C.ok else if (st == "failed") C.err else C.mut)
                Text(ago(e.str("at")), color = C.mut, fontSize = 10.sp)
            }
        }
    }
}

// ---------------- Orders ----------------
@Composable
fun OrdersScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/orders") }
    val act = rememberAction(l)
    Page(l) { ordersContent(l.data, onBack, act) }
}

fun LazyListScope.ordersContent(d: JSONObject?, onBack: () -> Unit, act: (suspend () -> Any?, String) -> Unit) {
    val orders = d?.optJSONArray("orders").objs().sortedByDescending { it.optString("updated_at") }
    val free = d?.optJSONArray("free").objs().filter { it.optString("status") == "new" }
    val waiting = orders.count { it.optString("status") in listOf("asked", "proof") }
    item { Header("Orders", "$waiting paid waiting · ${free.size} free repos new", onBack) }
    item { Section("Paid orders") }
    if (d != null && orders.isEmpty()) item { Empty("No orders yet.") }
    items(orders, key = { "o" + it.optString("id") }) { o ->
        val ctx = LocalContext.current
        val st = o.optString("status")
        Card(Modifier.padding(bottom = 10.dp).fillMaxWidth()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Avatar(o.optString("user", "user"), 38); Spacer(Modifier.width(10.dp))
                Text("@${o.optString("user", "user")}", color = C.text, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                Chip(when (st) { "asked" -> "Asked"; "proof" -> "Check payment"; "confirmed" -> "Booked"; "made" -> "Reel made"; "live" -> "Live"; else -> "Rejected" },
                    when (st) { "proof" -> C.warn; "confirmed", "made", "live" -> C.ok; "rejected" -> C.err; else -> C.mut })
            }
            o.str("repo")?.let { r -> Text(r.removePrefix("https://"), color = C.text, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp).clickable { openUrl(ctx, r) }) }
            o.str("date")?.let { Text("📅 Posts on $it", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp)) }
            o.optJSONArray("proof").objs().forEach { p -> Text("🧾 Proof (${p.optString("kind")}) ${p.str("note") ?: ""} · open", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp).clickable { openUrl(ctx, p.str("url")) }) }
            if (st == "proof" || st == "asked") {
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Btn("Confirm + book", Modifier.weight(1f), primary = true) { act({ Api.post("/api/orders", jo("action" to "confirm", "id" to o.optString("id"))) }, "Confirmed") }
                    Btn("Reject", Modifier.weight(1f), danger = true) { act({ Api.post("/api/orders", jo("action" to "reject", "id" to o.optString("id"))) }, "Rejected") }
                }
            }
        }
    }
    item { Section("Free repos from DMs") }
    if (d != null && free.isEmpty()) item { Empty("No new free repos.") }
    items(free, key = { "f" + it.optString("repo") }) { f ->
        val ctx = LocalContext.current
        Card(Modifier.padding(bottom = 10.dp).fillMaxWidth()) {
            Text(f.optString("repo").removePrefix("https://github.com/"), color = C.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { openUrl(ctx, f.optString("repo")) })
            Text("from @${f.optString("user", "user")} · ${ago(f.str("at"))}", color = C.mut, fontSize = 12.sp)
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Btn("Featured", Modifier.weight(1f)) { act({ Api.post("/api/orders", jo("action" to "free", "repo" to f.optString("repo"), "status" to "featured")) }, "Marked featured") }
                Btn("Dismiss", Modifier.weight(1f), danger = true) { act({ Api.post("/api/orders", jo("action" to "free", "repo" to f.optString("repo"), "status" to "dismissed")) }, "Dismissed") }
            }
        }
    }
}

// ---------------- Logs ----------------
@Composable
fun LogsScreen(onBack: () -> Unit) {
    val l = rememberLoader { Api.get("/api/logs?n=300") }
    Page(l) { logsContent(l.data, onBack) }
}

private var logFilter by mutableStateOf("all")

fun LazyListScope.logsContent(d: JSONObject?, onBack: () -> Unit) {
    val logs = d?.optJSONArray("logs").objs()
    item {
        Header("Logs", "Newest first", onBack)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 12.dp)) {
            FilterChip("All", null, logFilter == "all") { logFilter = "all" }
            FilterChip("Problems", logs.count { it.optString("level") in listOf("warn", "error") }, logFilter == "bad") { logFilter = "bad" }
            FilterChip("Done", null, logFilter == "ok") { logFilter = "ok" }
        }
    }
    val shown = when (logFilter) { "bad" -> logs.filter { it.optString("level") in listOf("warn", "error") }; "ok" -> logs.filter { it.optString("level") == "ok" }; else -> logs }
    items(shown) { e ->
        val lv = e.optString("level")
        val col = when (lv) { "ok" -> C.ok; "error" -> C.err; "warn" -> C.warn; else -> C.mut }
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(14.dp)).background(C.card).padding(12.dp)) {
            Box(Modifier.padding(top = 5.dp).size(8.dp).clip(CircleShape).background(col))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                var more by remember { mutableStateOf(false) }
                val full = e.optString("msg")
                Text(if (more) full else cleanLog(full), color = C.text, fontSize = 13.sp, lineHeight = 18.sp, maxLines = if (more) 40 else 3,
                    overflow = TextOverflow.Ellipsis, modifier = Modifier.clickable { more = !more })
                Text(istTime(e.str("at")) + " IST", color = C.mut, fontSize = 11.sp, modifier = Modifier.padding(top = 2.dp))
            }
        }
    }
}

/** "Token refresh failed, will retry: 400 https://... {"message":"Error validating..."}" -> "Token refresh failed, will retry: Error validating..." */
fun cleanLog(m: String): String {
    val json = Regex("\"message\":\"([^\"]+)\"").find(m)?.groupValues?.get(1)
    val head = m.substringBefore("{").replace(Regex("https?://\\S+"), "").replace(Regex("\\b\\d{3}\\b\\s*$"), "").trim().trimEnd(':', ' ')
    return if (json != null) "$head: ${json.substringBefore(" because").substringBefore(".")}" else head.ifEmpty { m }
}
