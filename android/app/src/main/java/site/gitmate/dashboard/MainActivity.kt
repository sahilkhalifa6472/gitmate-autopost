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
import androidx.compose.material.icons.automirrored.filled.*

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Api.init(this)
        Site.init(this)
        ThemeState.mode = Api.themeMode
        UiState.ui = Ui.entries.firstOrNull { it.name == Api.uiName } ?: Ui.Cover
        handle(intent)
        ResearchCheck.schedule(this)
        // heads-up notification for shared links (Android 13+ asks once)
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 7)
        setContent {
            GitmateTheme {
                val dark = ThemeState.isDark || Bars.overDark
                LaunchedEffect(dark) {
                    val t = android.graphics.Color.TRANSPARENT
                    val st = if (dark) SystemBarStyle.dark(t) else SystemBarStyle.light(t, t)
                    enableEdgeToEdge(st, st)
                }
                Root()
            }
        }
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); handle(intent) }
    override fun onResume() { super.onResume(); Resumed.count++ }
    /** a tap on a research notification opens the Research tab */
    private fun handle(i: Intent?) { if (i?.getStringExtra("tab") == "research") { OpenTab.tab = Tab.Research; i.removeExtra("tab") } }
}

object OpenTab { var tab by mutableStateOf<Tab?>(null) }
object Resumed { var count by mutableIntStateOf(0) }
/** True while a dark picture sits behind the status bar (Cover home), so its icons stay white in light mode. */
object Bars { var overDark by mutableStateOf(false) }

enum class Tab(val label: String, val icon: ImageVector) {
    Today("Today", Icons.Filled.Home),
    Schedule("Schedule", Icons.Filled.CalendarMonth),
    Research("Research", Icons.Filled.Lightbulb),
    Messages("Messages", Icons.Filled.Forum),
    Stats("Stats", Icons.Filled.Insights),
}

/** Pages with their own bar at the bottom: no tab bar there. */
private val FULL_SCREEN = setOf("chat", "person", "site-edit", "site-collection", "site-settings", "site-web")

