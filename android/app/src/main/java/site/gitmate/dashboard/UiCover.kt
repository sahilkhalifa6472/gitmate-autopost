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

// Design 1, Cover: black, the reel covers do the talking, every post has its picture and time.

private val B = FontWeight.Bold
private val S = FontWeight.SemiBold

@Composable
private fun CTitle(t: String, trailing: @Composable (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
    MenuButton(); Tx(t, 30, w = B, m = Modifier.weight(1f), big = true, tight = -.03f); trailing?.invoke()
}

@Composable
private fun Lab(t: String, r: String? = null, onClick: (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(top = 18.dp, bottom = 9.dp), verticalAlignment = Alignment.CenterVertically) {
    Tx(t, 17, w = S, m = Modifier.weight(1f)); if (r != null) Tx(r, 14, C.mut)
}

@Composable
private fun Num(v: String, l: String, size: Int = 23, onClick: () -> Unit) = Column(Modifier.clickable(onClick = onClick)) { Tx(v, size, w = B, big = true, tight = -.03f); Tx(l, 13, C.mut) }

@Composable
fun CoverToday(f: Feeds, nav: Nav) {
    val n = f.next
    val white = Color.White
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
        item {
            Box(Modifier.fillMaxWidth().height(500.dp).background(Color(0xFF111113)).clickable(enabled = n != null) { nav.reel(n!!.item) }) {
                if (n != null) PostPic(n, Modifier.fillMaxSize())
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color(0xC0000000), .24f to Color.Transparent, .45f to Color.Transparent, .78f to Color(0xD9000000), 1f to Color.Black)))
                Row(Modifier.statusBarsPadding().padding(start = 18.dp, end = 10.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    MenuButton(white); Tx("git.mate", 18, white, S, Modifier.weight(1f)); Bell(f, white) { nav.tab(Tab.Research) }
                }
                Column(Modifier.align(Alignment.BottomStart).padding(horizontal = 18.dp, vertical = 14.dp)) {
                    if (n != null) {
                        Tx(if (f.paused) "Auto-posting is paused" else "Next post in ${left(n.at)}", 15, Color(0xFFD6D6D8))
                        Tx((if (n.day == dayOf(Clock.now)) "" else dayName(n.day, false) + " ") + n.time, if (n.day == dayOf(Clock.now)) 64 else 44, white, B, big = true, tight = -.05f, lines = 1)
                        Tx(n.title, 17, white, lines = 2, m = Modifier.padding(top = 3.dp))
                    } else { Tx("No time set yet", 36, white, B, big = true, tight = -.03f); Tx("${f.waiting.size} reels are waiting. The next time is picked after midnight in New York.", 15, Color(0xFFD6D6D8), m = Modifier.padding(top = 4.dp)) }
                }
            }
        }
        val t = f.today
        if (t.isNotEmpty()) item {
            LazyRow(Modifier.padding(top = 14.dp), contentPadding = PaddingValues(horizontal = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(t, key = { it.key }) { p ->
                    val cur = p.key == n?.key
                    Column(Modifier.width(84.dp).clickable { nav.reel(p.item) }) {
                        PostPic(p, Modifier.fillMaxWidth().height(108.dp).then(if (cur) Modifier.border(2.dp, C.text, RoundedCornerShape(14.dp)).padding(4.dp) else Modifier).clip(RoundedCornerShape(if (cur) 10.dp else 14.dp)).alpha(if (p.done) .65f else 1f))
                        Tx(p.time, 14, w = S, m = Modifier.padding(top = 6.dp), lines = 1)
                        Tx(if (p.yt) "YouTube" else p.note, 13, C.mut, lines = 1)
                    }
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 18.dp)) {
                HorizontalDivider(Modifier.padding(top = 16.dp, bottom = 13.dp), color = C.line)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Num(fmtNum(f.views24), "views in 24h") { nav.tab(Tab.Stats) }
                    Num(fmtNum(f.n("sent_today")), "messages today") { nav.tab(Tab.Messages) }
                    Num("${f.studies.count { it.open }}", "open questions") { nav.tab(Tab.Research) }
                }
            }
        }
    }
}

/** Bell with a dot when Claude waits for an answer. */
@Composable
fun Bell(f: Feeds, tint: Color = C.text, onClick: () -> Unit) = Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
    Icon(Icons.Filled.Notifications, "Research", tint = tint, modifier = Modifier.size(24.dp))
    if (f.question != null) Box(Modifier.align(Alignment.TopEnd).padding(9.dp).size(9.dp).clip(CircleShape).background(Color(0xFFE0301E)))
}

