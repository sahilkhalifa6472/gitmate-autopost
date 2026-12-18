package site.gitmate.dashboard

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.*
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

private fun statusColor(s: String) = when (s) { "posted" -> C.ok; "failed" -> C.err; "posting" -> C.warn; "skipped" -> C.mut; else -> Color.White }

@Composable
fun QueueScreen() {
    var filter by rememberSaveable { mutableStateOf("queued") }
    val l = rememberLoader { Api.get("/api/queue") }
    var open by remember { mutableStateOf<JSONObject?>(null) }
    var adding by remember { mutableStateOf(false) }
    val items = l.data?.optJSONArray("items").objs()
    val shown = when (filter) {
        "queued" -> items.filter { it.optString("status") in listOf("queued", "posting") }
        "posted" -> items.filter { it.optString("status") == "posted" }.sortedByDescending { it.optString("posted_at") }
        "failed" -> items.filter { it.optString("status") in listOf("failed", "skipped") }
        else -> items.reversed()
    }
    Box(Modifier.fillMaxSize()) {
        Page(l) {
            item {
                Title("Queue", "${items.count { it.optString("status") == "queued" }} waiting · ${items.count { it.optString("status") == "posted" }} posted")
                Segmented(listOf("queued" to "Next", "posted" to "Posted", "failed" to "Failed", "all" to "All"), filter, { filter = it })
                Spacer(Modifier.height(12.dp))
            }
            if (l.data != null && shown.isEmpty()) item { Empty("Nothing here.") }
            items(shown, key = { it.optInt("id") }) { it ->
                QueueRow(it) { open = it }
                Spacer(Modifier.height(8.dp))
            }
        }
        FloatingActionButton(
            onClick = { adding = true }, containerColor = Color.White, contentColor = Color.Black, shape = RoundedCornerShape(20.dp),
            modifier = Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(end = 20.dp, bottom = 96.dp),
        ) { Icon(Icons.Filled.Add, "Add reel") }
    }
    open?.let { ItemSheet(it, onClose = { open = null }, onChanged = { open = null; l.refresh() }) }
    if (adding) AddReelSheet(onClose = { adding = false }, onAdded = { adding = false; l.refresh() })
}

