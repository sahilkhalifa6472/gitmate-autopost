package site.gitmate.dashboard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CornerSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The four looks of the app. Picked in the side menu, used by every screen (colours, fonts, corners, tab bar). */
enum class Ui(val label: String, val about: String) {
    Cover("Cover", "Big reel covers"),
    Timetable("Timetable", "Time first, clean lists"),
    Chat("Chat", "Everything as a chat"),
    Widgets("Widgets", "24h clock and tiles"),
}

class Pal(
    val bg: Long, val card: Long, val card2: Long, val line: Long, val text: Long, val mut: Long,
    val fg: Long, val onFg: Long, val bar: Long, val acc: Long, val onAcc: Long, val soft: Long,
)

object UiState {
    var ui by mutableStateOf(Ui.Cover)
    /** A chosen design has its own mode; "light" / "dark" force one. */
    val ownDark get() = ui == Ui.Cover || ui == Ui.Widgets
    fun pick(u: Ui) { ui = u; Api.saveUi(u.name) }

    private val coverDark = Pal(0xFF000000, 0xFF141416, 0xFF232326, 0xFF2A2A2D, 0xFFFFFFFF, 0xFF9B9B9F, 0xFFFFFFFF, 0xFF000000, 0xFF000000, 0xFFFFFFFF, 0xFF000000, 0xFF1C1C1F)
    private val coverLight = Pal(0xFFFFFFFF, 0xFFF2F2F3, 0xFFE4E4E6, 0xFFDEDEE0, 0xFF0A0A0A, 0xFF66666B, 0xFF0A0A0A, 0xFFFFFFFF, 0xFFFFFFFF, 0xFF0A0A0A, 0xFFFFFFFF, 0xFFEDEDEF)
    private val timeLight = Pal(0xFFFFFFFF, 0xFFF4F4F5, 0xFFE8E9EA, 0xFFD5D6D8, 0xFF0B0B0B, 0xFF66686B, 0xFF0B0B0B, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFDF3D, 0xFF0B0B0B, 0xFFF4F4F5)
    private val timeDark = Pal(0xFF0E0F10, 0xFF1A1B1D, 0xFF28292C, 0xFF36383B, 0xFFFFFFFF, 0xFFA2A5A9, 0xFFFFFFFF, 0xFF0E0F10, 0xFF0E0F10, 0xFFFFDF3D, 0xFF0B0B0B, 0xFF1A1B1D)
    private val chatLight = Pal(0xFFFFFFFF, 0xFFF0F4F2, 0xFFDFE9E4, 0xFFE0E7E3, 0xFF10201A, 0xFF5D6B65, 0xFF0A7A53, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFBFE8D3, 0xFF10201A, 0xFFEAF0EC)
    private val chatDark = Pal(0xFF0F1613, 0xFF1B2521, 0xFF283530, 0xFF283530, 0xFFECF5F0, 0xFF97A9A0, 0xFF35C48D, 0xFF04140D, 0xFF0F1613, 0xFF17533C, 0xFFECF5F0, 0xFF090E0C)
    private val widDark = Pal(0xFF0C0C0E, 0xFF1C1C20, 0xFF2B2B31, 0xFF2B2B31, 0xFFFFFFFF, 0xFFA3A3AA, 0xFFFFFFFF, 0xFF0C0C0E, 0xFF1C1C20, 0xFFFFD43B, 0xFF2A2000, 0xFF17171A)
    private val widLight = Pal(0xFFF1F1F4, 0xFFFFFFFF, 0xFFE4E4EA, 0xFFE0E0E6, 0xFF111114, 0xFF64646C, 0xFF111114, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFD43B, 0xFF2A2000, 0xFFE8E8ED)
    fun pal(u: Ui, dark: Boolean) = when (u) {
        Ui.Cover -> if (dark) coverDark else coverLight
        Ui.Timetable -> if (dark) timeDark else timeLight
        Ui.Chat -> if (dark) chatDark else chatLight
        Ui.Widgets -> if (dark) widDark else widLight
    }