@Composable
private fun Wall(ps: List<Post>, next: Post?, nav: Nav) = Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
    ps.chunked(3).forEach { three ->
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            three.forEach { p ->
                val cur = p.key == next?.key
                Box(Modifier.weight(1f).height(178.dp).then(if (cur) Modifier.border(2.dp, C.text, RoundedCornerShape(17.dp)).padding(4.dp) else Modifier).clip(RoundedCornerShape(if (cur) 13.dp else 15.dp)).clickable { nav.reel(p.item) }) {
                    PostPic(p, Modifier.fillMaxSize().alpha(if (p.done) .75f else 1f))
                    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.38f to Color.Transparent, .82f to Color(0xE6000000))))
                    Column(Modifier.align(Alignment.BottomStart).padding(9.dp)) {
                        Tx(p.time, 16, Color.White, B, lines = 1)
                        Tx(if (p.yt) (p.views?.let { "YT, ${fmtNum(it)}" } ?: "YouTube") else p.note, 12, Color(0xFFD6D6D8), lines = 1)
                    }
                }
            }
            repeat(3 - three.size) { Spacer(Modifier.weight(1f)) }
        }
    }
}

@Composable
fun CoverSchedule(f: Feeds, nav: Nav) {
    val today = dayOf(Clock.now)
    val days = f.posts.groupBy { it.day }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp)) {
        item { CTitle("Schedule") { AddBtn(nav) } }
        val order = listOf(today) + days.keys.filter { it > today }.sorted() + days.keys.filter { it < today }.sortedDescending()
        order.forEach { d -> item(key = d) {
            Lab(dayName(d), fmtDay("d MMMM", dayMs(d)))
            val ps = days[d].orEmpty()
            if (ps.isEmpty()) Tx("Nothing planned yet.", 14, C.mut) else Wall(ps, f.next, nav)
        }
            if (d == (days.keys.filter { it > today }.maxOrNull() ?: today)) item { Lab("Waiting for a time", "${f.waiting.size} reels, see all") { nav.page("queue") } }
        }
    }
}

@Composable
fun AddBtn(nav: Nav) = Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = nav.addReel), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Add, "New reel", tint = C.text, modifier = Modifier.size(27.dp)) }

@Composable
fun CoverResearch(f: Feeds, nav: Nav) {
    LazyColumn(Modifier.fillMaxSize().imePadding(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp)) {
        item { CTitle("Research") }
        if (f.studies.isEmpty()) item { NoResearch() }
        items(f.studies, key = { it.id }) { s ->
            if (s.note) { NoteRow(s); return@items }
            val pics = s.numbers.mapNotNull { it.str("thumb") }.take(2)
            Column(Modifier.padding(bottom = 26.dp)) {
                Box(Modifier.fillMaxWidth().heightIn(min = if (pics.isEmpty()) 0.dp else 200.dp).clip(RoundedCornerShape(22.dp)).background(C.card)) {
                    if (pics.isNotEmpty()) Box(Modifier.matchParentSize()) {
                        pics.forEachIndexed { i, u -> NetImage(u, Modifier.align(Alignment.TopEnd).offset(x = if (i == 0) (-92).dp else (-14).dp, y = if (i == 0) 16.dp else 26.dp).rotate(if (i == 0) -7f else 5f).size(122.dp, 217.dp).clip(RoundedCornerShape(14.dp))) }
                        Box(Modifier.fillMaxSize().background(Brush.horizontalGradient(.32f to C.card, 1f to C.card.copy(alpha = 0f))))
                    }
                    Column(Modifier.align(Alignment.BottomStart).padding(18.dp).fillMaxWidth(if (pics.isEmpty()) 1f else .62f)) {
                        Tx("${s.source}, ${fmtDay("d MMMM", s.at)}", 13, C.mut)
                        Tx(s.title, 25, w = B, big = true, tight = -.03f, m = Modifier.padding(top = 5.dp))
                    }
                }
                if (s.learned.isNotEmpty()) Lab("What I learned")
                s.learned.forEach { Row(Modifier.padding(bottom = 9.dp)) { Tx("•", 15, C.mut, m = Modifier.width(18.dp)); Tx(it, 15) } }
                if (s.question != null) Column(Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.fg).padding(16.dp)) {
                    Tx("Question from Claude", 13, C.onFg.copy(alpha = .65f))
                    Tx(s.question, 19, C.onFg, S, m = Modifier.padding(top = 4.dp, bottom = 13.dp))
                    if (s.open) {
                        if (s.options.isNotEmpty()) Row(Modifier.padding(bottom = 9.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            s.options.take(3).forEachIndexed { i, o -> Choice(o, if (i == 0) C.onFg else C.onFg.copy(alpha = .1f), if (i == 0) C.fg else C.onFg, Modifier.weight(1f)) { f.answer(s.id, o) } }
                        }
                        Composer("Write your answer", bg = C.onFg.copy(alpha = .08f), fg = C.onFg, hintColor = C.onFg.copy(alpha = .6f), btn = C.onFg, onBtn = C.fg, enabled = !f.sending) { f.answer(s.id, it) }
                    } else Answered(s, C.onFg)
                }
            }
        }
        item { NoteBox(f) }
    }
}

