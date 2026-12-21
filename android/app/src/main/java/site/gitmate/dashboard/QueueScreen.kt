package site.gitmate.dashboard

import android.net.Uri
import android.widget.VideoView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.launch
import org.json.JSONObject
import androidx.compose.material.icons.automirrored.filled.*

fun statusColor(s: String) = when (s) { "posted" -> C.ok; "failed" -> C.err; "posting" -> C.warn; "skipped" -> C.mut; else -> C.fg }
fun statusLabel(s: String) = when (s) { "queued" -> "Waiting"; "posted" -> "Posted"; "failed" -> "Failed"; "posting" -> "Posting…"; "skipped" -> "Skipped"; else -> s }

@Composable
fun QueueScreen(open: (JSONObject) -> Unit) {
    val l = rememberLoader { Api.get("/api/queue") }
    var adding by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxSize()) {
        Page(l) { queueContent(l.data, open) }
        ExtendedFloatingActionButton(
            onClick = { adding = true }, containerColor = C.fg, contentColor = C.onFg, shape = RoundedCornerShape(18.dp),
            icon = { Icon(Icons.Filled.Add, null) }, text = { Text("New reel", fontWeight = FontWeight.SemiBold) },
            modifier = Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(end = 18.dp, bottom = 100.dp),
        )
    }
    if (adding) AddReelSheet(onClose = { adding = false }, onAdded = { adding = false; l.refresh() })
}

var queueFilter by mutableStateOf("queued")

fun LazyListScope.queueContent(d: JSONObject?, open: (JSONObject) -> Unit) {
    val items = d?.optJSONArray("items").objs()
    val waiting = items.filter { it.optString("status") in listOf("queued", "posting") }
    val posted = items.filter { it.optString("status") == "posted" }.sortedByDescending { it.optString("posted_at") }
    val failed = items.filter { it.optString("status") in listOf("failed", "skipped") }
    val next = d?.optJSONObject("next")
    val perDay = next?.optInt("per_day", 1)?.coerceAtLeast(1) ?: 1
    item { Header("Queue", if (d == null) null else "${waiting.size} reels waiting · enough for ${waiting.size / perDay} days") }
    val upNext = waiting.firstOrNull { it.optInt("id") == next?.optInt("id") } ?: waiting.firstOrNull()
    if (upNext != null) item { UpNextCard(upNext, next) { open(upNext) } }
    item {
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip("Waiting", waiting.size, queueFilter == "queued") { queueFilter = "queued" }
            FilterChip("Posted", posted.size, queueFilter == "posted") { queueFilter = "posted" }
            FilterChip("Failed", failed.size, queueFilter == "failed") { queueFilter = "failed" }
        }
    }
    val shown = when (queueFilter) { "posted" -> posted; "failed" -> failed; else -> waiting.filter { it !== upNext } }
    if (d != null && shown.isEmpty()) item { Empty(if (queueFilter == "failed") "No failed reels. 👍" else "Nothing here yet.") }
    items(shown, key = { it.optInt("id") }) { it ->
        val pos = waiting.indexOf(it)
        QueueRow(it, if (pos >= 0) pos + 1 else null) { open(it) }
        Spacer(Modifier.height(10.dp))
    }
}

private fun JSONObject.video(): String? = str("video_url").takeIf { !optBoolean("blob_deleted") && optString("kind") != "carousel" }

@Composable
fun UpNextCard(it: JSONObject, next: JSONObject?, onClick: () -> Unit) {
    val at = next?.str("at")
    val posting = it.optString("status") == "posting"
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(C.card).border(1.dp, C.line, RoundedCornerShape(24.dp)).clickable(onClick = onClick).padding(12.dp)) {
        ReelThumb(it.str("thumb"), it.video(), it.optLong("cover_offset_ms", 2500), Modifier.size(96.dp, 170.dp),
            it.optDouble("duration_sec").takeIf { d -> !d.isNaN() }?.let { d -> "${d.toInt()}s" })
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f).heightIn(min = 170.dp)) {
            Chip(if (posting) "Posting now" else "Up next", if (posting) C.warn else C.ok)
            Text(it.optString("title"), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = C.text, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 8.dp))
            Spacer(Modifier.weight(1f).heightIn(min = 8.dp))
            when {
                next?.optBoolean("paused") == true -> Text("Auto-posting is paused", color = C.warn, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                it.optBoolean("force") -> Text("Posting within 5 minutes", color = C.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                at != null -> {
                    Text("${istClock(at)} IST", color = C.text, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = Mono)
                    Text("Goes live ${inTime(at)}", color = C.mut, fontSize = 12.sp)
                }
                else -> Text("Time is picked after midnight New York", color = C.mut, fontSize = 12.sp)
            }
            Text("#${it.optInt("id")} · tap to watch", color = C.mut, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
        }
    }
}

