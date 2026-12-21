package site.gitmate.dashboard

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject
import androidx.compose.material.icons.automirrored.filled.*

fun kindName(k: String) = when (k) { "github" -> "GitHub repo"; "instagram" -> "Instagram reel"; "youtube" -> "YouTube video"; "x" -> "X post"; else -> "Link" }
fun kindColor(k: String) = when (k) { "github" -> C.text; "instagram" -> C.ig; "youtube" -> C.yt; else -> C.mut }
fun ideaStatus(s: String) = when (s) { "new" -> "Waiting" to C.warn; "making" -> "Making now" to C.fg; "done" -> "Reel made" to C.ok; else -> "Skipped" to C.mut }

@Composable
fun IdeasScreen() {
    val l = rememberLoader { Api.get("/api/ideas") }
    val act = rememberAction(l)
    Page(l) {
        ideasContent(l.data,
            add = { url, note -> act({ Api.post("/api/ideas", jo("url" to url, "note" to note)) }, "Idea added ✓") },
            setStatus = { id, st -> act({ Api.patch("/api/ideas", jo("id" to id, "status" to st)) }, if (st == "skipped") "Skipped" else "Back in the list") },
            delete = { id -> act({ Api.patch("/api/ideas", jo("id" to id, "delete" to true)) }, "Deleted") })
    }
}

fun LazyListScope.ideasContent(d: JSONObject?, add: (String, String) -> Unit, setStatus: (String, String) -> Unit, delete: (String) -> Unit) {
    val ideas = d?.optJSONArray("ideas").objs()
    val waiting = ideas.count { it.optString("status") == "new" }
    item { Header("Ideas", if (d == null) null else "$waiting waiting · made in our style at the daily run (10:42 AM IST)") }
    item { AddIdeaCard(add) }
    item { HowToShare() }
    if (ideas.isNotEmpty()) item { Section("Your ideas") }
    if (d != null && ideas.isEmpty()) item { Empty("No ideas yet. Share a repo or reel link to git.mate from any app.") }
    items(ideas, key = { it.optString("id") }) { i -> IdeaCard(i, setStatus, delete); Spacer(Modifier.height(10.dp)) }
}

@Composable
fun AddIdeaCard(add: (String, String) -> Unit) {
    var url by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    Card {
        Text("Add a link", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = C.text)
        Text("GitHub repo, Instagram reel, YouTube video or any page", fontSize = 12.sp, color = C.mut)
        Spacer(Modifier.height(10.dp))
        Field(url, { url = it }, "Paste link")
        Spacer(Modifier.height(8.dp))
        Field(note, { note = it }, "Note (optional), e.g. focus on the dark mode")
        Spacer(Modifier.height(10.dp))
        Btn("Make a reel of this", Modifier.fillMaxWidth(), primary = true, enabled = url.contains("http")) { add(url.trim(), note.trim()); url = ""; note = "" }
    }
}

@Composable
fun HowToShare() {
    Row(Modifier.padding(top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card2).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        listOf(Icons.Filled.Share to "Tap Share\nin any app", Icons.Filled.Apps to "Pick\ngit.mate", Icons.Filled.AutoAwesome to "Reel made in\nour style").forEachIndexed { i, (ic, t) ->
            if (i > 0) Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = C.mut, modifier = Modifier.size(16.dp))
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                IconTile(ic, C.text, C.card, 36)
                Text(t, fontSize = 11.sp, color = C.text, textAlign = TextAlign.Center, lineHeight = 14.sp, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
}

@Composable
fun IdeaCard(i: JSONObject, setStatus: (String, String) -> Unit, delete: (String) -> Unit) {
    val ctx = LocalContext.current
    val st = i.optString("status")
    val (label, color) = ideaStatus(st)
    val kind = i.optString("kind")
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.card).clickable { openUrl(ctx, i.optString("url")) }) {
        if (i.str("image") != null) NetImage(i.str("image"), Modifier.fillMaxWidth().aspectRatio(2f))
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Chip(kindName(kind), kindColor(kind), filled = false)
                i.num("stars")?.let { Spacer(Modifier.width(6.dp)); Text("★ ${fmtNum(it)}", fontSize = 12.sp, color = C.mut, fontWeight = FontWeight.SemiBold) }
                Spacer(Modifier.weight(1f))
                Chip(label, color)
            }
            Text(i.str("title") ?: i.optString("url").removePrefix("https://"), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = C.text, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 10.dp))
            i.str("desc")?.let { Text(it, fontSize = 13.sp, color = C.mut, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp)) }
            i.str("note")?.let { Text("📝 $it", fontSize = 13.sp, color = C.text, modifier = Modifier.padding(top = 8.dp)) }
            Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(when (st) { "done" -> "Reel #${i.optInt("item_id")} is in the queue"; else -> "Shared ${ago(i.str("at"))}" }, fontSize = 12.sp, color = C.mut, modifier = Modifier.weight(1f))
                if (st == "new") Text("Skip", fontSize = 13.sp, color = C.mut, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { setStatus(i.optString("id"), "skipped") }.padding(6.dp))
                if (st == "skipped") {
                    Text("Make it", fontSize = 13.sp, color = C.text, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { setStatus(i.optString("id"), "new") }.padding(6.dp))
                    Text("Delete", fontSize = 13.sp, color = C.err, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { delete(i.optString("id")) }.padding(6.dp))
                }
            }
        }
    }
}

