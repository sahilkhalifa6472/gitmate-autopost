package site.gitmate.dashboard

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

// ---- shared pieces ----

/** A question before a step that people see or that can't be undone. */
data class Ask(val title: String, val text: String, val yes: String, val danger: Boolean = false, val run: () -> Unit)

@Composable
fun AskDialog(a: Ask?, close: () -> Unit) {
    if (a == null) return
    AlertDialog(
        onDismissRequest = close, containerColor = C.card,
        title = { Text(a.title, color = C.text, fontWeight = FontWeight.Bold, fontSize = 19.sp) },
        text = { Text(a.text, color = C.mut, fontSize = 15.sp) },
        confirmButton = { Btn(a.yes, primary = !a.danger, danger = a.danger) { close(); a.run() } },
        dismissButton = { Btn("Cancel") { close() } },
    )
}

@Composable
fun rememberSiteLoader(): Loader {
    val scope = rememberCoroutineScope()
    val l = remember { Loader(scope) { Site.load() }.also { it.data = Site.data } }
    LaunchedEffect(l) { l.refresh() }
    return l
}

/** One site screen: shows the login until the owner is logged in to the website. */
@Composable
fun SitePage(content: LazyListScope.(JSONObject?, Loader) -> Unit) {
    if (!Site.loggedIn) { SiteLogin(); return }
    val l = rememberSiteLoader()
    Page(l) { content(Site.data ?: l.data, l) }
}

@Composable
fun SiteLogin() {
    val scope = rememberCoroutineScope()
    var pw by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 120.dp)) {
        Header("Site", "Admin of gitmate.site")
        Card(Modifier.fillMaxWidth(), pad = 18) {
            IconTile(Icons.Filled.Lock)
            Text("Log in to the website once", color = C.text, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 12.dp))
            Text("Use the same password as on the website's admin page. The phone stays logged in after that.", color = C.mut, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp, bottom = 14.dp))
            Field(pw, { pw = it }, "Website admin password", password = true)
            err?.let { Spacer(Modifier.height(10.dp)); ErrorBox(it) }
            Spacer(Modifier.height(12.dp))
            Btn(if (busy) "Logging in…" else "Log in", Modifier.fillMaxWidth(), primary = true, enabled = pw.isNotEmpty() && !busy) {
                busy = true; err = null
                scope.launch { try { Site.login(pw) } catch (e: Exception) { err = e.message ?: "No connection" }; busy = false }
            }
        }
    }
}

private fun sold(o: JSONObject) = o.optString("status") in listOf("paid", "approved", "live")
private fun money(v: Double) = "$" + if (v == Math.floor(v)) v.toLong().toString() else String.format(java.util.Locale.US, "%.2f", v)
private fun many(n: Int, one: String) = "$n $one" + if (n == 1) "" else "s"
private fun stars(o: JSONObject?) = "★ " + fmtNum(o?.num("stars"))

private class St(val label: String, val color: Color, val next: String?, val button: String, val hint: String)
private fun orderState(s: String) = when (s) {
    "unpaid" -> St("Waiting for payment", C.warn, "paid", "Payment received", "Check PayPal / UPI for this order code, then confirm.")
    "paid" -> St("Paid", if (ThemeState.isDark) Color(0xFF93B4FF) else Color(0xFF1D4ED8), "approved", "Approve", "Listing is live and the reel gets its date. Check the repo, then approve.")
    "approved" -> St("Approved", C.ok, "live", "Reel is posted", "Mark it done once the reel is on Instagram.")
    "live" -> St("Done", C.ok, null, "", "Listing and reel are both out.")
    else -> St("Rejected", C.err, null, "", "Rejected or refunded.")
}
private fun repoColor(s: String) = when (s) { "live" -> C.ok; "draft" -> C.warn; else -> C.mut }
private fun repoLabel(s: String) = when (s) { "live" -> "Live"; "draft" -> "Draft"; else -> "Hidden" }

// ---- Site home ----
@Composable
fun SiteScreen(open: (String, JSONObject?) -> Unit) = SitePage { d, _ -> siteHomeContent(d, open) }