@Composable
fun Answered(s: Study, c: Color) = Column {
    Tx("You: ${s.reply}", 15, c, S)
    Tx(s.ack?.let { "Claude: $it" } ?: "Claude reads this before its next plan.", 14, c.copy(alpha = .75f), m = Modifier.padding(top = 3.dp))
}
@Composable
fun NoResearch() = Tx("No research yet. After each study you see here what Claude learned, and you get a notification.", 15, C.mut, m = Modifier.padding(vertical = 14.dp))
@Composable
fun NoteRow(s: Study) = Column(Modifier.fillMaxWidth().padding(bottom = 18.dp).clip(rr(18)).background(C.card).padding(15.dp)) { Tx("Your note, ${fmtDay("d MMM", s.at)}", 13, C.mut, m = Modifier.padding(bottom = 3.dp)); Answered(s, C.text) }
@Composable
fun NoteBox(f: Feeds) = Column(Modifier.padding(top = 6.dp)) { Tx("Tell Claude something", 17, w = S, m = Modifier.padding(bottom = 9.dp)); Composer("Write to Claude", enabled = !f.sending) { f.note(it) } }

@Composable
fun CoverMessages(f: Feeds, nav: Nav) {
    var who by remember { mutableStateOf(Who.Needs) }
    val sent = f.n("sent_today") ?: 0; val lim = (f.n("limit") ?: 1).coerceAtLeast(1)
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 120.dp)) {
        item {
            CTitle("Messages")
            Row(verticalAlignment = Alignment.Bottom) {
                Tx("$sent", 104, w = B, big = true, tight = -.06f, lines = 1)
                Column(Modifier.padding(start = 14.dp, bottom = 16.dp)) { Tx("messages sent today", 17, w = S); Tx("The limit is $lim", 15, C.mut) }
            }
            Box(Modifier.padding(top = 4.dp).fillMaxWidth().height(8.dp).clip(CircleShape).background(C.card2)) { Box(Modifier.fillMaxHeight().fillMaxWidth((sent.toFloat() / lim).coerceIn(0f, 1f)).clip(CircleShape).background(C.fg)) }
            Row(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 18.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Num(fmtNum(f.n("active")), "active chats", 34) { who = Who.Active }
                Num(fmtNum(f.interested), "interested", 34) { who = Who.Interested }
                Num(fmtNum(f.n("paid")), "paid", 34) { nav.page("orders") }
            }
            WhoRow(f, who) { who = it }
        }
        val l = people(f, who)
        if (l.isEmpty()) item { Empty("Nobody here right now.") }
        items(l) { p -> PersonRow(p) { nav.person(p.j) } }
    }
}

@Composable
fun WhoRow(f: Feeds, sel: Who, pick: (Who) -> Unit) = Row(Modifier.horizontalScroll(rememberScrollState()).padding(bottom = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Who.entries.forEach { w -> FilterChip(w.label, count(f, w)?.toInt(), w == sel) { pick(w) } }
}

@Composable
fun PersonRow(p: Person, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
    Box(Modifier.size(44.dp).clip(CircleShape).background(C.card2), contentAlignment = Alignment.Center) { Tx(p.name.take(1).uppercase(), 17, w = B) }
    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { Tx(p.name, 16, w = S, lines = 1); if (p.line.isNotEmpty()) Tx(p.line, 14, C.mut, lines = 1) }
    Tx(p.ago, 13, C.mut)
}
