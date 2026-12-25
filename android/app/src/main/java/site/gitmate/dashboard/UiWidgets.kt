package site.gitmate.dashboard

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*

// Design 4, Widgets: a 24-hour clock with today's posts, and colour tiles.

private val B = FontWeight.Bold
private val S = FontWeight.SemiBold
private val M = FontWeight.Medium
private val YT = Color(0xFFFF4B3A)
private val R = RoundedCornerShape(26.dp)

@Composable
private fun WHead(t: String, trailing: @Composable (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) { MenuButton(); Tx(t, 30, w = B, m = Modifier.weight(1f), tight = -.03f, lines = 1); trailing?.invoke() }

@Composable
private fun Tile(l: String, v: String, bg: Color, fg: Color, m: Modifier, sub: String? = null, onClick: () -> Unit = {}) = Column(m.clip(R).background(bg).clickable(onClick = onClick).padding(horizontal = 18.dp, vertical = 13.dp)) {
    Tx(l, 15, fg.copy(alpha = .8f), M, lines = 1); Tx(v, 43, fg, B, big = true, tight = -.04f, lines = 1); if (sub != null) Tx(sub, 14, fg.copy(alpha = .8f))
}

private val pinkInk = Color(0xFF2B0011); private val blueInk = Color(0xFF001A3D); private val yellowInk = Color(0xFF2A2000); private val greenInk = Color(0xFF00281A)

@Composable
private fun Dial(f: Feeds, nav: Nav) {
    val n = f.next; val now = hourOf(Clock.now); val text = C.text; val off = C.mut.copy(alpha = .45f); val bg = C.bg; val nowC = if (ThemeState.isDark) YELLOW else Color(0xFFE0A800)
    val ps = f.today
    Box(Modifier.fillMaxWidth().height(312.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(304.dp)) {
            val c = size.width / 2; val d = density
            fun at(h: Float, r: Float): Offset { val a = h / 24 * 2 * Math.PI - Math.PI / 2; return Offset(c + (r * d * Math.cos(a)).toFloat(), c + (r * d * Math.sin(a)).toFloat()) }
            for (q in 0 until 96) { val h = q / 4f; drawLine(if (h < now) text else off, at(h, 142f), at(h, if (q % 24 == 0) 126f else if (q % 4 == 0) 132f else 136f), (if (q % 4 == 0) 2.4f else 1.3f) * d, StrokeCap.Round) }
            drawLine(nowC, at(now, 149f), at(now, 118f), 4 * d, StrokeCap.Round)
            ps.forEachIndexed { i, p ->
                // posts at the same time sit next to each other, inwards
                val k = ps.take(i).count { kotlin.math.abs(it.at - p.at) < 40 * 60000 }
                val o = at(hourOf(p.at), 134f - k * 20f); drawCircle(bg, 11 * d, o); drawCircle(if (p.yt) YT else PINK, 8 * d, o)
            }
        }
        listOf(Triple("12 AM", 0.dp, (-106).dp), Triple("6 AM", 100.dp, 0.dp), Triple("12 PM", 0.dp, 106.dp), Triple("6 PM", (-100).dp, 0.dp)).forEach { (t, x, y) -> Tx(t, 12, C.mut, m = Modifier.offset(x, y)) }
        Column(Modifier.widthIn(max = 160.dp).clickable(enabled = n != null) { nav.reel(n!!.item) }, horizontalAlignment = Alignment.CenterHorizontally) {
            Tx(if (f.paused) "Paused" else if (n == null) "Next post" else if (n.day == dayOf(Clock.now)) "Next post" else dayName(n.day), 15, C.mut)
            Tx(n?.time ?: "Not set", 33, w = B, big = true, tight = -.04f, lines = 1)
            Tx(n?.let { "in ${left(it.at)}" } ?: "${f.waiting.size} waiting", 15, C.mut)
        }
    }
    Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 14.dp), horizontalArrangement = Arrangement.spacedBy(18.dp, Alignment.CenterHorizontally)) {
        listOf(PINK to "Instagram ${ps.count { !it.yt }}", YT to "YouTube ${ps.count { it.yt }}", nowC to "Now").forEach { (c, t) -> Row(verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(10.dp).clip(CircleShape).background(c)); Tx(t, 14, m = Modifier.padding(start = 6.dp)) } }
    }
}