fun LazyListScope.siteHomeContent(d: JSONObject?, open: (String, JSONObject?) -> Unit) {
    val s = d?.optJSONObject("settings")
    val locked = d?.optBoolean("locked") == true
    val live = s?.optString("mode") != "teaser"
    item {
        val ctx = LocalContext.current
        Header("Site", "gitmate.site", trailing = {
            Box(Modifier.size(42.dp).clip(CircleShape).background(C.card).border(1.dp, C.line, CircleShape).clickable { openUrl(ctx, Site.base + "/explore") }, contentAlignment = Alignment.Center) {
                Icon(Icons.AutoMirrored.Filled.OpenInNew, "View site", tint = C.text, modifier = Modifier.size(19.dp))
            }
        })
    }
    if (d == null || s == null) return
    val orders = d.optJSONArray("orders").objs()
    val repos = d.optJSONArray("repos").objs()
    val waitlist = d.optJSONArray("waitlist")?.length() ?: 0
    val paid = orders.filter { sold(it) }
    fun n(st: String) = orders.count { it.optString("status") == st }
    val drafts = repos.count { it.optString("status") == "draft" }

    item {
        val price = s.optDouble("price", 9.0); val regular = s.optDouble("regular", 19.0)
        val spots = s.optInt("offerSpots"); val left = if (spots > 0) maxOf(0, spots - paid.size) else null
        val offer = (parseIso(s.str("offerEndsAt")) ?: 0) > System.currentTimeMillis() && left != 0
        Card(Modifier.fillMaxWidth()) {
            Chip(if (!live) "Teaser page" else if (locked) "Countdown is on" else "Site is live", if (live && !locked) C.ok else C.warn)
            Text(if (!live) "Visitors see the teaser page. Turn the site on in Settings." else if (locked) "Opens by itself on ${istTime(d.str("opensAt"))} IST." else "Everyone can browse, search and order.",
                color = C.mut, fontSize = 14.sp, modifier = Modifier.padding(top = 8.dp))
            HorizontalDivider(Modifier.padding(vertical = 12.dp), color = C.line)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(money(if (offer) price else maxOf(price, regular)), color = C.text, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                if (offer && price < regular) Text(money(regular), color = C.mut, fontSize = 16.sp, textDecoration = TextDecoration.LineThrough, modifier = Modifier.padding(start = 8.dp))
                Spacer(Modifier.weight(1f))
                if (offer && left != null) Text("$left of $spots spots left", color = C.mut, fontSize = 13.sp)
            }
            if (offer && left != null) LinearProgressIndicator(progress = { (paid.size.toFloat() / spots).coerceIn(0f, 1f) }, color = C.fg, trackColor = C.card2,
                gapSize = 0.dp, drawStopIndicator = {}, modifier = Modifier.fillMaxWidth().padding(top = 10.dp).height(6.dp).clip(RoundedCornerShape(50)))
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Stat("Money earned", money(paid.sumOf { it.optDouble("amount", 0.0) }), many(paid.size, "paid order"), Modifier.weight(1f).clickable { open("site-orders", null) })
            Stat("Live listings", "${repos.count { it.optString("status") == "live" }}", "${repos.size} in total", Modifier.weight(1f).clickable { open("site-listings", null) })
        }
    }
    item {
        Spacer(Modifier.height(10.dp))
        Card(pad = 6) { RowItem(Icons.Filled.BarChart, "Analytics", "Visitors, top listings, clicks, searches") { open("site-analytics", null) } }
    }
    val todo = buildList {
        if (n("paid") > 0) add(listOf("${many(n("paid"), "paid order")} to approve", "Check the repo, then approve", "site-orders"))
        if (n("unpaid") > 0) add(listOf("${many(n("unpaid"), "order")} waiting for payment", "Money in PayPal / UPI? Confirm it", "site-orders"))
        if (d.optInt("reelsPending") > 0) add(listOf("${many(d.optInt("reelsPending"), "posted reel")} not on the site yet", "Add them as listings in one tap", "site-listings"))
        if (drafts > 0) add(listOf("${many(drafts, "draft listing")} not published", "Finish and publish, or delete", "site-listings"))
        if (s.str("indiaPay").isNullOrEmpty() || s.optDouble("inrRate", 0.0) <= 0) add(listOf("India payment is not set", "Buyers in India can't pay by UPI until you fill it", "site-settings"))
    }
    if (todo.isNotEmpty()) item {
        Section("Needs you")
        Card(pad = 6) { todo.forEach { (t, h, to) -> RowItem(when (to) { "site-orders" -> Icons.Filled.Payments; "site-settings" -> Icons.Filled.CurrencyRupee; else -> Icons.Filled.GridView }, t, h, C.warn) { open(to, null) } } }
    }
    item {
        Section("Manage")
        Card(pad = 6) {
            RowItem(Icons.Filled.Add, "Add repo", "Paste a GitHub link", C.ok) { open("site-edit", null) }
            RowItem(Icons.Filled.GridView, "Listings", "Edit, hide, feature, sync") { open("site-listings", null) }
            RowItem(Icons.Filled.Payments, "Site orders", "${n("unpaid") + n("paid") + n("approved")} open") { open("site-orders", null) }
            RowItem(Icons.Filled.Inbox, "Waitlist", many(waitlist, "email")) { open("site-waitlist", null) }
            RowItem(Icons.Filled.CollectionsBookmark, "Collections", "${d.optJSONArray("collections")?.length() ?: 0} groups of repos") { open("site-collections", null) }
            RowItem(Icons.Filled.Web, "Page design", "How listing pages look") { open("site-design", null) }
            RowItem(Icons.Filled.Settings, "Site settings", "Launch, prices, payments") { open("site-settings", null) }
            RowItem(Icons.AutoMirrored.Filled.Logout, "Log out of the site", "The dashboard stays logged in", C.err) { Site.logout(); Toast.msg = "Logged out of the website" }
        }
    }
}

// ---- Listings ----
@Composable
fun SiteListingsScreen(onBack: () -> Unit, open: (String, JSONObject?) -> Unit) {
    val scope = rememberCoroutineScope()
    var importing by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    SitePage { d, l ->
        siteListingsContent(d, onBack, open, importing, busy,
            sync = { r -> scope.launch {
                Toast.msg = "Updating ${r.optString("name")}…"
                try { Site.post("refresh", jo("slug" to r.optString("slug"))); Toast.msg = "${r.optString("name")}: GitHub numbers updated"; l.refresh() } catch (e: Exception) { Toast.msg = e.message }
            } },
            addReels = { scope.launch {
                busy = true; var total = 0
                try {
                    for (i in 0 until 40) {
                        importing = "$total added so far, keep this page open…"
                        val j = Site.post("reels", JSONObject())
                        total += j.optInt("added")
                        val errs = strs(j.optJSONArray("errors"))
                        if (errs.any { Regex("403|429|rate", RegexOption.IGNORE_CASE).containsMatchIn(it) }) { importing = "$total added. GitHub's hourly limit is reached, try again in an hour."; break }
                        if (j.optInt("pending") <= 0 || (j.optInt("added") == 0 && errs.isEmpty())) { importing = "Done, ${many(total, "new listing")}."; break }
                    }
                } catch (e: Exception) { importing = e.message }
                busy = false; l.refresh()
            } })
    }
}

