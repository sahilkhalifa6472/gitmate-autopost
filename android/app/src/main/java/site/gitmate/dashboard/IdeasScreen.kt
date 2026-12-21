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
import androidx.compose.ui.draw.shadow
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
 * Target of Android's Share menu ("git.mate"). Does NOT open the app: the link is saved right away
 * and a small card slides in at the top ("Added to git.mate ✓"), then goes away by itself.
 */
class ShareActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Api.init(this)
        ThemeState.mode = Api.themeMode
        // let taps outside the little card reach nothing heavy: the window is see-through and not dimmed
        window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(android.graphics.Color.TRANSPARENT))
        val text = listOfNotNull(intent?.getStringExtra(Intent.EXTRA_TEXT), intent?.getStringExtra(Intent.EXTRA_SUBJECT)).joinToString(" ")
        val url = shareUrl(text)
        setContent { GitmateTheme { ShareToast(url, onDone = { finish(); overridePendingTransition(0, android.R.anim.fade_out) }) } }
    }
}

fun shareUrl(text: String): String? = Regex("https?://[^\\s<>\"']+").find(text)?.value?.trimEnd('.', ',', ')')

/** Small card at the top of the screen. Sends the link immediately; tap "Add note" to say how to make it. */
@Composable
fun ShareToast(url: String?, onDone: () -> Unit, preview: Pair<String, JSONObject?>? = null) {
    val scope = rememberCoroutineScope()
    // sending | done | dup | error | nolink | login
    var state by remember { mutableStateOf(preview?.first ?: when { url == null -> "nolink"; !Api.loggedIn -> "login"; else -> "sending" }) }
    var idea by remember { mutableStateOf(preview?.second) }
    var noteOpen by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf("") }
    var visible by remember { mutableStateOf(false) }
    val close: () -> Unit = { scope.launch { visible = false; kotlinx.coroutines.delay(220); onDone() } }
    LaunchedEffect(Unit) {
        visible = true
        if (state == "sending" && preview == null) state = try {
            val r = Api.post("/api/ideas", jo("url" to url, "note" to ""))
            idea = r.optJSONObject("idea"); if (r.optBoolean("duplicate")) "dup" else "done"
        } catch (e: Exception) { "error" }
    }
    // goes away by itself unless the user is typing a note
    LaunchedEffect(state, noteOpen) { if (preview == null && state != "sending" && !noteOpen) { kotlinx.coroutines.delay(if (state in listOf("done", "dup")) 2600 else 3500); close() } }
    val kind = url?.let { u -> when { "github.com/" in u -> "github"; "instagram.com/" in u -> "instagram"; "youtu" in u -> "youtube"; "x.com/" in u || "twitter.com/" in u -> "x"; else -> "link" } } ?: "link"
    Box(Modifier.fillMaxSize().clickable(interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, indication = null) { if (!noteOpen) close() }) {
        androidx.compose.animation.AnimatedVisibility(visible,
            enter = androidx.compose.animation.slideInVertically { -it } + androidx.compose.animation.fadeIn(),
            exit = androidx.compose.animation.slideOutVertically { -it } + androidx.compose.animation.fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)) {
            Column(Modifier.statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp).fillMaxWidth()
                .shadow(12.dp, RoundedCornerShape(22.dp))
                .clip(RoundedCornerShape(22.dp)).background(C.card).border(1.dp, C.line, RoundedCornerShape(22.dp))
                .clickable(enabled = false) {}.imePadding().padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val (icon, tint) = when (state) {
                        "done", "dup" -> Icons.Filled.CheckCircle to C.ok
                        "error", "nolink", "login" -> Icons.Filled.ErrorOutline to C.err
                        else -> (if (kind == "github") Icons.Filled.Code else Icons.Filled.Link) to kindColor(kind)
                    }
                    Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(tint.copy(alpha = 0.14f)), contentAlignment = Alignment.Center) {
                        if (state == "sending") CircularProgressIndicator(color = tint, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        else Icon(icon, null, tint = tint, modifier = Modifier.size(22.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(when (state) {
                            "sending" -> "Sending to git.mate…"; "done" -> "Added to git.mate ✓"; "dup" -> "Already in your ideas"
                            "nolink" -> "No link found"; "login" -> "Log in to git.mate first"; else -> "Couldn't send, try again"
                        }, color = C.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text(when (state) {
                            "done", "dup" -> (idea?.str("title") ?: url?.removePrefix("https://")?.removePrefix("www.") ?: "") + " · reel at the next daily run"
                            "nolink" -> "Share a repo, reel or video link"
                            "login" -> "Open the app once and log in"
                            else -> url?.removePrefix("https://")?.removePrefix("www.") ?: ""
                        }, color = C.mut, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    if ((state == "done" || state == "dup") && !noteOpen && idea?.str("id") != null)
                        Text("Add note", color = C.fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clip(RoundedCornerShape(50)).background(C.card2).clickable { noteOpen = true }.padding(horizontal = 12.dp, vertical = 7.dp))
                }
                if (noteOpen) {
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(note, { note = it }, Modifier.weight(1f), placeholder = { Text("e.g. focus on the dark mode", fontSize = 13.sp) },
                            singleLine = true, shape = RoundedCornerShape(14.dp), textStyle = androidx.compose.ui.text.TextStyle(fontSize = 14.sp, color = C.text))
                        Spacer(Modifier.width(8.dp))
                        Box(Modifier.size(48.dp).clip(CircleShape).background(C.fg).clickable {
                            val id = idea?.str("id") ?: return@clickable
                            scope.launch { try { Api.patch("/api/ideas", jo("id" to id, "note" to note)) } catch (_: Exception) {}; noteOpen = false }
                        }, contentAlignment = Alignment.Center) { Icon(Icons.Filled.Check, "Save", tint = C.onFg) }
                    }
                }
            }
        }
    }
}