@Composable
fun WidToday(f: Feeds, nav: Nav) = LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
    item { WHead(fmtDay("EEEE, d MMM", Clock.now)) { Bell(f) { nav.tab(Tab.Research) } }; Dial(f, nav) }
    item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Tile("Views, 24h", fmtNum(f.views24), PINK, pinkInk, Modifier.weight(1f)) { nav.tab(Tab.Stats) }; Tile("Messages today", fmtNum(f.n("sent_today")), BLUE, blueInk, Modifier.weight(1f)) { nav.tab(Tab.Messages) } } }
    f.question?.let { q -> item { Row(Modifier.fillMaxWidth().clip(R).background(YELLOW).clickable { nav.tab(Tab.Research) }.padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Tx("Question from Claude", 15, yellowInk.copy(alpha = .8f), M); Tx(q.question ?: "", 18, yellowInk, S, lines = 2) }; Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = yellowInk) } } }
    item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Tile("Active chats", fmtNum(f.n("active")), C.card, C.text, Modifier.weight(1f)) { nav.tab(Tab.Messages) }; Tile("Paid", fmtNum(f.n("paid")), GREEN, greenInk, Modifier.weight(1f)) { nav.page("orders") } } }
}

@Composable
fun WidSchedule(f: Feeds, nav: Nav) {
    var off by remember { mutableIntStateOf(-1) }
    val days = (0..3).map { dayOf(Clock.now + (off + it) * 864e5.toLong()) }; val today = dayOf(Clock.now)
    val hour = 30.dp; val all = f.posts.groupBy { it.day }
    Column(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Box(Modifier.padding(horizontal = 4.dp)) { WHead("Schedule") {
            listOf(Icons.AutoMirrored.Filled.KeyboardArrowLeft to -1, Icons.AutoMirrored.Filled.KeyboardArrowRight to 1).forEach { (i, k) -> Box(Modifier.size(44.dp).clip(CircleShape).clickable { off = (off + k).coerceIn(-7, 7) }, contentAlignment = Alignment.Center) { Icon(i, if (k < 0) "Earlier" else "Later", tint = C.text, modifier = Modifier.size(28.dp)) } }
            AddBtn(nav)
        } }
        Row(Modifier.padding(start = 48.dp, bottom = 6.dp), horizontalArrangement = Arrangement.spacedBy(7.dp)) { days.forEach { d -> Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) { Tx(fmtDay("EEE", dayMs(d)), 14, if (d == today) C.text else C.mut, if (d == today) S else FontWeight.Normal); Tx(fmtDay("d", dayMs(d)), 21, w = B) } } }
        val sc = rememberScrollState(); val start = with(androidx.compose.ui.platform.LocalDensity.current) { (hour * 7).roundToPx() }
        LaunchedEffect(Unit) { sc.scrollTo(start) }
        Column(Modifier.weight(1f).verticalScroll(sc)) {
            // close posts push each other down, so a busy evening can need more than 24 hours of height
            val tall = days.maxOf { d -> all[d].orEmpty().fold(-100f) { free, p -> maxOf(hourOf(p.at) * 30f, free) + 77f } }
            Box(Modifier.fillMaxWidth().height(maxOf(730f, tall + 6f).dp)) {
                for (h in 0..21 step 3) Tx(if (h == 0) "12 AM" else if (h < 12) "$h AM" else if (h == 12) "12 PM" else "${h - 12} PM", 13, C.mut, m = Modifier.offset(y = hour * h), lines = 1)
                Row(Modifier.padding(start = 48.dp).fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(7.dp)) { days.forEach { d ->
                    Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(18.dp)).background(if (d == today) C.card2 else C.soft)) {
                        var free = -100f
                        all[d].orEmpty().forEach { p ->
                            val y = maxOf(hourOf(p.at) * 30f, free); free = y + 77f
                            Column(Modifier.offset(y = y.dp).padding(horizontal = 4.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if (p.yt) YT else PINK).clickable { nav.reel(p.item) }) {
                                PostPic(p, Modifier.fillMaxWidth().height(53.dp).clip(RoundedCornerShape(12.dp)))
                                Tx(p.time, 13, if (p.yt) Color.Black else pinkInk, S, lines = 1, m = Modifier.fillMaxWidth().padding(start = 5.dp, top = 1.dp, bottom = 3.dp))
                            }
                        }
                    }
                } }
                if (today in days) Row(Modifier.offset(y = hour * hourOf(Clock.now)), verticalAlignment = Alignment.CenterVertically) { Spacer(Modifier.width(42.dp)); Box(Modifier.fillMaxWidth().height(3.dp).clip(CircleShape).background(if (ThemeState.isDark) YELLOW else Color(0xFFE0A800))) }
            }
            Row(Modifier.padding(top = 12.dp).fillMaxWidth().clip(R).background(C.card).clickable { nav.page("queue") }.padding(18.dp)) { Tx("${f.waiting.size} more reels wait for a time", 16, w = S, m = Modifier.weight(1f)); Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = C.mut) }
            Spacer(Modifier.height(120.dp))
        }
    }
}