fun LazyListScope.siteListingsContent(d: JSONObject?, onBack: () -> Unit, open: (String, JSONObject?) -> Unit, importing: String?, busy: Boolean, sync: (JSONObject) -> Unit, addReels: () -> Unit) {
    val repos = d?.optJSONArray("repos").objs()
    fun has(r: JSONObject, f: String) = f == "all" || r.optString("status") == f || (f == "featured" && r.optBoolean("featured"))
    fun n(f: String) = repos.count { has(it, f) }
    item { Header("Listings", if (d == null) null else "${n("live")} live on the site", onBack, trailing = { Btn("+ Add repo", primary = true) { open("site-edit", null) } }) }
    if (d == null) return
    val left = d.optInt("reelsPending")
    if (left > 0 || importing != null) item {
        Card(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
            Text(if (left > 0) "${many(left, "posted reel")} not on the site yet" else "Reels are on the site", color = C.text, fontWeight = FontWeight.SemiBold)
            Text(importing ?: "Each one becomes a live listing with GitHub numbers, screenshots and the reel.", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 2.dp))
            if (left > 0) { Spacer(Modifier.height(10.dp)); Btn(if (busy) "Adding…" else "Add them", primary = true, enabled = !busy) { addReels() } }
        }
    }
    item {
        Field(Site.search, { Site.search = it }, "Search ${repos.size} listings")
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("all" to "All", "live" to "Live", "draft" to "Drafts", "hidden" to "Hidden", "featured" to "Featured").forEach { (v, t) -> FilterChip(t, n(v), Site.filter == v) { Site.filter = v } }
        }
    }
    val q = Site.search.trim().lowercase()
    val list = repos.filter { has(it, Site.filter) && (q.isEmpty() || "${it.optString("name")} ${it.optString("repo")} ${it.optString("hook")} ${it.optString("category")}".lowercase().contains(q)) }
    if (list.isEmpty()) item { Empty("No listing matches.") }
    items(list, key = { "r" + it.optString("slug") }) { r ->
        Row(Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(RoundedCornerShape(18.dp)).background(C.card).border(1.dp, C.line, RoundedCornerShape(18.dp))
            .clickable { open("site-edit", r) }.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            NetImage(Site.thumb(r), Modifier.size(64.dp).clip(RoundedCornerShape(12.dp)))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(r.optString("name"), color = C.text, fontSize = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    if (r.optBoolean("featured")) Icon(Icons.Filled.Star, "Featured", tint = Color(0xFFF5B301), modifier = Modifier.padding(start = 4.dp).size(16.dp))
                }
                Text(r.optString("hook").ifEmpty { "No hook yet" }, color = C.mut, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Row(Modifier.padding(top = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Chip(repoLabel(r.optString("status")), repoColor(r.optString("status")))
                    Text(stars(r.optJSONObject("gh")), color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(start = 8.dp))
                }
            }
            IconButton({ sync(r) }) { Icon(Icons.Filled.Sync, "Update GitHub numbers of ${r.optString("name")}", tint = C.mut, modifier = Modifier.size(20.dp)) }
        }
    }
}

