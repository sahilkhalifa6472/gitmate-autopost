package site.gitmate.dashboard

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL
import java.text.SimpleDateFormat
import java.util.*

// ---- colours: git.mate black & white, dark + light ----
/** "system" | "dark" | "light", saved in prefs (More > Theme). */
object ThemeState {
    var mode by mutableStateOf("system")
    var systemDark by mutableStateOf(true)
    val isDark: Boolean get() = when (mode) { "dark" -> true; "light" -> false; else -> systemDark }
}

object C {
    private val d get() = ThemeState.isDark
    val bg get() = if (d) Color(0xFF050505) else Color(0xFFF4F4F2)
    val card get() = if (d) Color(0xFF111111) else Color(0xFFFFFFFF)
    val card2 get() = if (d) Color(0xFF1C1C1C) else Color(0xFFEDEDEA)
    val line get() = if (d) Color(0xFF262626) else Color(0xFFE2E2DE)
    val text get() = if (d) Color(0xFFF5F5F5) else Color(0xFF111111)
    val mut get() = if (d) Color(0xFF8A8A8A) else Color(0xFF6E6E6A)
    /** main accent (white on dark, black on light) and the text on it */
    val fg get() = if (d) Color.White else Color(0xFF111111)
    val onFg get() = if (d) Color.Black else Color.White
    val bar get() = if (d) Color(0xEE141414) else Color(0xF2FFFFFF)
    val barLine get() = if (d) Color(0x33FFFFFF) else Color(0x1A000000)
    val ok get() = if (d) Color(0xFF4ADE80) else Color(0xFF16A34A)
    val err get() = if (d) Color(0xFFF87171) else Color(0xFFDC2626)
    val warn get() = if (d) Color(0xFFFBBF24) else Color(0xFFB45309)
    val ig = Color(0xFFE1306C)
    val yt = Color(0xFFFF3B30)
}

val Mono = FontFamily.Monospace

@Composable
fun GitmateTheme(content: @Composable () -> Unit) {
    ThemeState.systemDark = androidx.compose.foundation.isSystemInDarkTheme()
    val scheme = if (ThemeState.isDark) darkColorScheme(
        primary = C.fg, onPrimary = C.onFg, background = C.bg, surface = C.card,
        onSurface = C.text, onBackground = C.text, surfaceVariant = C.card2, outline = C.line,
        secondaryContainer = C.card2, onSecondaryContainer = C.text, error = C.err, surfaceContainerLow = C.bg,
    ) else lightColorScheme(
        primary = C.fg, onPrimary = C.onFg, background = C.bg, surface = C.card,
        onSurface = C.text, onBackground = C.text, surfaceVariant = C.card2, outline = C.line,
        secondaryContainer = C.card2, onSecondaryContainer = C.text, error = C.err, surfaceContainerLow = C.bg,
    )
    MaterialTheme(colorScheme = scheme, content = content)
}

// ---- tiny image loader (memory cache, no library = small APK) ----
object Img {
    private val cache = object : LruCache<String, Bitmap>(24 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap) = value.byteCount
    }
    suspend fun load(url: String): Bitmap? {
        cache.get(url)?.let { return it }
        return withContext(Dispatchers.IO) {
            try {
                val bytes = URL(url).openStream().use { it.readBytes() }
                val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
                var s = 1; while (o.outWidth / (s * 2) >= 360) s *= 2
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = s })
                    ?.also { cache.put(url, it) }
            } catch (_: Exception) { null }
        }
    }
}

@Composable
fun NetImage(url: String?, modifier: Modifier = Modifier) {
    var bmp by remember(url) { mutableStateOf<Bitmap?>(null) }
    LaunchedEffect(url) { if (url != null) bmp = Img.load(url) }
    val a by animateFloatAsState(if (bmp != null) 1f else 0f, tween(250), label = "img")
    Box(modifier.background(C.card2), contentAlignment = Alignment.Center) {
        if (bmp == null) Text(">_", color = C.mut, fontFamily = Mono, fontSize = 14.sp)
        bmp?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, alpha = a) }
    }
}