    private val inter = FontFamily(Font(R.font.inter_regular), Font(R.font.inter_semibold, FontWeight.SemiBold), Font(R.font.inter_bold, FontWeight.Bold))
    private val barlow = FontFamily(Font(R.font.barlow_regular), Font(R.font.barlow_medium, FontWeight.Medium), Font(R.font.barlow_semibold, FontWeight.SemiBold), Font(R.font.barlow_semibold, FontWeight.Bold))
    private val barlowC = FontFamily(Font(R.font.barlowc_semibold, FontWeight.SemiBold), Font(R.font.barlowc_bold, FontWeight.Bold))
    private val figtree = FontFamily(Font(R.font.figtree_400), Font(R.font.figtree_600, FontWeight.SemiBold), Font(R.font.figtree_700, FontWeight.Bold))
    private val bricolage = FontFamily(Font(R.font.bricolage_400), Font(R.font.bricolage_500, FontWeight.Medium), Font(R.font.bricolage_600, FontWeight.SemiBold), Font(R.font.bricolage_750, FontWeight.Bold))
    val body get() = when (ui) { Ui.Cover -> inter; Ui.Timetable -> barlow; Ui.Chat -> figtree; Ui.Widgets -> bricolage }
    /** big titles and numbers */
    val display get() = if (ui == Ui.Timetable) barlowC else body
}

/** Rounded corners of the current design (Timetable is square). */
fun rr(n: Int) = RoundedCornerShape(if (UiState.ui == Ui.Timetable) 0.dp else n.dp)
val pill get() = if (UiState.ui == Ui.Timetable) RoundedCornerShape(0.dp) else RoundedCornerShape(50)

/** Set by Main: opens the side menu. Null on pages without one. */
val LocalMenu = staticCompositionLocalOf<(() -> Unit)?> { null }

@Composable
fun MenuButton(tint: Color = C.text) {
    val open = LocalMenu.current ?: return
    Box(Modifier.width(40.dp).wrapContentWidth(Alignment.Start, unbounded = true).offset(x = (-10).dp).size(44.dp).clip(RoundedCornerShape(50)).clickable(onClick = open), contentAlignment = Alignment.Center) {
        Icon(Icons.Filled.Menu, "Menu", tint = tint, modifier = Modifier.size(25.dp))
    }
}

// ---------------- side menu ----------------
@Composable
fun SideMenu(paused: Boolean?, setPaused: (Boolean) -> Unit, open: (String) -> Unit, onLogout: () -> Unit) {
    Column(Modifier.fillMaxHeight().width(326.dp).background(C.bg).verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(horizontal = 18.dp, vertical = 14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(">_", fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = C.onFg, fontSize = 17.sp, modifier = Modifier.clip(rr(13)).background(C.fg).padding(horizontal = 11.dp, vertical = 7.dp))
            Spacer(Modifier.width(12.dp))
            Text("git.mate", color = C.text, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        }
        MenuTitle("App design")
        DesignPicker()
        Spacer(Modifier.height(12.dp))
        ModePicker()
        MenuTitle("Pages")
        MenuRow(Icons.Filled.VideoLibrary, "Queue") { open("queue") }
        MenuRow(Icons.Filled.Lightbulb, "Ideas") { open("ideas") }
        MenuRow(Icons.Filled.Language, "Website") { open("site") }
        MenuRow(Icons.Filled.Payments, "Orders") { open("orders") }
        MenuRow(Icons.Filled.Forum, "All Instagram chats") { open("inbox") }
        MenuTitle("Settings")
        if (paused != null) SwitchRow("Auto-posting", if (paused) "Paused: nothing will post" else "Running", !paused) { setPaused(!it) }
        MenuRow(Icons.Filled.Schedule, "Posting time") { open("settings") }
        MenuRow(Icons.Filled.AutoMode, "Auto-reply") { open("autoreply") }
        MenuRow(Icons.Filled.SmartDisplay, "YouTube") { open("youtube") }
        MenuRow(Icons.AutoMirrored.Filled.ReceiptLong, "Logs") { open("logs") }
        MenuRow(Icons.Filled.SystemUpdate, "Check for update", "v${BuildConfig.VERSION_NAME}") { UpdateCheck.trigger++ }
        MenuRow(Icons.AutoMirrored.Filled.Logout, "Log out") { onLogout() }
    }
}

@Composable
private fun MenuTitle(t: String) = Text(t, color = C.mut, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 22.dp, bottom = 9.dp))

@Composable
private fun MenuRow(icon: ImageVector, text: String, sub: String? = null, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(rr(14)).clickable(onClick = onClick).padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = C.text, modifier = Modifier.size(22.dp))
        Spacer(Modifier.width(16.dp))
        Text(text, color = C.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
        if (sub != null) Text(sub, color = C.mut, fontSize = 13.sp)
    }
}