// ---- Add / edit a listing ----
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SiteEditScreen(init: JSONObject?, onBack: () -> Unit) {
    if (!Site.loggedIn) { SiteLogin(); return }
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var r by remember { mutableStateOf(init?.copy()) }
    var oldSlug by remember { mutableStateOf(init?.optString("slug") ?: "") }
    var link by remember { mutableStateOf("") }
    var img by remember { mutableStateOf("") }
    var features by remember { mutableStateOf(strs(init?.optJSONArray("features")).joinToString("\n")) }
    var busy by remember { mutableStateOf(false) }
    var dirty by remember { mutableStateOf(false) }
    var more by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var ask by remember { mutableStateOf<Ask?>(null) }
    val leave = { if (dirty) ask = Ask("Leave without saving?", "Your changes will be lost.", "Leave", true) { onBack() } else onBack() }
    BackHandler { leave() }
    fun run(f: suspend () -> Unit) { busy = true; err = null; scope.launch { try { f() } catch (e: Exception) { err = e.message ?: "No connection" }; busy = false } }
    fun set(k: String, v: Any?) { r = r?.copy()?.apply { put(k, v ?: JSONObject.NULL) }; dirty = true }
    fun save(status: String, done: String) = run {
        val body = r!!.copy().put("status", status).put("features", JSONArray(features.lines().map { it.trim() }.filter { it.isNotEmpty() }))
        // an empty design choice means "same as the site"
        for (k in listOf("tplDesktop", "tplPhone")) if (body.str(k).isNullOrEmpty()) body.remove(k)
        val saved = Site.post("repo", jo("action" to "save", "repo" to body, "oldSlug" to oldSlug)).getJSONObject("repo")
        r = saved; oldSlug = saved.optString("slug"); features = strs(saved.optJSONArray("features")).joinToString("\n"); dirty = false
        Toast.msg = "${saved.optString("name")} $done"
        try { Site.load() } catch (_: Exception) {}
    }

    val cur = r
    Column(Modifier.fillMaxSize().imePadding()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 24.dp)) {
            if (cur == null) {
                Header("Add a repo", "Paste the GitHub link, the rest is filled in", leave)
                Card(Modifier.fillMaxWidth()) {
                    Field(link, { link = it }, "GitHub link")
                    Spacer(Modifier.height(12.dp))
                    Btn(if (busy) "Reading GitHub…" else "Get details", Modifier.fillMaxWidth(), primary = true, enabled = link.isNotBlank() && !busy) {
                        run {
                            val j = Site.post("repo", jo("action" to "draft", "link" to link.trim()))
                            val x = j.getJSONObject("repo")
                            r = x; features = strs(x.optJSONArray("features")).joinToString("\n"); dirty = true
                            oldSlug = if (j.optBoolean("existing")) x.optString("slug") else ""
                            if (j.optBoolean("existing")) Toast.msg = "Already listed, you are editing it"
                        }
                    }
                    err?.let { Spacer(Modifier.height(10.dp)); ErrorBox(it) }
                }
                Text("Stars, screenshots and features come from GitHub. You write one short hook and publish.", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(16.dp))
            } else {
                Header(cur.optString("name").ifEmpty { "New listing" }, "${cur.optString("repo")} · ${stars(cur.optJSONObject("gh"))}", leave, trailing = {
                    if (oldSlug.isNotEmpty() && cur.optString("status") == "live") IconButton({ openUrl(ctx, "${Site.base}/r/$oldSlug") }) { Icon(Icons.AutoMirrored.Filled.OpenInNew, "Open page", tint = C.text) }
                    else Chip(if (oldSlug.isEmpty()) "Not saved" else repoLabel(cur.optString("status")), if (oldSlug.isEmpty()) C.warn else repoColor(cur.optString("status")))
                })
                Card(Modifier.fillMaxWidth()) {
                    Text("Card text", color = C.text, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    listOf("hook" to "Hook (short, like the reel)", "name" to "Name", "about" to "One-line description").forEach { (k, t) ->
                        Spacer(Modifier.height(8.dp)); Field(cur.str(k) ?: "", { set(k, it) }, t, lines = if (k == "about") 2 else 1)
                    }
                }
                Section("Screenshots")
                val images = strs(cur.optJSONArray("images")); val cover = cur.str("cover") ?: ""
                Text("Tap a picture to make it the cover", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(bottom = 8.dp))
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    images.forEachIndexed { i, u ->
                        Box(Modifier.size(150.dp, 112.dp).clip(RoundedCornerShape(14.dp)).border(if (u == cover) 3.dp else 1.dp, if (u == cover) C.fg else C.line, RoundedCornerShape(14.dp)).clickable { set("cover", u) }) {
                            NetImage(Site.abs(cur.optJSONObject("thumbs")?.str(u) ?: u), Modifier.fillMaxSize().padding(if (u == cover) 3.dp else 0.dp).clip(RoundedCornerShape(11.dp)))
                            if (u == cover) Text("Cover", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.BottomStart).padding(8.dp).clip(RoundedCornerShape(50)).background(Color(0xCC000000)).padding(horizontal = 8.dp, vertical = 2.dp))
                            Box(Modifier.align(Alignment.TopEnd).size(40.dp).clickable {
                                val rest = images.filter { it != u }
                                r = cur.copy().put("images", JSONArray(rest)).put("cover", if (u == cover) rest.firstOrNull() ?: "" else cover); dirty = true
                            }, contentAlignment = Alignment.Center) {
                                Box(Modifier.size(26.dp).clip(CircleShape).background(Color(0xB3000000)), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Close, "Remove picture ${i + 1}", tint = Color.White, modifier = Modifier.size(15.dp)) }
                            }
                        }
                    }
                }
                Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Field(img, { img = it }, "Add picture link (https://…)", Modifier.weight(1f)); Spacer(Modifier.width(8.dp))
                    Btn("Add", enabled = img.trim().startsWith("https://")) { val u = img.trim(); r = cur.copy().put("images", JSONArray(images + u)).put("cover", cover.ifEmpty { u }); dirty = true; img = "" }
                }
                Section("Page text")
                Card(Modifier.fillMaxWidth()) {
                    Field(cur.str("problem") ?: "", { set("problem", it) }, "The pain it fixes", lines = 2)
                    Spacer(Modifier.height(8.dp))
                    Field(features, { features = it; dirty = true }, "Features, one per line", lines = 5)
                    Spacer(Modifier.height(12.dp))
                    Pick("Category", cur.optString("category"), strs(Site.data?.optJSONArray("categories")).ifEmpty { listOf(cur.optString("category")) }.map { it to it }) { set("category", it) }
                    Pick("How hard to install", cur.optInt("ease", 4).toString(), listOf("5" to "1-click install", "4" to "Easy install", "3" to "Some setup", "2" to "Terminal needed", "1" to "Needs coding skills")) { set("ease", it.toInt()) }
                    Text("Works on", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp, bottom = 6.dp))
                    val on = strs(cur.optJSONArray("platforms"))
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        strs(Site.data?.optJSONArray("platforms")).ifEmpty { on }.forEach { p -> FilterChip(p, null, p in on) { set("platforms", JSONArray(if (p in on) on - p else on + p)) } }
                    }
                }
                Section("Reel and labels")
                Card(Modifier.fillMaxWidth()) {
                    Field(cur.str("reelUrl") ?: "", { set("reelUrl", it) }, "Reel link")
                    Spacer(Modifier.height(8.dp))
                    Field(cur.str("reelViews") ?: "", { set("reelViews", it) }, "Reel views, e.g. 23.1k")
                    Spacer(Modifier.height(8.dp))
                    SwitchRow("Featured (paid)", "Badge, ring and top of the feed", cur.optBoolean("featured")) { set("featured", it) }
                    SwitchRow("From our DMs", "Shows the DM label", cur.optBoolean("fromDm")) { set("fromDm", it) }
                }
                Section("More options", if (more) "Hide" else "Show") { more = !more }
                if (more) Card(Modifier.fillMaxWidth()) {
                    Field(cur.optString("slug"), { set("slug", it) }, "Page address: gitmate.site/r/…")
                    Text("Old links stop working if you change it.", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(vertical = 4.dp))
                    Field(cur.str("icon") ?: "", { set("icon", it) }, "App icon link")
                    Spacer(Modifier.height(8.dp))
                    val designs = listOf("" to "Same as the site") + siteDesigns(Site.data).map { it.optString("id") to it.optString("name") }
                    Pick("Page design on phones", cur.str("tplPhone") ?: "", designs) { set("tplPhone", it) }
                    Pick("Page design on PC", cur.str("tplDesktop") ?: "", designs) { set("tplDesktop", it) }
                    Text("Compare bar", color = C.text, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 14.dp))
                    val c = cur.optJSONObject("compare")
                    fun cmp(k: String, v: Any) = set("compare", (c?.copy() ?: jo("a" to "", "av" to "", "b" to cur.optString("name"), "bv" to "", "pct" to 50, "note" to "")).put(k, v))
                    listOf("a" to "Other app", "av" to "Its number, e.g. 380 GB", "b" to "This app", "bv" to "Its number, e.g. 200 GB", "note" to "Small note").forEach { (k, t) -> Spacer(Modifier.height(8.dp)); Field(c?.str(k) ?: "", { cmp(k, it) }, t) }
                    Spacer(Modifier.height(8.dp))
                    NumField(c?.opt("pct")?.toString() ?: "", { cmp("pct", it.toIntOrNull() ?: 0) }, "Bar length of this app (%)")
                }
                if (oldSlug.isNotEmpty()) Text("Delete this listing", color = C.err, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 18.dp).clip(RoundedCornerShape(10.dp)).clickable(enabled = !busy) {
                    ask = Ask("Delete ${cur.optString("name")}?", "The page disappears from the site and this can't be undone. To take it down for a while, use Hide.", "Delete", true) {
                        run { Site.post("repo", jo("action" to "delete", "slug" to oldSlug)); Toast.msg = "${cur.optString("name")} deleted"; try { Site.load() } catch (_: Exception) {}; onBack() }
                    }
                }.padding(8.dp))
            }
        }
        if (cur != null) {
            val live = oldSlug.isNotEmpty() && cur.optString("status") == "live"
            val hook = cur.optString("hook").isNotBlank()
            SaveBar(err ?: if (!hook) "Write a hook to publish" else null, err != null) {
                Btn(if (live) "Hide" else if (cur.optString("status") == "hidden") "Save" else "Save draft", Modifier.weight(1f), enabled = !busy) { if (live) save("hidden", "is hidden now") else save(if (oldSlug.isEmpty()) "draft" else cur.optString("status"), "saved") }
                Btn(if (busy) "Saving…" else if (live) "Save" else "Publish", Modifier.weight(2f), primary = true, enabled = !busy && hook) { save("live", if (live) "saved" else "is live") }
            }
        }
    }
    AskDialog(ask) { ask = null }
}

