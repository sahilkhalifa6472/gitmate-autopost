package site.gitmate.dashboard

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Api.init(this)
        ThemeState.mode = Api.themeMode
        setContent {
            GitmateTheme {
                val dark = ThemeState.isDark
                LaunchedEffect(dark) {
                    val t = android.graphics.Color.TRANSPARENT
                    val st = if (dark) SystemBarStyle.dark(t) else SystemBarStyle.light(t, t)
                    enableEdgeToEdge(st, st)
                }
                Root()
            }
        }
    }
}

enum class Tab(val label: String, val icon: ImageVector) {
    Stats("Stats", Icons.Filled.Home),
    Queue("Queue", Icons.Filled.List),
    Inbox("Inbox", Icons.Filled.Email),
    YouTube("YouTube", Icons.Filled.PlayArrow),
    More("More", Icons.Filled.Settings),
}

/** Shared toast-like message at the top of the screen. */
object Toast { var msg by mutableStateOf<String?>(null) }

fun openUrl(ctx: android.content.Context, url: String?) {
    if (url.isNullOrEmpty()) return
    try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
}

@Composable
fun Root() {
    var loggedIn by remember { mutableStateOf(Api.loggedIn) }
    Box(Modifier.fillMaxSize().background(C.bg)) {
        AnimatedContent(loggedIn, transitionSpec = { fadeIn(tween(300)) togetherWith fadeOut(tween(200)) }, label = "root") { ok ->
            if (ok) Main(onLogout = { Api.logout(); loggedIn = false }) else LoginScreen { loggedIn = true }
        }
        UpdateGate(loggedIn)
        ToastHost()
    }
}

@Composable
fun Main(onLogout: () -> Unit) {
    var tab by rememberSaveable { mutableStateOf(Tab.Stats) }
    var sub by remember { mutableStateOf<String?>(null) } // sub page inside More
    BackHandler(enabled = sub != null || tab != Tab.Stats) { if (sub != null) sub = null else tab = Tab.Stats }
    // a 401 anywhere logs out
    LaunchedEffect(Unit) { while (true) { kotlinx.coroutines.delay(1500); if (!Api.loggedIn) { onLogout(); break } } }
    Box(Modifier.fillMaxSize()) {
        AnimatedContent(Screen(tab, sub), transitionSpec = {
            (fadeIn(tween(220)) + slideInVertically(tween(260)) { it / 24 }) togetherWith fadeOut(tween(150))
        }, label = "tab") { scr ->
            val t = scr.tab; val s = scr.sub
            Box(Modifier.fillMaxSize().statusBarsPadding()) {
                when (t) {
                    Tab.Stats -> StatsScreen()
                    Tab.Queue -> QueueScreen()
                    Tab.Inbox -> InboxScreen()
                    Tab.YouTube -> YouTubeScreen()
                    Tab.More -> when (s) {
                        "settings" -> SettingsScreen { sub = null }
                        "orders" -> OrdersScreen { sub = null }
                        "logs" -> LogsScreen { sub = null }
                        "autoreply" -> AutoReplyScreen { sub = null }
                        else -> MoreScreen(open = { sub = it }, onLogout = onLogout)
                    }
                }
            }
        }
        TabBar(tab, Modifier.align(Alignment.BottomCenter)) { if (it == tab) sub = null; tab = it }
    }
}

@Composable
fun TabBar(current: Tab, modifier: Modifier, onSelect: (Tab) -> Unit) {
    Row(
        modifier.navigationBarsPadding().padding(horizontal = 16.dp, vertical = 10.dp).fillMaxWidth()
            .clip(RoundedCornerShape(28.dp)).background(C.bar)
            .border(1.dp, C.barLine, RoundedCornerShape(28.dp)).padding(6.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Tab.entries.forEach { t ->
            val on = t == current
            val bg by androidx.compose.animation.animateColorAsState(if (on) C.fg else Color.Transparent, tween(220), label = "tb")
            val fg by androidx.compose.animation.animateColorAsState(if (on) C.onFg else C.mut, tween(220), label = "tbf")
            Column(
                Modifier.weight(1f).clip(RoundedCornerShape(22.dp)).background(bg)
                    .clickable(remember { MutableInteractionSource() }, null) { onSelect(t) }.padding(vertical = 7.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Icon(t.icon, t.label, tint = fg, modifier = Modifier.size(20.dp))
                Text(t.label, color = fg, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
fun ToastHost() {
    val m = Toast.msg
    LaunchedEffect(m) { if (m != null) { kotlinx.coroutines.delay(2600); Toast.msg = null } }
    AnimatedVisibility(m != null, enter = fadeIn() + slideInVertically { -it }, exit = fadeOut() + slideOutVertically { -it },
        modifier = Modifier.statusBarsPadding().padding(12.dp)) {
        Text(m ?: "", color = C.onFg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.fg).padding(14.dp))
    }
}

/** Checks for a new version on start; shows the update sheet when there is one. */
@Composable
fun UpdateGate(loggedIn: Boolean) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var rel by remember { mutableStateOf<Release?>(null) }
    var progress by remember { mutableStateOf<Float?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var dismissed by remember { mutableStateOf(false) }
    LaunchedEffect(loggedIn) { if (loggedIn) rel = try { Updater.check() } catch (_: Exception) { null } }
    val manual = UpdateCheck.trigger
    LaunchedEffect(manual) {
        if (manual == 0) return@LaunchedEffect
        dismissed = false
        rel = try { Updater.check() } catch (e: Exception) { Toast.msg = e.message; null }
        if (rel == null) Toast.msg = "App is up to date (v${BuildConfig.VERSION_NAME})"
    }
    val r = rel ?: return
    if (dismissed && !r.force) return
    AlertDialog(
        onDismissRequest = { if (!r.force && progress == null) dismissed = true },
        containerColor = C.card,
        title = { Text("Update ready: v${r.name}", color = C.text, fontWeight = FontWeight.Bold) },
        text = {
            Column {
                if (r.notes.isNotBlank()) Text(r.notes, color = C.mut, fontSize = 14.sp)
                if (r.size > 0) Text("${r.size / 1024 / 1024} MB", color = C.mut, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                progress?.let {
                    Spacer(Modifier.height(12.dp))
                    LinearProgressIndicator(progress = { it }, color = C.fg, trackColor = C.card2, modifier = Modifier.fillMaxWidth())
                }
                err?.let { Spacer(Modifier.height(8.dp)); Text(it, color = C.err, fontSize = 13.sp) }
                if (!Updater.canInstall(ctx)) Text("First allow git.mate to install updates (one time). The button opens that setting.", color = C.warn, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
            }
        },
        confirmButton = {
            Btn(if (progress != null) "Downloading…" else "Update now", primary = true, enabled = progress == null) {
                if (!Updater.canInstall(ctx)) { Updater.openInstallPermission(ctx); return@Btn }
                err = null; progress = 0f
                scope.launch {
                    try { val f = Updater.download(ctx, r) { progress = it }; Updater.install(ctx, f) }
                    catch (e: Exception) { err = e.message }
                    progress = null
                }
            }
        },
        dismissButton = { if (!r.force) Btn("Later") { dismissed = true } },
    )
}

data class Screen(val tab: Tab, val sub: String?)

object UpdateCheck { var trigger by mutableIntStateOf(0) }
