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

fun shareUrl(text: String): String? = Regex("https?://[^\\s<>\"']+").find(text)?.value?.trimEnd('.', ',', ')')