@Composable
private fun SaveBar(note: String?, bad: Boolean = false, buttons: @Composable RowScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().background(C.card)) {
        HorizontalDivider(color = C.line)
        if (note != null) Text(note, color = if (bad) C.err else C.mut, fontSize = 13.sp, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 10.dp))
        Row(Modifier.navigationBarsPadding().padding(horizontal = 16.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), content = buttons)
    }
}

@Composable
private fun NumField(value: String, onChange: (String) -> Unit, label: String, modifier: Modifier = Modifier) {
    var t by remember { mutableStateOf(value) }
    LaunchedEffect(value) { if ((t.toDoubleOrNull() ?: 0.0) != (value.toDoubleOrNull() ?: 0.0)) t = value }
    OutlinedTextField(t, { x -> if (x.all { it.isDigit() || it == '.' }) { t = x; onChange(x) } }, modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true,
        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Decimal), shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.fg, unfocusedBorderColor = C.line, focusedLabelColor = C.fg, cursorColor = C.fg))
}

/** A row that opens a list of choices. */
@Composable
fun Pick(label: String, value: String, options: List<Pair<String, String>>, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { open = true }.padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(label, color = C.text, fontSize = 15.sp, modifier = Modifier.weight(1f))
            Text(options.firstOrNull { it.first == value }?.second ?: value, color = C.mut, fontSize = 14.sp, maxLines = 1)
            Icon(Icons.Filled.UnfoldMore, null, tint = C.mut, modifier = Modifier.padding(start = 4.dp).size(18.dp))
        }
        DropdownMenu(open, { open = false }, containerColor = C.card) {
            options.forEach { (v, t) -> DropdownMenuItem({ Text(t, color = C.text) }, { open = false; onPick(v) }, trailingIcon = if (v == value) { { Icon(Icons.Filled.Check, null, tint = C.text) } } else null) }
        }
    }
}

// ---- Orders of the website ----
@Composable
fun SiteOrdersScreen(onBack: () -> Unit) {
    var ask by remember { mutableStateOf<Ask?>(null) }
    var busy by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    SitePage { d, l ->
        siteOrdersContent(d, busy, onBack) { o, status ->
            val id = o.optString("id"); val amount = money(o.optDouble("amount", 0.0))
            val go = { scope.launch { busy = id; try { Site.post("order", jo("id" to id, "status" to status)); Toast.msg = "$id: ${orderState(status).label}"; l.refresh() } catch (e: Exception) { Toast.msg = e.message }; busy = "" }; Unit }
            when (status) {
                "paid" -> ask = Ask("Got $amount for $id?", o.optJSONArray("repos").objs().joinToString(" and ") { it.optString("name").ifEmpty { it.optString("url") } } + " will go live on the site right away and the reel gets a date.", "Yes, received", false, go)
                "rejected" -> ask = Ask("Reject $id?", if (sold(o)) "They already paid $amount. This does not send money back: refund it in PayPal / UPI yourself. The listing stays until you hide it." else "The buyer's order page will show it as refunded.", "Reject", true, go)
                else -> go()
            }
        }
    }
    AskDialog(ask) { ask = null }
}

fun LazyListScope.siteOrdersContent(d: JSONObject?, busy: String, onBack: () -> Unit, set: (JSONObject, String) -> Unit) {
    val orders = d?.optJSONArray("orders").objs()
    fun has(o: JSONObject, f: String) = f == "all" || (if (f == "open") o.optString("status") in listOf("unpaid", "paid", "approved") else o.optString("status") == f)
    val paid = orders.filter { sold(it) }
    item { Header("Site orders", if (d == null) null else "${money(paid.sumOf { it.optDouble("amount", 0.0) })} earned from ${many(paid.size, "paid order")}", onBack) }
    if (d == null) return
    item {
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("open" to "Open", "unpaid" to "Waiting", "paid" to "Paid", "approved" to "Approved", "live" to "Done", "rejected" to "Rejected", "all" to "All").forEach { (v, t) -> FilterChip(t, orders.count { has(it, v) }, Site.orderFilter == v) { Site.orderFilter = v } }
        }
    }
    val list = orders.filter { has(it, Site.orderFilter) }
    if (list.isEmpty()) item { Empty("Nothing here. New orders from the site show up on this page.") }
    items(list, key = { "so" + it.optString("id") }) { o -> SiteOrderCard(o, busy == o.optString("id")) { set(o, it) } }
}