@Composable
fun QueueRow(it: JSONObject, position: Int?, onClick: () -> Unit) {
    val st = it.optString("status")
    val stats = it.optJSONObject("latest")
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.card).clickable(onClick = onClick).padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
        ReelThumb(it.str("thumb"), it.video(), it.optLong("cover_offset_ms", 2500), Modifier.size(58.dp, 100.dp), play = false)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Chip(if (position != null && st == "queued") "#$position in line" else statusLabel(st), statusColor(st))
                Spacer(Modifier.weight(1f))
                Text("#${it.optInt("id")}", color = C.mut, fontSize = 11.sp, fontFamily = Mono)
            }
            Text(it.optString("title"), color = C.text, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(vertical = 6.dp))
            val sub = when {
                st == "posted" && stats != null -> "👁 ${fmtNum(stats.num("views"))}   ♥ ${fmtNum(stats.num("likes"))}   💬 ${fmtNum(stats.num("comments"))}   · ${ago(it.str("posted_at"))}"
                st == "posted" -> "Posted ${ago(it.str("posted_at"))}"
                it.str("error") != null -> it.optString("error").take(80)
                it.str("post_on") != null -> "📅 Fixed day ${it.optString("post_on")}"
                it.optString("kind") == "carousel" -> "Carousel · ${it.optJSONArray("images")?.length() ?: 0} slides"
                else -> "Added ${ago(it.str("added_at"))}"
            }
            Text(sub, color = if (it.str("error") != null && st == "failed") C.err else C.mut, fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** Plays a reel (muted until tapped). Shows the picture while loading / in previews. */
@Composable
fun VideoPlayer(url: String?, thumb: String?, atMs: Long, modifier: Modifier) {
    var playing by remember { mutableStateOf(false) }
    var muted by remember { mutableStateOf(true) }
    var player by remember { mutableStateOf<android.media.MediaPlayer?>(null) }
    val preview = LocalInspectionMode.current || Img.offline
    Box(modifier.clip(RoundedCornerShape(22.dp)).background(Color.Black)) {
        if (url != null && !preview) AndroidView(factory = { ctx ->
            VideoView(ctx).apply {
                setVideoURI(Uri.parse(url))
                setOnPreparedListener { mp -> mp.isLooping = true; mp.setVolume(0f, 0f); player = mp; playing = true; start() }
            }
        }, modifier = Modifier.fillMaxSize().clickable {
            muted = !muted; player?.setVolume(if (muted) 0f else 1f, if (muted) 0f else 1f)
        })
        if (!playing) NetImage(thumb, Modifier.fillMaxSize(), url, atMs)
        if (!playing && url != null && !preview) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.align(Alignment.Center).size(34.dp))
        if (url == null && thumb == null) Text("No video saved for this reel", color = Color.White, fontSize = 13.sp, modifier = Modifier.align(Alignment.Center))
        if (playing || preview) Row(Modifier.align(Alignment.BottomEnd).padding(10.dp).clip(RoundedCornerShape(50)).background(Color(0x88000000)).padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Icon(if (muted) Icons.Filled.VolumeOff else Icons.Filled.VolumeUp, null, tint = Color.White, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(5.dp))
            Text(if (muted) "Tap for sound" else "Sound on", color = Color.White, fontSize = 11.sp)
        }
    }
}