@Composable
fun WidResearch(f: Feeds, nav: Nav) = LazyColumn(Modifier.fillMaxSize().imePadding(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
    item { WHead("Research") }
    if (f.studies.isEmpty()) item { NoResearch() }
    items(f.studies, key = { it.id }) { s ->
        if (s.note) { NoteRow(s); return@items }
        Column(Modifier.padding(bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (s.question != null) Column(Modifier.fillMaxWidth().clip(R).background(if (s.open) YELLOW else C.card).padding(18.dp)) {
                val c = if (s.open) yellowInk else C.text
                Tx(if (s.open) "Question from Claude" else "Answered", 15, c.copy(alpha = .8f), M); Tx(s.question, 24, c, B, big = true, tight = -.02f, m = Modifier.padding(top = 5.dp, bottom = 14.dp))
                if (s.open) {
                    if (s.options.isNotEmpty()) Row(Modifier.padding(bottom = 9.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { s.options.take(3).forEachIndexed { i, o -> Choice(o, if (i == 0) yellowInk else Color(0x80FFFFFF), if (i == 0) Color.White else yellowInk) { f.answer(s.id, o) } } }
                    Composer("Write your answer", bg = Color(0x80FFFFFF), fg = yellowInk, hintColor = yellowInk.copy(alpha = .75f), btn = yellowInk, onBtn = Color.White, enabled = !f.sending) { f.answer(s.id, it) }
                } else Answered(s, c)
            }
            Column(Modifier.fillMaxWidth().clip(R).background(C.card).padding(18.dp)) { Tx("${s.source}, ${fmtDay("d MMMM", s.at)}", 14, C.mut); Tx(s.title, 21, w = B, big = true, m = Modifier.padding(top = 3.dp)) }
            s.numbers.take(4).chunked(2).forEach { two -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { two.forEach { n ->
                Box(Modifier.weight(1f).height(118.dp).clip(R).background(C.card)) {
                    val u = n.str("thumb")
                    if (u != null) { NetImage(u, Modifier.fillMaxSize()); Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.1f to Color(0x33000000), .8f to Color(0xE0000000)))) }
                    val c = if (u != null) Color.White else C.text
                    Column(Modifier.align(Alignment.BottomStart).padding(horizontal = 16.dp, vertical = 12.dp)) { Tx(n.optString("value"), 27, c, B, big = true, lines = 1); Tx(listOfNotNull(n.optString("label"), n.str("sub")).joinToString(", "), 14, c.copy(alpha = .85f), lines = 1) }
                }
            }; if (two.size == 1) Spacer(Modifier.weight(1f)) } }
            s.learned.forEach { Row(Modifier.fillMaxWidth().clip(R).background(C.card).padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Filled.Lightbulb, null, tint = if (ThemeState.isDark) YELLOW else Color(0xFFB88A00), modifier = Modifier.size(20.dp)); Tx(it, 16, w = M, m = Modifier.padding(start = 14.dp)) } }
        }
    }
    item { NoteBox(f) }
}

@Composable
fun WidMessages(f: Feeds, nav: Nav) {
    var who by remember { mutableStateOf(Who.Needs) }
    val sent = f.n("sent_today") ?: 0; val lim = (f.n("limit") ?: 1).coerceAtLeast(1); val fill = (sent.toFloat() / lim * 25).toInt().coerceIn(if (sent > 0) 1 else 0, 25)
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp)) {
        item {
            WHead("Messages")
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Column(Modifier.fillMaxWidth().clip(R).background(BLUE).padding(18.dp)) {
                    Tx("Sent today", 15, blueInk.copy(alpha = .85f), M); Tx("$sent", 74, blueInk, B, big = true, tight = -.05f, lines = 1)
                    Row(Modifier.padding(top = 6.dp, bottom = 7.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) { repeat(25) { Box(Modifier.weight(1f).height(22.dp).clip(RoundedCornerShape(4.dp)).background(if (it < fill) blueInk else blueInk.copy(alpha = .17f))) } }
                    Tx("The limit is $lim a day", 15, blueInk.copy(alpha = .85f), M)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Tile("Active chats", fmtNum(f.n("active")), C.card, C.text, Modifier.weight(1f)) { who = Who.Active }; Tile("Interested", fmtNum(f.interested), C.card, C.text, Modifier.weight(1f)) { who = Who.Interested } }
                Row(Modifier.fillMaxWidth().clip(R).background(GREEN).clickable { nav.page("orders") }.padding(horizontal = 18.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Tx("Paid", 15, greenInk.copy(alpha = .85f), M); Tx(fmtNum(f.n("paid")), 43, greenInk, B, big = true, lines = 1) }; Tx("See orders", 16, greenInk, S); Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = greenInk, modifier = Modifier.padding(start = 8.dp)) }
            }
            Spacer(Modifier.height(16.dp)); WhoRow(f, who) { who = it }
        }
        val l = people(f, who)
        if (l.isEmpty()) item { Empty("Nobody here right now.") }
        items(l) { p -> PersonRow(p) { nav.person(p.j) } }
    }
}