@Composable
private fun SiteOrderCard(o: JSONObject, busy: Boolean, set: (String) -> Unit) {
    val ctx = LocalContext.current; val clip = LocalClipboardManager.current
    val status = o.optString("status"); val st = orderState(status)
    fun copy(t: String) { clip.setText(AnnotatedString(t)); Toast.msg = "Copied $t" }
    Card(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(money(o.optDouble("amount", 0.0)), color = C.text, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text(o.optString("id"), color = C.mut, fontSize = 13.sp, fontFamily = Mono, modifier = Modifier.padding(start = 6.dp).clip(RoundedCornerShape(8.dp)).clickable { copy(o.optString("id")) }.padding(6.dp))
            Spacer(Modifier.weight(1f)); Chip(st.label, st.color)
        }
        Text(ago(o.str("createdAt")), color = C.mut, fontSize = 12.sp)
        val steps = listOf("unpaid" to "Ordered", "paid" to "Paid", "approved" to "Approved", "live" to "Reel out")
        val at = steps.indexOfFirst { it.first == status }
        if (at >= 0) Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            steps.forEachIndexed { i, (_, t) -> Column(Modifier.weight(1f)) {
                Box(Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(50)).background(if (i < at || status == "live") C.ok else if (i == at) C.warn else C.line))
                Text(t, color = if (i <= at) C.text else C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
            } }
        }
        Spacer(Modifier.height(10.dp))
        o.optJSONArray("repos").objs().forEach { r ->
            Row(Modifier.fillMaxWidth().padding(bottom = 6.dp).clip(RoundedCornerShape(12.dp)).background(C.card2).clickable { openUrl(ctx, r.str("url")) }.padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(r.str("name") ?: r.optString("url"), color = C.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("${r.optString("url").removePrefix("https://github.com/")} · ${stars(r)}", color = C.mut, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                if (r.optBoolean("free")) Pill("Free")
            }
        }
        o.str("payRef")?.let { Text("UPI reference: $it", color = C.text, fontSize = 14.sp, modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable { copy(it) }.padding(vertical = 6.dp)) }
        o.str("note")?.ifEmpty { null }?.let { Text("“$it”", color = C.text, fontSize = 14.sp, modifier = Modifier.padding(vertical = 4.dp)) }
        val ig = o.str("ig")?.removePrefix("@")?.ifEmpty { null }; val mail = o.str("email")?.ifEmpty { null }
        Row(Modifier.padding(top = 4.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ig?.let { Btn("@$it") { openUrl(ctx, "https://ig.me/m/${Api.enc(it)}") } }
            mail?.let { Btn(it) { openUrl(ctx, "mailto:$it?subject=${android.net.Uri.encode("git.mate order " + o.optString("id"))}") } }
        }
        Text(st.hint, color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
        if (st.next != null) Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Btn("Reject", Modifier.weight(1f), danger = true, enabled = !busy) { set("rejected") }
            Btn(if (busy) "Saving…" else st.button, Modifier.weight(2f), primary = true, enabled = !busy) { set(st.next) }
        }
    }
}

// ---- Waitlist ----
@Composable
fun SiteWaitlistScreen(onBack: () -> Unit) = SitePage { d, _ -> siteWaitlistContent(d, onBack) }

fun LazyListScope.siteWaitlistContent(d: JSONObject?, onBack: () -> Unit) {
    val rows = d?.optJSONArray("waitlist").let { a -> if (a == null) emptyList() else (0 until a.length()).mapNotNull { a.optJSONArray(it) }.map { it.optString(0) to it.optString(1) } }
    item {
        val clip = LocalClipboardManager.current
        Header("Waitlist", if (d == null) null else many(rows.size, "email"), onBack, trailing = {
            if (rows.isNotEmpty()) Btn("Copy all") { clip.setText(AnnotatedString("email,joined\n" + rows.joinToString("\n") { "${it.first},${it.second}" })); Toast.msg = "${rows.size} emails copied" }
        })
    }
    if (d != null && rows.isEmpty()) item { Empty("No emails yet.") }
    items(rows, key = { "w" + it.first }) { (e, t) ->
        Row(Modifier.fillMaxWidth().padding(vertical = 11.dp, horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(e, color = C.text, fontSize = 15.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(ago(t), color = C.mut, fontSize = 12.sp)
        }
        HorizontalDivider(color = C.line)
    }
}

// ---- Collections ----
@Composable
fun SiteCollectionsScreen(onBack: () -> Unit, open: (String, JSONObject?) -> Unit) = SitePage { d, _ -> siteCollectionsContent(d, onBack, open) }

fun LazyListScope.siteCollectionsContent(d: JSONObject?, onBack: () -> Unit, open: (String, JSONObject?) -> Unit) {
    val list = d?.optJSONArray("collections").objs()
    val bySlug = d?.optJSONArray("repos").objs().associateBy { it.optString("slug") }
    item { Header("Collections", "Hand-made groups of repos", onBack, trailing = { if (d != null) Btn("+ New", primary = true) { open("site-collection", jo("id" to "", "title" to "", "blurb" to "", "slugs" to JSONArray())) } }) }
    if (d != null && list.isEmpty()) item { Empty("No collections yet.") }
    items(list, key = { "c" + it.optString("id") }) { c ->
        val slugs = strs(c.optJSONArray("slugs"))
        Card(Modifier.fillMaxWidth().padding(bottom = 10.dp).clip(RoundedCornerShape(20.dp)).clickable { open("site-collection", c) }, pad = 14) {
            Text(c.optString("title"), color = C.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Text("${many(slugs.size, "repo")} · ${c.optString("blurb")}", color = C.mut, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                slugs.take(5).forEach { s -> NetImage(bySlug[s]?.let { Site.thumb(it) }, Modifier.size(54.dp, 42.dp).clip(RoundedCornerShape(10.dp))) }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SiteCollectionScreen(init: JSONObject, onBack: () -> Unit) {
    if (!Site.loggedIn) { SiteLogin(); return }
    val scope = rememberCoroutineScope()
    val id = init.optString("id")
    var title by remember { mutableStateOf(init.optString("title")) }
    var blurb by remember { mutableStateOf(init.optString("blurb")) }
    val slugs = remember { mutableStateListOf<String>().apply { addAll(strs(init.optJSONArray("slugs"))) } }
    var q by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var ask by remember { mutableStateOf<Ask?>(null) }
    val repos = Site.data?.optJSONArray("repos").objs()
    val dirty = title != init.optString("title") || blurb != init.optString("blurb") || slugs.toList() != strs(init.optJSONArray("slugs"))
    val leave = { if (dirty) ask = Ask("Leave without saving?", "Your changes will be lost.", "Leave", true) { onBack() } else onBack() }
    BackHandler { leave() }
    /** The website saves all collections at once: take the newest list, change only this one. */
    fun save(delete: Boolean) { busy = true; scope.launch {
        try {
            val all = Site.load().optJSONArray("collections").objs()
            val mine = jo("id" to id, "title" to title.trim(), "blurb" to blurb.trim(), "slugs" to JSONArray(slugs.toList()))
            val next = if (delete) all.filter { it.optString("id") != id } else if (id.isEmpty()) all + mine else all.map { if (it.optString("id") == id) mine else it }
            Site.post("collections", jo("collections" to JSONArray(next)))
            Toast.msg = if (delete) "Collection removed" else "Collection saved"
            try { Site.load() } catch (_: Exception) {}
            onBack()
        } catch (e: Exception) { Toast.msg = e.message }
        busy = false
    } }
    Column(Modifier.fillMaxSize().imePadding()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 24.dp)) {
            Header(if (id.isEmpty()) "New collection" else title.ifEmpty { "Collection" }, null, leave)
            Card(Modifier.fillMaxWidth()) { Field(title, { title = it }, "Title"); Spacer(Modifier.height(8.dp)); Field(blurb, { blurb = it }, "Short line") }
            Section("In this collection (${slugs.size})")
            if (slugs.isEmpty()) Text("Pick repos below.", color = C.mut, fontSize = 14.sp)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                slugs.toList().forEach { s -> FilterChip("${repos.firstOrNull { it.optString("slug") == s }?.optString("name") ?: s}  ✕", null, true) { slugs.remove(s) } }
            }
            Section("Add repos")
            Field(q, { q = it }, "Find a repo")
            Spacer(Modifier.height(10.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                repos.filter { it.optString("status") == "live" && it.optString("slug") !in slugs && it.optString("name").contains(q.trim(), true) }.take(18)
                    .forEach { r -> FilterChip("+ ${r.optString("name")}", null, false) { slugs.add(r.optString("slug")) } }
            }
            if (id.isNotEmpty()) Text("Remove collection", color = C.err, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 18.dp).clip(RoundedCornerShape(10.dp)).clickable(enabled = !busy) {
                ask = Ask("Remove “$title”?", "The repos stay on the site.", "Remove", true) { save(true) }
            }.padding(8.dp))
        }
        SaveBar(null) { Btn(if (busy) "Saving…" else "Save", Modifier.weight(1f), primary = true, enabled = !busy && dirty && title.isNotBlank()) { save(false) } }
    }
    AskDialog(ask) { ask = null }
}

// ---- Page design ----
fun siteDesigns(d: JSONObject?): List<JSONObject> = d?.optJSONArray("presets").objs() + d?.optJSONArray("templates").objs()

@Composable
fun SiteDesignScreen(onBack: () -> Unit, open: (String, JSONObject?) -> Unit) = SitePage { d, l ->
    siteDesignContent(d, onBack, open, l)
}

fun LazyListScope.siteDesignContent(d: JSONObject?, onBack: () -> Unit, open: (String, JSONObject?) -> Unit, l: Loader?) {
    item { Header("Page design", "How every listing page looks", onBack) }
    val s = d?.optJSONObject("settings") ?: return
    val phone = s.str("tplPhone") ?: "classic"; val pc = s.str("tplDesktop") ?: "classic"
    item {
        Card(Modifier.fillMaxWidth(), pad = 6) { RowItem(Icons.Filled.Dashboard, "Open the design builder", "Make your own design from widgets") { open("site-web", jo("path" to "/sahil-admin#templates", "title" to "Design builder")) } }
        Section("Designs")
    }
    val slug = d.optJSONArray("repos").objs().firstOrNull { it.optString("status") == "live" }?.optString("slug") ?: ""
    items(siteDesigns(d), key = { "t" + it.optString("id") }) { t ->
        val act = rememberAction(l); val id = t.optString("id"); val name = t.optString("name")
        Card(Modifier.fillMaxWidth().padding(bottom = 10.dp), pad = 14) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                val dark = t.optString("theme") in listOf("dark", "term")
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(if (dark) Color(0xFF0B0B0B) else if (t.optString("theme") == "paper") Color(0xFFEBE7DC) else Color(0xFFF1F1EE)).border(1.dp, C.line, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) { Text("Aa", color = if (dark) Color.White else Color.Black, fontWeight = FontWeight.Bold, fontSize = 14.sp) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(name, color = C.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    t.str("note")?.ifEmpty { null }?.let { Text(it, color = C.mut, fontSize = 13.sp) }
                }
            }
            if (id == phone || id == pc) Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) { if (id == phone) Chip("On phones", C.ok); if (id == pc) Chip("On PC", C.ok) }
            Row(Modifier.padding(top = 10.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Btn("Preview") { open("site-web", jo("path" to "/sahil-admin/preview?id=${Api.enc(id)}&slug=${Api.enc(slug)}", "title" to name)) }
                if (id != phone) Btn("Use on phones") { act({ Site.post("settings", jo("tplPhone" to id)) }, "$name is now used on phones") }
                if (id != pc) Btn("Use on PC") { act({ Site.post("settings", jo("tplDesktop" to id)) }, "$name is now used on PC") }
            }
        }
    }
}

/** Admin pages of the website that need a big canvas (design builder, previews), with the app's login. */
@Composable
fun SiteWebScreen(path: String, title: String, onBack: () -> Unit) {
    var web by remember { mutableStateOf<android.webkit.WebView?>(null) }
    val back = { val w = web; if (w != null && w.canGoBack()) w.goBack() else onBack() }
    BackHandler { back() }
    Column(Modifier.fillMaxSize().imePadding()) {
        Box(Modifier.padding(horizontal = 16.dp)) { Header(title, null, onBack) }
        androidx.compose.ui.viewinterop.AndroidView(modifier = Modifier.weight(1f).fillMaxWidth(), onRelease = { it.destroy() }, factory = { ctx ->
            Site.shareLoginWithWebView()
            android.webkit.WebView(ctx).apply {
                @android.annotation.SuppressLint("SetJavaScriptEnabled")
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                webViewClient = object : android.webkit.WebViewClient() {
                    override fun shouldOverrideUrlLoading(v: android.webkit.WebView, req: android.webkit.WebResourceRequest): Boolean {
                        if (!req.isForMainFrame || (req.url.scheme == "https" && req.url.host == android.net.Uri.parse(Site.base).host)) return false
                        openUrl(ctx, req.url.toString()); return true // other sites open in the browser, never with our login
                    }
                }
                loadUrl(Site.base + path)
                web = this
            }
        })
    }
}

// ---- Settings of the website ----
@Composable
fun SiteSettingsScreen(onBack: () -> Unit) {
    if (!Site.loggedIn) { SiteLogin(); return }
    val l = rememberSiteLoader()
    val d = Site.data
    if (d?.optJSONObject("settings") == null) { Page(l) { item { Header("Site settings", null, onBack) } }; return }
    SiteSettingsForm(d, onBack)
}

@Composable
fun SiteSettingsForm(d: JSONObject, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val s = d.getJSONObject("settings")
    /** Only the fields the owner changed: the website keeps the rest. */
    var ch by remember { mutableStateOf(JSONObject()) }
    var busy by remember { mutableStateOf(false) }
    var ask by remember { mutableStateOf<Ask?>(null) }
    fun set(k: String, v: Any) { ch = ch.copy().put(k, v) }
    fun text(k: String) = if (ch.has(k)) ch.optString(k) else s.str(k) ?: ""
    fun num(k: String) = (if (ch.has(k)) ch else s).optDouble(k, 0.0).let { if (it == 0.0 && k == "inrRate") "" else if (it == Math.floor(it)) it.toLong().toString() else it.toString() }
    fun bool(k: String) = (if (ch.has(k)) ch else s).optBoolean(k)
    val leave = { if (ch.length() > 0) ask = Ask("Leave without saving?", "Your changes will be lost.", "Leave", true) { onBack() } else onBack() }
    BackHandler { leave() }
    val india = text("indiaPay").trim()
    val indiaBad = india.isNotEmpty() && !Regex("^[\\w.-]{2,60}@[a-zA-Z][a-zA-Z0-9]{1,30}$").matches(india) && !india.startsWith("https://")
    val rate = num("inrRate").toDoubleOrNull() ?: 0.0
    Column(Modifier.fillMaxSize().imePadding()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(top = 8.dp, bottom = 24.dp)) {
            Header("Site settings", "Launch, prices and payments", leave)
            Card(Modifier.fillMaxWidth()) {
                val live = text("mode") != "teaser"
                SwitchRow("Site is live", if (d.optBoolean("locked")) "The countdown stays until ${istTime(d.str("opensAt"))} IST even when this is on" else "Off = the home page shows a teaser", live) { set("mode", if (it) "live" else "teaser") }
                if (!live) DateRow("Teaser countdown ends", text("launchAt")) { set("launchAt", it) }
                Field(text("instagram"), { set("instagram", it) }, "Instagram handle")
            }
            Section("Price")
            Card(Modifier.fillMaxWidth()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    NumField(num("price"), { set("price", it.toDoubleOrNull() ?: 0.0) }, "Launch price $", Modifier.weight(1f))
                    NumField(num("regular"), { set("regular", it.toDoubleOrNull() ?: 0.0) }, "Regular price $", Modifier.weight(1f))
                }
                DateRow("Launch price ends", text("offerEndsAt")) { set("offerEndsAt", it) }
                NumField(num("offerSpots"), { set("offerSpots", it.toDoubleOrNull()?.toInt() ?: 0) }, "Or after this many paid orders (0 = no limit)")
                Spacer(Modifier.height(6.dp))
                SwitchRow("Buy 1, get 1 free", "The order form asks for a 2nd repo", bool("bogo")) { set("bogo", it) }
            }
            Section("Payment from India")
            Card(Modifier.fillMaxWidth()) {
                val price = num("price").toDoubleOrNull() ?: 0.0
                Text(if (india.isNotEmpty() && !indiaBad && rate > 0) "Buyers see ₹${Math.round(price * rate)} for ${money(price)}" else "Hidden on the site until both fields are filled", color = C.mut, fontSize = 13.sp)
                Spacer(Modifier.height(8.dp))
                Field(text("indiaPay"), { set("indiaPay", it) }, "UPI ID or Razorpay link")
                if (indiaBad) Text("This must look like name@bank, or start with https://", color = C.err, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                Spacer(Modifier.height(8.dp))
                NumField(num("inrRate"), { set("inrRate", it.toDoubleOrNull() ?: 0.0) }, "Rupees for $1")
            }
            Section("Payment from everywhere else")
            Card(Modifier.fillMaxWidth()) {
                Field(text("paypalEmail"), { set("paypalEmail", it) }, "PayPal email")
                d.str("paypal")?.ifEmpty { null }?.let { Text("Empty = $it from your dashboard", color = C.mut, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp)) }
                Spacer(Modifier.height(8.dp))
                Field(text("payLink"), { set("payLink", it) }, "Other payment link (used instead of PayPal)")
            }
        }
        SaveBar(null) {
            Btn(if (busy) "Saving…" else if (ch.length() == 0) "Saved" else "Save", Modifier.weight(1f), primary = true, enabled = !busy && ch.length() > 0 && !indiaBad) {
                busy = true
                scope.launch {
                    try { Site.post("settings", ch); Site.load(); ch = JSONObject(); Toast.msg = "Settings saved" } catch (e: Exception) { Toast.msg = e.message }
                    busy = false
                }
            }
        }
    }
    AskDialog(ask) { ask = null }
}

/** Date + time in the phone's own time zone, saved as UTC. */
@Composable
private fun DateRow(label: String, iso: String, onPick: (String) -> Unit) {
    val ctx = LocalContext.current
    val t = parseIso(iso)
    val shown = t?.let { java.text.SimpleDateFormat("d MMM yyyy, h:mm a", java.util.Locale.US).format(java.util.Date(it)) } ?: "Not set"
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable {
        val c = Calendar.getInstance().apply { if (t != null) timeInMillis = t }
        android.app.DatePickerDialog(ctx, { _, y, m, day ->
            android.app.TimePickerDialog(ctx, { _, h, min ->
                c.set(y, m, day, h, min, 0); c.set(Calendar.MILLISECOND, 0)
                onPick(java.time.Instant.ofEpochMilli(c.timeInMillis).toString())
            }, c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), false).show()
        }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH)).show()
    }.padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = C.text, fontSize = 15.sp, modifier = Modifier.weight(1f))
        Text(shown, color = C.mut, fontSize = 14.sp)
        Icon(Icons.Filled.EditCalendar, null, tint = C.mut, modifier = Modifier.padding(start = 6.dp).size(18.dp))
    }
}