// ---- building blocks ----
@Composable
fun Card(modifier: Modifier = Modifier, pad: Int = 16, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier
            .clip(RoundedCornerShape(20.dp))
            .background(C.card)
            .border(1.dp, C.line, RoundedCornerShape(20.dp))
            .padding(pad.dp),
        content = content,
    )
}

@Composable
fun Title(text: String, sub: String? = null) {
    Column(Modifier.padding(top = 8.dp, bottom = 12.dp)) {
        Text(text, fontSize = 28.sp, fontWeight = FontWeight.Bold, color = C.text)
        if (sub != null) Text(sub, fontSize = 13.sp, color = C.mut)
    }
}

@Composable
fun Label(text: String) = Text(text.uppercase(), fontSize = 11.sp, letterSpacing = 1.2.sp, color = C.mut, fontWeight = FontWeight.SemiBold,
    modifier = Modifier.padding(top = 18.dp, bottom = 8.dp))

/** Segmented pill selector (platform / range). */
@Composable
fun <T> Segmented(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    Row(modifier.clip(RoundedCornerShape(50)).background(C.card).border(1.dp, C.line, RoundedCornerShape(50)).padding(4.dp)) {
        options.forEach { (v, label) ->
            val on = v == selected
            val bg by animateColorAsState(if (on) C.fg else Color.Transparent, tween(200), label = "seg")
            val fg by animateColorAsState(if (on) C.onFg else C.mut, tween(200), label = "segt")
            Box(
                Modifier.weight(1f).clip(RoundedCornerShape(50)).background(bg)
                    .clickable(remember { MutableInteractionSource() }, null) { onSelect(v) }
                    .padding(vertical = 9.dp),
                contentAlignment = Alignment.Center,
            ) { Text(label, color = fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }
        }
    }
}

@Composable
fun Pill(text: String, color: Color = C.mut) {
    Text(text, fontSize = 11.sp, color = color, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clip(RoundedCornerShape(50)).border(1.dp, color.copy(alpha = 0.4f), RoundedCornerShape(50)).padding(horizontal = 8.dp, vertical = 3.dp))
}

@Composable
fun Btn(text: String, modifier: Modifier = Modifier, primary: Boolean = false, danger: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val bg = when { primary -> C.fg; else -> C.card2 }
    val fg = when { primary -> C.onFg; danger -> C.err; else -> C.text }
    Box(
        modifier.clip(RoundedCornerShape(14.dp)).background(if (enabled) bg else bg.copy(alpha = 0.4f))
            .border(1.dp, if (primary) C.fg else C.line, RoundedCornerShape(14.dp))
            .clickable(enabled = enabled, onClick = onClick).padding(horizontal = 14.dp, vertical = 11.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, color = fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1) }
}

@Composable
fun Stat(label: String, value: String, sub: String? = null, modifier: Modifier = Modifier, accent: Color = C.text) {
    Card(modifier, pad = 14) {
        Text(label, fontSize = 12.sp, color = C.mut)
        Text(value, fontSize = 26.sp, fontWeight = FontWeight.Bold, color = accent, fontFamily = Mono, maxLines = 1)
        if (sub != null) Text(sub, fontSize = 11.sp, color = C.mut, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun Field(value: String, onChange: (String) -> Unit, label: String, modifier: Modifier = Modifier, lines: Int = 1, password: Boolean = false) {
    OutlinedTextField(
        value, onChange, modifier.fillMaxWidth(), label = { Text(label) }, singleLine = lines == 1, minLines = lines,
        visualTransformation = if (password) androidx.compose.ui.text.input.PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.fg, unfocusedBorderColor = C.line, focusedLabelColor = C.fg, cursorColor = C.fg),
    )
}

@Composable
fun SwitchRow(title: String, sub: String?, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 15.sp, color = C.text)
            if (sub != null) Text(sub, fontSize = 12.sp, color = C.mut)
        }
        Switch(checked, onChange, colors = SwitchDefaults.colors(checkedTrackColor = C.fg, checkedThumbColor = C.onFg, uncheckedTrackColor = C.card2, uncheckedBorderColor = C.line))
    }
}