/** A page opened on top of a tab (reel, chat, settings…). */
data class Route(val name: String, val data: org.json.JSONObject? = null)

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
    var tab by rememberSaveable { mutableStateOf(Tab.Today) }
    val stack = remember { mutableStateListOf<Route>() }
    val push: (Route) -> Unit = { stack.add(it) }
    val site: (String, org.json.JSONObject?) -> Unit = { name, data -> push(Route(name, data)) }
    val pop: () -> Unit = { if (stack.isNotEmpty()) stack.removeAt(stack.lastIndex) }
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val feeds = rememberFeeds()
    val settings = rememberLoader { Api.get("/api/settings") }
    val act = rememberAction(settings)
    BackHandler(enabled = stack.isNotEmpty() || tab != Tab.Today) { if (stack.isNotEmpty()) pop() else tab = Tab.Today }
    BackHandler(enabled = drawer.isOpen) { scope.launch { drawer.close() } }
    LaunchedEffect(OpenTab.tab) { OpenTab.tab?.let { stack.clear(); tab = it; OpenTab.tab = null; feeds.research.refresh() } }
    // back in the app: load the numbers again when they are older than a minute
    LaunchedEffect(Resumed.count) { feeds.refreshIfOld() }
    // a 401 anywhere logs out
    LaunchedEffect(Unit) { while (true) { kotlinx.coroutines.delay(1500); if (!Api.loggedIn) { onLogout(); break } } }
    val nav = remember { Nav(
        tab = { stack.clear(); tab = it }, reel = { push(Route("reel", it)) }, person = { push(Route("person", it)) },
        page = { push(Route(it)) }, addReel = { AddReel.open = true },
    ) }
    val coverHome = UiState.ui == Ui.Cover && tab == Tab.Today && stack.isEmpty()
    SideEffect { Bars.overDark = coverHome }
    ModalNavigationDrawer(
        drawerState = drawer, gesturesEnabled = drawer.isOpen || stack.isEmpty(),
        drawerContent = {
            ModalDrawerSheet(drawerShape = rr(0), drawerContainerColor = C.bg, windowInsets = WindowInsets(0), modifier = Modifier.width(326.dp)) {
                SideMenu(settings.data?.optBoolean("paused"),
                    setPaused = { p -> act({ Api.post("/api/settings", jo("paused" to p)) }, if (p) "Auto-posting paused" else "Auto-posting resumed") },
                    open = { scope.launch { drawer.close() }; stack.clear(); push(Route(it)) }, onLogout = onLogout)
            }
        },
    ) {
        CompositionLocalProvider(LocalMenu provides { scope.launch { drawer.open() } }) {
            Box(Modifier.fillMaxSize().background(C.bg)) {
                AnimatedContent(Screen(tab, stack.lastOrNull()), transitionSpec = {
                    if (targetState.route != null && targetState.route != initialState.route)
                        (slideInHorizontally(tween(280)) { it / 3 } + fadeIn(tween(220))) togetherWith fadeOut(tween(150))
                    else fadeIn(tween(200)) togetherWith fadeOut(tween(130))
                }, label = "tab") { scr ->
                    val r = scr.route
                    val hero = UiState.ui == Ui.Cover && r == null && scr.tab == Tab.Today
                    Box(Modifier.fillMaxSize().background(if (UiState.ui == Ui.Chat && r == null && (scr.tab == Tab.Today || scr.tab == Tab.Research)) C.soft else C.bg).then(if (hero) Modifier else Modifier.statusBarsPadding())) {
                        if (r != null) when (r.name) {
                            "reel" -> ReelDetail(r.data!!, pop)
                            "chat" -> ChatScreen(r.data!!, pop)
                            "person" -> PersonScreen(r.data!!, pop) { feeds.messages.refresh() }
                            "queue" -> QueueScreen { push(Route("reel", it)) }
                            "ideas" -> IdeasScreen()
                            "site" -> SiteScreen(site)
                            "inbox" -> InboxScreen(pop, { push(Route("chat", it)) }, { push(Route("autoreply")) })
                            "youtube" -> YouTubeScreen(pop)
                            "settings" -> SettingsScreen(pop)
                            "orders" -> OrdersScreen(pop)
                            "logs" -> LogsScreen(pop)
                            "autoreply" -> AutoReplyScreen(pop)
                            "site-listings" -> SiteListingsScreen(pop, site)
                            "site-edit" -> SiteEditScreen(r.data, pop)
                            "site-analytics" -> SiteAnalyticsScreen(pop)
                            "site-orders" -> SiteOrdersScreen(pop)
                            "site-waitlist" -> SiteWaitlistScreen(pop)
                            "site-collections" -> SiteCollectionsScreen(pop, site)
                            "site-collection" -> SiteCollectionScreen(r.data!!, pop)
                            "site-design" -> SiteDesignScreen(pop, site)
                            "site-settings" -> SiteSettingsScreen(pop)
                            "site-web" -> SiteWebScreen(r.data!!.optString("path"), r.data.optString("title"), pop)
                        } else when (scr.tab) {
                            Tab.Today -> FeedPage(feeds.all) { TodayScreen(feeds, nav) }
                            Tab.Schedule -> FeedPage(listOf(feeds.schedule)) { ScheduleScreen(feeds, nav) }
                            Tab.Research -> FeedPage(listOf(feeds.research)) { ResearchScreen(feeds, nav) }
                            Tab.Messages -> FeedPage(listOf(feeds.messages)) { MessagesScreen(feeds, nav) }
                            Tab.Stats -> StatsScreen()
                        }
                    }
                }
                if (stack.lastOrNull()?.name !in FULL_SCREEN) TabBar(if (stack.isEmpty()) tab else null, Modifier.align(Alignment.BottomCenter)) { stack.clear(); tab = it }
            }
        }
    }
    if (AddReel.open) AddReelSheet(onClose = { AddReel.open = false }, onAdded = { AddReel.open = false; feeds.schedule.refresh() })
}

/** Where a tap leads; one object for all four designs. */
class Nav(val tab: (Tab) -> Unit, val reel: (org.json.JSONObject) -> Unit, val person: (org.json.JSONObject) -> Unit, val page: (String) -> Unit, val addReel: () -> Unit)
object AddReel { var open by mutableStateOf(false) }

@Composable
fun ToastHost() {
    val m = Toast.msg
    LaunchedEffect(m) { if (m != null) { kotlinx.coroutines.delay(2600); Toast.msg = null } }
    AnimatedVisibility(m != null, enter = fadeIn() + slideInVertically { -it }, exit = fadeOut() + slideOutVertically { -it },
        modifier = Modifier.statusBarsPadding().padding(12.dp)) {
        Text(m ?: "", color = C.onFg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
            modifier = Modifier.fillMaxWidth().clip(rr(16)).background(C.fg).padding(14.dp))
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

data class Screen(val tab: Tab, val route: Route?)

object UpdateCheck { var trigger by mutableIntStateOf(0) }