@Composable
fun QueueRow(it: JSONObject, onClick: () -> Unit) {
    val st = it.optString("status")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).clickable(onClick = onClick).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Text("#${it.optInt("id")}", fontFamily = Mono, color = C.mut, fontSize = 13.sp, modifier = Modifier.width(44.dp))
        Column(Modifier.weight(1f)) {
            Text(it.optString("title"), color = C.text, fontSize = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            val sub = buildList {
                if (it.optString("kind") == "carousel") add("carousel")
                it.str("post_on")?.let { d -> add("📅 $d") }
                it.str("posted_at")?.let { d -> add(istTime(d) + " IST") }
                it.optJSONObject("latest")?.let { s -> add("👁 ${fmtNum(s.num("views"))}  ♥ ${fmtNum(s.num("likes"))}") }
                if (it.optBoolean("force")) add("posting next")
                it.str("error")?.let { e -> add(e.take(60)) }
            }.joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, color = C.mut, fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        Spacer(Modifier.width(8.dp))
        Pill(st, statusColor(st))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ItemSheet(it: JSONObject, onClose: () -> Unit, onChanged: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val id = it.optInt("id")
    val st = it.optString("status")
    var title by remember { mutableStateOf(it.optString("title")) }
    var caption by remember { mutableStateOf(it.optString("caption")) }
    var link by remember { mutableStateOf(it.str("link") ?: "") }
    var postOn by remember { mutableStateOf(it.str("post_on") ?: "") }
    var busy by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    fun act(action: String, extra: JSONObject = JSONObject()) {
        busy = true
        scope.launch {
            try { Api.patch("/api/queue", extra.put("id", id).put("action", action)); Toast.msg = "Done: ${action.replace('_', ' ')} #$id"; onChanged() }
            catch (e: Exception) { Toast.msg = e.message }
            busy = false
        }
    }
    ModalBottomSheet(onDismissRequest = onClose, containerColor = C.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 32.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("#$id", fontFamily = Mono, color = C.mut); Spacer(Modifier.width(8.dp)); Pill(st, statusColor(st))
            }
            Text(it.optString("title"), fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.text, modifier = Modifier.padding(vertical = 8.dp))
            it.optJSONObject("latest")?.let { s ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("views", "reach", "likes", "shares", "saved").forEach { k ->
                        Column(Modifier.weight(1f)) { Text(fmtNum(s.num(k)), fontFamily = Mono, color = C.text, fontWeight = FontWeight.Bold); Text(k, fontSize = 11.sp, color = C.mut) }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
            // quick actions
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (st == "queued") Btn("Post now", Modifier.weight(1f), primary = true, enabled = !busy) { act("post_now") }
                if (st == "queued") Btn("Skip", Modifier.weight(1f), enabled = !busy) { act("skip") }
                if (st == "skipped") Btn("Unskip", Modifier.weight(1f), enabled = !busy) { act("unskip") }
                if (st == "failed") Btn("Retry", Modifier.weight(1f), primary = true, enabled = !busy) { act("retry") }
                if (st == "posted") Btn("Open on Instagram", Modifier.weight(1f), primary = true) { openUrl(ctx, it.str("permalink")) }
            }
            if (st == "queued") {
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Btn("▲ Move up", Modifier.weight(1f), enabled = !busy) { act("up") }
                    Btn("▼ Move down", Modifier.weight(1f), enabled = !busy) { act("down") }
                    Btn("▶ Preview", Modifier.weight(1f)) { openUrl(ctx, it.str("video_url")) }
                }
            }
            it.str("error")?.let { e -> Spacer(Modifier.height(10.dp)); ErrorBox(e) }
            Label("Edit")
            Field(title, { title = it }, "Title")
            Spacer(Modifier.height(8.dp))
            Field(caption, { caption = it }, "Caption", lines = 5)
            Spacer(Modifier.height(8.dp))
            Field(link, { link = it }, "Repo link (sent to commenters)")
            Spacer(Modifier.height(8.dp))
            Field(postOn, { postOn = it }, "Fixed day YYYY-MM-DD (empty = auto)")
            Spacer(Modifier.height(12.dp))
            Btn("Save changes", Modifier.fillMaxWidth(), primary = true, enabled = !busy) {
                act("edit", jo("title" to title, "caption" to caption, "link" to link, "post_on" to postOn))
            }
            Spacer(Modifier.height(8.dp))
            Btn(if (confirmDelete) "Tap again to delete #$id" else "Delete", Modifier.fillMaxWidth(), danger = true, enabled = !busy && st != "posting") {
                if (confirmDelete) act("delete") else confirmDelete = true
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddReelSheet(onClose: () -> Unit, onAdded: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var video by remember { mutableStateOf<Uri?>(null) }
    var title by remember { mutableStateOf("") }
    var caption by remember { mutableStateOf("") }
    var link by remember { mutableStateOf("") }
    var tags by remember { mutableStateOf("#github #opensource #coding #developer #tech") }
    var postOn by remember { mutableStateOf("") }
    var progress by remember { mutableStateOf<Float?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { video = it }
    ModalBottomSheet(onDismissRequest = { if (progress == null) onClose() }, containerColor = C.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 32.dp)) {
            Text("New reel", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = C.text)
            Text("Video goes to the queue; it posts at the next best time.", fontSize = 13.sp, color = C.mut)
            Spacer(Modifier.height(14.dp))
            Btn(if (video == null) "Pick video from phone" else "✓ Video picked (tap to change)", Modifier.fillMaxWidth(), primary = video == null) {
                pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly))
            }
            Spacer(Modifier.height(10.dp))
            Field(title, { title = it }, "Title")
            Spacer(Modifier.height(8.dp))
            Field(caption, { caption = it }, "Caption", lines = 5)
            Spacer(Modifier.height(8.dp))
            Field(tags, { tags = it }, "Hashtags")
            Spacer(Modifier.height(8.dp))
            Field(link, { link = it }, "Repo link (GitHub URL)")
            Spacer(Modifier.height(8.dp))
            Field(postOn, { postOn = it }, "Fixed day YYYY-MM-DD (optional)")
            progress?.let { Spacer(Modifier.height(12.dp)); LinearProgressIndicator(progress = { it }, color = Color.White, trackColor = C.card2, modifier = Modifier.fillMaxWidth()); Text("Uploading ${(it * 100).toInt()}%", color = C.mut, fontSize = 12.sp) }
            err?.let { Spacer(Modifier.height(8.dp)); ErrorBox(it) }
            Spacer(Modifier.height(12.dp))
            Btn("Add to queue", Modifier.fillMaxWidth(), primary = true, enabled = video != null && caption.isNotBlank() && progress == null) {
                err = null; progress = 0f
                scope.launch {
                    try {
                        val url = Api.uploadVideo(ctx, video!!) { progress = it }
                        val body = jo("title" to title.ifBlank { "Reel" }, "caption" to caption, "video_url" to url,
                            "hashtags" to org.json.JSONArray(tags.split(Regex("\\s+")).filter { it.isNotBlank() }))
                        if (link.isNotBlank()) body.put("link", link.trim())
                        if (postOn.isNotBlank()) body.put("post_on", postOn.trim())
                        val r = Api.post("/api/queue", body)
                        Toast.msg = "Added #${r.optInt("id")} to the queue"
                        onAdded()
                    } catch (e: Exception) { err = e.message }
                    progress = null
                }
            }
        }
    }
}