@Composable
fun Empty(text: String) = Text(text, color = C.mut, fontSize = 14.sp, modifier = Modifier.fillMaxWidth().padding(24.dp))

@Composable
fun ErrorBox(text: String) {
    Text(text, color = C.err, fontSize = 13.sp, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
        .background(C.err.copy(alpha = 0.08f)).border(1.dp, C.err.copy(alpha = 0.3f), RoundedCornerShape(12.dp)).padding(12.dp))
}

/** Smooth area line chart of total views. */
@Composable
fun LineChart(points: List<Pair<Long, Long>>, modifier: Modifier = Modifier, color: Color = C.fg) {
    val anim by animateFloatAsState(1f, tween(700), label = "chart")
    Canvas(modifier) {
        if (points.size < 2) return@Canvas
        val minV = points.minOf { it.second }.toFloat(); val maxV = points.maxOf { it.second }.toFloat()
        val minT = points.first().first.toFloat(); val maxT = points.last().first.toFloat()
        val span = (maxV - minV).coerceAtLeast(1f)
        fun x(t: Long) = (t - minT) / (maxT - minT).coerceAtLeast(1f) * size.width
        fun y(v: Long) = size.height - ((v - minV) / span) * size.height * 0.9f * anim - size.height * 0.05f
        val path = Path()
        points.forEachIndexed { i, (t, v) ->
            if (i == 0) path.moveTo(x(t), y(v)) else {
                val (pt, pv) = points[i - 1]
                val mx = (x(pt) + x(t)) / 2
                path.cubicTo(mx, y(pv), mx, y(v), x(t), y(v))
            }
        }
        val fill = Path().apply { addPath(path); lineTo(size.width, size.height); lineTo(0f, size.height); close() }
        drawPath(fill, Brush.verticalGradient(listOf(color.copy(alpha = 0.25f), Color.Transparent)))
        drawPath(path, color, style = Stroke(width = 2.5.dp.toPx(), cap = StrokeCap.Round))
        val (lt, lv) = points.last()
        drawCircle(color, 4.dp.toPx(), Offset(x(lt), y(lv)))
    }
}

// ---- formatting ----
fun fmtNum(v: Long?): String = when {
    v == null -> "–"
    v >= 1_000_000 -> String.format(Locale.US, "%.1fM", v / 1e6)
    v >= 10_000 -> String.format(Locale.US, "%.1fk", v / 1e3)
    else -> v.toString()
}

private val isoParsers = listOf("yyyy-MM-dd'T'HH:mm:ss.SSSX", "yyyy-MM-dd'T'HH:mm:ssX", "yyyy-MM-dd'T'HH:mm:ss+SSSS")
fun parseIso(s: String?): Long? {
    if (s.isNullOrEmpty()) return null
    for (p in isoParsers) try { return SimpleDateFormat(p, Locale.US).parse(s.replace("+0000", "Z"))?.time } catch (_: Exception) {}
    return null
}
fun ago(s: String?): String {
    val t = parseIso(s) ?: return ""
    val m = (System.currentTimeMillis() - t) / 60000
    return when { m < 1 -> "now"; m < 60 -> "${m}m ago"; m < 1440 -> "${m / 60}h ago"; else -> "${m / 1440}d ago" }
}
fun istTime(s: String?): String {
    val t = parseIso(s) ?: return ""
    return SimpleDateFormat("d MMM, h:mm a", Locale.US).apply { timeZone = TimeZone.getTimeZone("Asia/Kolkata") }.format(Date(t))
}