/**
 * "Share" target: any app (GitHub, Instagram, Chrome…) -> Share -> git.mate.
 * Shows a small sheet with the link and a note, then saves it as a reel idea.
 */
class ShareActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Api.init(this)
        ThemeState.mode = Api.themeMode
        val text = listOfNotNull(intent?.getStringExtra(Intent.EXTRA_TEXT), intent?.getStringExtra(Intent.EXTRA_SUBJECT)).joinToString(" ")
        val url = Regex("https?://[^\\s<>\"']+").find(text)?.value?.trimEnd('.', ',', ')')
        setContent { GitmateTheme { ShareSheet(url, onDone = { finish() }) } }
    }
}

@Composable
fun ShareSheet(url: String?, onDone: () -> Unit) {
    val scope = rememberCoroutineScope()
    var note by remember { mutableStateOf("") }
    var state by remember { mutableStateOf("form") } // form | sending | done | error
    var result by remember { mutableStateOf<JSONObject?>(null) }
    var err by remember { mutableStateOf("") }
    val kind = url?.let { u -> when { "github.com/" in u -> "github"; "instagram.com/" in u -> "instagram"; "youtu" in u -> "youtube"; "x.com/" in u || "twitter.com/" in u -> "x"; else -> "link" } } ?: "link"
    LaunchedEffect(state) { if (state == "done") { kotlinx.coroutines.delay(2200); onDone() } }
    Box(Modifier.fillMaxSize().background(Color(0x99000000)).clickable(enabled = state != "sending") { onDone() }, contentAlignment = Alignment.BottomCenter) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(C.bg).clickable(enabled = false) {}
            .navigationBarsPadding().imePadding().padding(20.dp)) {
            Box(Modifier.align(Alignment.CenterHorizontally).size(40.dp, 4.dp).clip(RoundedCornerShape(50)).background(C.line))
            Spacer(Modifier.height(16.dp))
            AnimatedContent(state, label = "share") { s ->
                Column {
                    when {
                        !Api.loggedIn -> { Text("Log in first", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.text); Text("Open the git.mate app and log in, then share again.", color = C.mut, fontSize = 14.sp); Spacer(Modifier.height(16.dp)); Btn("OK", Modifier.fillMaxWidth(), primary = true) { onDone() } }
                        url == null -> { Text("No link found", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.text); Text("Share a link (GitHub repo, reel, video or page).", color = C.mut, fontSize = 14.sp); Spacer(Modifier.height(16.dp)); Btn("Close", Modifier.fillMaxWidth()) { onDone() } }
                        s == "done" -> Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(64.dp).clip(CircleShape).background(C.ok.copy(alpha = 0.15f)), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Check, null, tint = C.ok, modifier = Modifier.size(34.dp)) }
                            Text(if (result?.optBoolean("duplicate") == true) "Already in your ideas" else "Sent to git.mate!", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.text, modifier = Modifier.padding(top = 12.dp))
                            Text("It'll be made in our style at the next daily run.", color = C.mut, fontSize = 14.sp, textAlign = TextAlign.Center)
                            Spacer(Modifier.height(12.dp))
                        }
                        else -> {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(">_", fontFamily = Mono, fontWeight = FontWeight.Bold, color = C.onFg, modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(C.fg).padding(horizontal = 8.dp, vertical = 4.dp))
                                Spacer(Modifier.width(10.dp))
                                Column { Text("Make a reel of this", fontSize = 19.sp, fontWeight = FontWeight.Bold, color = C.text); Text("git.mate remakes it in our style", fontSize = 12.sp, color = C.mut) }
                            }
                            Spacer(Modifier.height(16.dp))
                            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.card).border(1.dp, C.line, RoundedCornerShape(16.dp)).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                IconTile(when (kind) { "github" -> Icons.Filled.Code; "instagram", "youtube" -> Icons.Filled.PlayCircle; else -> Icons.Filled.Link }, kindColor(kind), kindColor(kind).copy(alpha = 0.12f))
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(kindName(kind), fontSize = 12.sp, color = C.mut)
                                    Text(url.removePrefix("https://").removePrefix("www."), fontSize = 14.sp, color = C.text, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            Field(note, { note = it }, "Note (optional)")
                            if (s == "error") { Spacer(Modifier.height(8.dp)); ErrorBox(err) }
                            Spacer(Modifier.height(14.dp))
                            Btn(if (s == "sending") "Sending…" else "Send to git.mate", Modifier.fillMaxWidth(), primary = true, enabled = s != "sending") {
                                state = "sending"
                                scope.launch {
                                    try { result = Api.post("/api/ideas", jo("url" to url, "note" to note)); state = "done" }
                                    catch (e: Exception) { err = e.message ?: "Network error"; state = "error" }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