/** 2 x 2 small pictures of the designs; a tap changes the whole app at once. */
@Composable
fun DesignPicker() {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Ui.entries.chunked(2).forEach { two ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                two.forEach { u ->
                    val on = UiState.ui == u
                    Column(Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).border(if (on) 2.5.dp else 1.dp, if (on) C.fg else C.line, RoundedCornerShape(16.dp)).clickable { UiState.pick(u) }.padding(8.dp)) {
                        MiniPreview(u)
                        Row(Modifier.padding(top = 7.dp, start = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(u.label, color = C.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                            if (on) Icon(Icons.Filled.CheckCircle, "Selected", tint = C.fg, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ModePicker() = Segmented(listOf("own" to "Original", "light" to "Light", "dark" to "Dark"), ThemeState.mode, { ThemeState.mode = it; Api.saveTheme(it) })

@Composable
private fun MiniPreview(u: Ui) {
    val p = UiState.pal(u, u == Ui.Cover || u == Ui.Widgets)
    val text = Color(p.text); val card = Color(p.card2); val fg = Color(p.fg)
    Box(Modifier.fillMaxWidth().height(82.dp).clip(RoundedCornerShape(10.dp)).background(Color(if (u == Ui.Chat) p.soft else p.bg)).border(1.dp, C.line, RoundedCornerShape(10.dp)).drawBehind {
        val w = size.width; val h = size.height; val d = density
        fun box(x: Float, y: Float, ww: Float, hh: Float, c: Color, r: Float = 3f) = drawRoundRect(c, Offset(x * w, y * h), androidx.compose.ui.geometry.Size(ww * w, hh * h), androidx.compose.ui.geometry.CornerRadius(r * d))
        when (u) {
            Ui.Cover -> { box(.08f, .1f, .84f, .5f, Color(0xFF4A4A50)); box(.14f, .42f, .4f, .11f, text); for (i in 0..2) box(.08f + i * .29f, .68f, .26f, .22f, card) }
            Ui.Timetable -> for (i in 0..3) { if (i == 1) box(0f, .28f, 1f, .22f, text, 0f); val c = if (i == 1) Color.White else text
                box(.08f, .11f + i * .22f, .24f, .1f, c, 0f); box(.42f, .13f + i * .22f, .4f, .06f, c.copy(alpha = .45f), 0f) }
            Ui.Chat -> { box(0f, 0f, 1f, .18f, fg, 0f); box(.08f, .27f, .6f, .2f, Color.White, 6f); box(.36f, .52f, .56f, .17f, Color(p.acc), 6f); box(.08f, .74f, .5f, .17f, Color.White, 6f) }
            Ui.Widgets -> { drawCircle(text, h * .27f, Offset(w * .27f, h * .38f), style = androidx.compose.ui.graphics.drawscope.Stroke(2.5f * d)); drawCircle(PINK, 4 * d, Offset(w * .27f, h * .11f))
                box(.52f, .1f, .4f, .26f, PINK, 6f); box(.52f, .41f, .4f, .26f, BLUE, 6f); box(.08f, .74f, .84f, .18f, YELLOW, 6f) }
        }
    })
}

val PINK = Color(0xFFFF5C93); val BLUE = Color(0xFF7DB4FF); val YELLOW = Color(0xFFFFD43B); val GREEN = Color(0xFF5FD99A)

// ---------------- tab bar ----------------
@Composable
fun TabBar(current: Tab?, modifier: Modifier, onSelect: (Tab) -> Unit) {
    val ui = UiState.ui
    val row: @Composable (Modifier) -> Unit = { m ->
        Row(m) {
            Tab.entries.forEach { t ->
                val on = t == current
                val c = if (on) C.fg else C.mut
                Column(Modifier.weight(1f).clickable(remember { MutableInteractionSource() }, null) { onSelect(t) }.padding(vertical = 9.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Box {
                        Icon(t.icon, null, tint = c, modifier = Modifier.size(23.dp))
                        if (t == Tab.Research && Badge.open > 0) Box(Modifier.align(Alignment.TopEnd).offset(x = 3.dp, y = (-1).dp).size(9.dp).clip(RoundedCornerShape(50)).background(Color(0xFFE0301E)))
                    }
                    Text(t.label, color = c, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 3.dp), maxLines = 1)
                }
            }
        }
    }
    if (ui == Ui.Widgets) Box(modifier.fillMaxWidth().background(androidx.compose.ui.graphics.Brush.verticalGradient(0f to C.bg.copy(alpha = 0f), .45f to C.bg)).navigationBarsPadding().padding(horizontal = 12.dp, vertical = 10.dp).clip(RoundedCornerShape(32.dp)).background(C.bar)) { row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 2.dp)) }
    else Column(modifier.fillMaxWidth().background(C.bar)) {
        if (ui != Ui.Cover) Box(Modifier.fillMaxWidth().height(if (ui == Ui.Timetable) 2.dp else 1.dp).background(if (ui == Ui.Timetable) C.text else C.line))
        row(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 4.dp))
    }
}

/** Number of open questions from Claude (red dot on the Research tab). */
object Badge { var open by mutableIntStateOf(0) }