/** Full screen reel page: video on top, then actions, numbers, caption, edit. */
@Composable
fun ReelDetail(item: JSONObject, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val id = item.optInt("id")
    val st = item.optString("status")
    var videoUrl by remember { mutableStateOf(item.video()) }
    LaunchedEffect(id) {
        // posted reels: the Blob copy is deleted after a week, play Instagram's own file instead
        if (videoUrl == null && item.str("media_id") != null && !Img.offline) videoUrl = try { Api.get("/api/media?ids=$id").optJSONObject("media")?.str("$id") } catch (_: Exception) { null }
    }
    var title by remember { mutableStateOf(item.optString("title")) }
    var caption by remember { mutableStateOf(item.optString("caption")) }
    var link by remember { mutableStateOf(item.str("link") ?: "") }
    var postOn by remember { mutableStateOf(item.str("post_on") ?: "") }
    var editing by remember { mutableStateOf(false) }
    var showCaption by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    fun act(action: String, extra: JSONObject = JSONObject(), back: Boolean = true) {
        busy = true
        scope.launch {
            try { Api.patch("/api/queue", extra.put("id", id).put("action", action)); Toast.msg = "Done: ${action.replace('_', ' ')} #$id"; if (back) onBack() }
            catch (e: Exception) { Toast.msg = e.message }
            busy = false
        }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 120.dp)) {
        Header("Reel #$id", item.str("posted_at")?.let { "Posted ${istTime(it)} IST" } ?: "Added ${ago(item.str("added_at"))}", onBack) { Chip(statusLabel(st), statusColor(st)) }
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            VideoPlayer(videoUrl, item.str("thumb"), item.optLong("cover_offset_ms", 2500), Modifier.fillMaxWidth(0.72f).aspectRatio(9f / 16f))
        }
        Text(item.optString("title"), fontSize = 20.sp, fontWeight = FontWeight.Bold, color = C.text, modifier = Modifier.padding(top = 16.dp, bottom = 12.dp))
        item.optJSONObject("latest")?.let { s ->
            Card(pad = 14) {
                Row {
                    listOf("views" to "Views", "reach" to "Reach", "likes" to "Likes", "shares" to "Shares", "saved" to "Saves").forEach { (k, n) ->
                        Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(fmtNum(s.num(k)), fontFamily = Mono, color = C.text, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Text(n, fontSize = 11.sp, color = C.mut)
                        }
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            when (st) {
                "queued" -> { Btn("Post now", Modifier.weight(1f), primary = true, enabled = !busy) { act("post_now") }; Btn("Skip", Modifier.weight(1f), enabled = !busy) { act("skip") } }
                "skipped" -> Btn("Put back in queue", Modifier.weight(1f), primary = true, enabled = !busy) { act("unskip") }
                "failed" -> Btn("Retry posting", Modifier.weight(1f), primary = true, enabled = !busy) { act("retry") }
                "posted" -> Btn("Open on Instagram", Modifier.weight(1f), primary = true) { openUrl(ctx, item.str("permalink")) }
            }
        }
        if (st == "queued") {
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Btn("↑ Post earlier", Modifier.weight(1f), enabled = !busy) { act("up", back = false) }
                Btn("↓ Post later", Modifier.weight(1f), enabled = !busy) { act("down", back = false) }
            }
        }
        item.str("error")?.let { e -> Spacer(Modifier.height(12.dp)); ErrorBox(e) }
        item.str("link")?.let { l ->
            Spacer(Modifier.height(12.dp))
            Card(pad = 6) { RowItem(Icons.Filled.Link, "Repo link", l.removePrefix("https://"), onClick = { openUrl(ctx, l) }) }
        }
        Section("Caption", if (showCaption) "Show less" else "Show all") { showCaption = !showCaption }
        Card {
            Text(item.optString("caption"), color = C.text, fontSize = 14.sp, lineHeight = 20.sp, maxLines = if (showCaption) 100 else 4, overflow = TextOverflow.Ellipsis,
                modifier = Modifier.animateContentSize().clickable { showCaption = !showCaption })
        }
        Section("Edit details", if (editing) "Close" else "Open") { editing = !editing }
        if (editing) {
            Field(title, { title = it }, "Title"); Spacer(Modifier.height(8.dp))
            Field(caption, { caption = it }, "Caption", lines = 5); Spacer(Modifier.height(8.dp))
            Field(link, { link = it }, "Repo link (sent to commenters)"); Spacer(Modifier.height(8.dp))
            Field(postOn, { postOn = it }, "Fixed day YYYY-MM-DD (empty = auto)"); Spacer(Modifier.height(12.dp))
            Btn("Save changes", Modifier.fillMaxWidth(), primary = true, enabled = !busy) { act("edit", jo("title" to title, "caption" to caption, "link" to link, "post_on" to postOn)) }
        }
        Spacer(Modifier.height(24.dp))
        if (st != "posting") Btn(if (confirmDelete) "Tap again to delete #$id" else "Delete reel", Modifier.fillMaxWidth(), danger = true, enabled = !busy) {
            if (confirmDelete) act("delete") else confirmDelete = true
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
            Text("Upload a finished video. It posts at the next best time.", fontSize = 13.sp, color = C.mut)
            Spacer(Modifier.height(14.dp))
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).border(1.5.dp, if (video == null) C.line else C.ok, RoundedCornerShape(18.dp))
                .clickable { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)) }.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                IconTile(if (video == null) Icons.Filled.VideoLibrary else Icons.Filled.CheckCircle, if (video == null) C.text else C.ok)
                Spacer(Modifier.width(12.dp))
                Column { Text(if (video == null) "Pick video" else "Video picked", color = C.text, fontWeight = FontWeight.SemiBold); Text(if (video == null) "From your gallery" else "Tap to change", color = C.mut, fontSize = 12.sp) }
            }
            Spacer(Modifier.height(10.dp))
            Field(title, { title = it }, "Title"); Spacer(Modifier.height(8.dp))
            Field(caption, { caption = it }, "Caption", lines = 5); Spacer(Modifier.height(8.dp))
            Field(tags, { tags = it }, "Hashtags"); Spacer(Modifier.height(8.dp))
            Field(link, { link = it }, "Repo link (GitHub URL)"); Spacer(Modifier.height(8.dp))
            Field(postOn, { postOn = it }, "Fixed day YYYY-MM-DD (optional)")
            progress?.let { Spacer(Modifier.height(12.dp)); LinearProgressIndicator(progress = { it }, color = C.fg, trackColor = C.card2, modifier = Modifier.fillMaxWidth()); Text("Uploading ${(it * 100).toInt()}%", color = C.mut, fontSize = 12.sp) }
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
