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

// Design 2, Timetable: like a train timetable. Time is the biggest thing, thin lines, no cards, one yellow.

private val B = FontWeight.Bold
private val S = FontWeight.SemiBold
private val RED = Color(0xFFE0301E)

@Composable
private fun THead(t: String, trailing: @Composable (() -> Unit)? = null) = Column(Modifier.padding(horizontal = 18.dp)) {
    Row(Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 5.dp), verticalAlignment = Alignment.CenterVertically) { MenuButton(); Tx(t, 44, w = B, big = true, m = Modifier.weight(1f), lines = 1); trailing?.invoke() }
    Box(Modifier.fillMaxWidth().height(2.dp).background(C.text))
}

@Composable
private fun Line() = Box(Modifier.fillMaxWidth().height(1.dp).background(C.line))

@Composable
private fun TimeRow(p: Post, next: Boolean, onClick: () -> Unit) {
    val fg = if (next) C.onFg else if (p.done) C.mut else C.text
    val sub = if (next) C.onFg.copy(alpha = .75f) else C.mut
    Column(Modifier.clickable(onClick = onClick).background(if (next) C.fg else C.bg).padding(horizontal = 18.dp)) {
        Row(Modifier.padding(vertical = if (next) 18.dp else 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.width(126.dp), verticalAlignment = Alignment.Bottom) { Tx((if (p.exact) "" else "~") + hm(p.at), 43, fg, S, big = true, lines = 1); Tx(ampm(p.at), 16, sub, S, big = true, m = Modifier.padding(start = 3.dp, bottom = 6.dp)) }
            Column(Modifier.weight(1f).padding(end = 10.dp)) { Tx(if (next) p.title else p.short, 17, fg, S, lines = 2); Tx(if (p.yt) "YouTube Short" else "Instagram ${p.kind.lowercase()}", 14, sub) }
            Tx(if (p.done) fmtNum(p.views) else left(p.at), 21, if (next) C.onFg else C.text, S, big = true)
        }
        if (!next) Line()
    }
}

@Composable
fun TimeToday(f: Feeds, nav: Nav) {
    val now = Clock.now; val ps = f.today; val n = f.next
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
        item { THead(fmtDay("EEEE d", now)) { Bell(f) { nav.tab(Tab.Research) } } }
        items(ps.filter { it.at <= now }, key = { it.key }) { p -> TimeRow(p, p.key == n?.key) { nav.reel(p.item) } }
        item {
            Box(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 3.dp), contentAlignment = Alignment.CenterEnd) {
                Box(Modifier.fillMaxWidth().height(2.dp).background(RED)); Tx(clock(now), 17, Color.White, S, big = true, m = Modifier.background(RED).padding(horizontal = 9.dp, vertical = 3.dp))
            }
        }
        items(ps.filter { it.at > now }, key = { it.key }) { p -> TimeRow(p, p.key == n?.key) { nav.reel(p.item) } }
        if (ps.none { it.at > now }) item {
            Tx(if (n != null) "Next: ${dayName(n.day)} ${n.time}, ${n.short}" else "Nothing more today. ${f.waiting.size} reels are waiting for a time.", 16, C.mut, m = Modifier.padding(horizontal = 18.dp, vertical = 14.dp))
        }
        f.question?.let { q -> item {
            Row(Modifier.padding(start = 18.dp, end = 18.dp, top = 18.dp).fillMaxWidth().background(C.acc).clickable { nav.tab(Tab.Research) }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { Tx("Claude has a question", 14, C.onAcc); Tx(q.question ?: "", 17, C.onAcc, S, lines = 2) }
                Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = C.onAcc)
            }
        } }
        item {
            Column(Modifier.padding(horizontal = 18.dp, vertical = 14.dp)) {
                Led("Views in 24 hours", fmtNum(f.views24)) { nav.tab(Tab.Stats) }
                Led("Messages sent today", fmtNum(f.n("sent_today"))) { nav.tab(Tab.Messages) }
                Led("Active chats", fmtNum(f.n("active"))) { nav.tab(Tab.Messages) }
                Led("Paid", fmtNum(f.n("paid"))) { nav.page("orders") }
            }
        }
    }
}

@Composable
private fun Led(l: String, v: String, onClick: () -> Unit) = Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) { Tx(l, 17, C.mut, m = Modifier.weight(1f)); Tx(v, 28, w = S, big = true) }

@Composable
fun TimeSchedule(f: Feeds, nav: Nav) {
    val today = dayOf(Clock.now); val days = f.posts.groupBy { it.day }; val n = f.next
    var older by remember { mutableStateOf(false) }
    val keys = (days.keys + today).sorted().let { k -> if (older) k else k.filter { it >= dayOf(Clock.now - 2 * 864e5.toLong()) } }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
        item { THead("Schedule") { AddBtn(nav) } }
        if (!older && days.keys.any { it !in keys }) item { Tx("Show earlier days", 15, C.mut, S, m = Modifier.fillMaxWidth().clickable { older = true }.padding(horizontal = 18.dp, vertical = 12.dp)) }
        items(keys, key = { it }) { d ->
            val td = d == today; val past = d < today
            val fg = if (td) C.onFg else if (past) C.mut else C.text; val sub = if (td) C.onFg.copy(alpha = .75f) else C.mut
            Column(Modifier.background(if (td) C.fg else C.bg).padding(horizontal = 18.dp)) {
                Row(Modifier.padding(vertical = 10.dp)) {
                    Column(Modifier.width(66.dp)) { Tx(fmtDay("d", dayMs(d)), 38, fg, B, big = true); Tx(if (td) "Today" else fmtDay("EEE", dayMs(d)), 15, sub, FontWeight.Medium) }
                    Column(Modifier.weight(1f)) {
                        days[d].orEmpty().forEach { p ->
                            Row(Modifier.fillMaxWidth().clickable { nav.reel(p.item) }.padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                                Tx(p.time, 20, fg, S, big = true, m = Modifier.width(80.dp), lines = 1)
                                Tx(p.short, 16, fg, FontWeight.Medium, Modifier.weight(1f).padding(end = 8.dp), lines = 1)
                                Tx(if (p.done) (if (p.yt) "YT " else "") + fmtNum(p.views) else if (p.key == n?.key) "Next" else if (p.yt) "YouTube" else p.kind, 18, if (td) C.onFg else fg, S, big = true)
                            }
                        }
                        if (days[d].isNullOrEmpty()) Tx("Nothing planned yet", 16, sub, m = Modifier.padding(vertical = 6.dp))
                    }
                }
                if (!td) Line()
            }
        }
        item { Row(Modifier.fillMaxWidth().clickable { nav.page("queue") }.padding(18.dp), verticalAlignment = Alignment.CenterVertically) { Tx("${f.waiting.size} more reels wait for a time", 16, w = S, m = Modifier.weight(1f)); Icon(Icons.AutoMirrored.Filled.ArrowForward, null, tint = C.text) } }
    }
}

private fun numOf(s: String): Float { val v = s.filter { it.isDigit() || it == '.' }.toFloatOrNull() ?: 0f; return if (s.contains('k', true)) v * 1000 else if (s.contains('m', true)) v * 1_000_000 else v }

@Composable
fun TimeResearch(f: Feeds, nav: Nav) {
    LazyColumn(Modifier.fillMaxSize().imePadding(), contentPadding = PaddingValues(bottom = 120.dp)) {
        item { THead("Research") }
        if (f.studies.isEmpty()) item { Box(Modifier.padding(horizontal = 18.dp)) { NoResearch() } }
        items(f.studies, key = { it.id }) { s ->
            if (s.note) { Column(Modifier.padding(18.dp)) { Tx("Your note, ${fmtDay("d MMMM", s.at)}", 15, C.mut); Answered(s, C.text) }; Line(); return@items }
            Column(Modifier.padding(top = 14.dp)) {
                Column(Modifier.padding(horizontal = 18.dp)) {
                    Tx("${s.source}, ${fmtDay("d MMMM", s.at)}", 15, C.mut)
                    Tx(s.title, 31, w = B, big = true, m = Modifier.padding(top = 2.dp, bottom = 10.dp))
                    val top = s.numbers.maxOfOrNull { numOf(it.optString("value")) } ?: 0f
                    s.numbers.forEach { n ->
                        Row(Modifier.padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                            Tx(n.optString("label"), 15, w = FontWeight.Medium, m = Modifier.width(92.dp), lines = 1)
                            Box(Modifier.weight(1f).height(18.dp)) { Box(Modifier.fillMaxHeight().fillMaxWidth(if (top > 0) (numOf(n.optString("value")) / top).coerceIn(.012f, 1f) else .012f).background(C.fg)) }
                            Tx(n.optString("value"), 20, w = S, big = true, m = Modifier.padding(start = 9.dp).width(50.dp), lines = 1)
                            Tx(n.str("sub") ?: "", 18, C.mut, S, big = true, m = Modifier.width(44.dp), lines = 1)
                        }
                    }
                    s.learned.forEachIndexed { i, t -> Row(Modifier.padding(top = 9.dp)) { Tx("${i + 1}", 20, w = B, big = true, m = Modifier.width(24.dp)); Tx(t, 16) } }
                }
                if (s.question != null) Column(Modifier.padding(top = 18.dp).fillMaxWidth().background(if (s.open) C.acc else C.card).padding(18.dp)) {
                    val c = if (s.open) C.onAcc else C.text
                    Tx(if (s.open) "Question" else "Answered", 15, c.copy(alpha = .8f), FontWeight.Medium)
                    Tx(s.question, 27, c, B, big = true, m = Modifier.padding(top = 3.dp, bottom = 13.dp))
                    if (s.open) {
                        if (s.options.isNotEmpty()) Row(Modifier.padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { s.options.take(3).forEachIndexed { i, o -> Choice(o, if (i == 0) C.onAcc else Color.Transparent, if (i == 0) C.acc else C.onAcc, line = C.onAcc) { f.answer(s.id, o) } } }
                        Composer("Write your answer", bg = Color.White, fg = C.onAcc, hintColor = Color(0xFF55575A), btn = C.onAcc, onBtn = Color.White, enabled = !f.sending) { f.answer(s.id, it) }
                    } else Answered(s, c)
                } else { Spacer(Modifier.height(16.dp)); Line() }
            }
        }
        item { Box(Modifier.padding(horizontal = 18.dp, vertical = 14.dp)) { NoteBox(f) } }
    }
}

@Composable
fun TimeMessages(f: Feeds, nav: Nav) {
    var who by remember { mutableStateOf(Who.Needs) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
        item {
            THead("Messages")
            val cells = listOf(
                Cell("Sent today", f.n("sent_today"), "of ${fmtNum(f.n("limit"))}") {}, Cell("Active chats", f.n("active"), "wrote in 24 hours") { who = Who.Active },
                Cell("Interested", f.interested, "${fmtNum(f.n("yes"))} yes, ${fmtNum(f.n("maybe"))} maybe") { who = Who.Interested }, Cell("Paid", f.n("paid"), "see orders") { nav.page("orders") })
            Column(Modifier.padding(horizontal = 18.dp)) {
                cells.chunked(2).forEach { two ->
                    Row(Modifier.height(IntrinsicSize.Min)) {
                        two.forEachIndexed { i, c ->
                            if (i == 1) Box(Modifier.width(1.dp).fillMaxHeight().background(C.line))
                            Column(Modifier.weight(1f).clickable(onClick = c.go).padding(start = if (i == 1) 16.dp else 0.dp, top = 12.dp, bottom = 11.dp)) { Tx(c.l, 16, C.mut, FontWeight.Medium); Tx(fmtNum(c.v), 70, w = B, big = true, lines = 1); Tx(c.s, 14, C.mut) }
                        }
                    }
                    Line()
                }
                Row(Modifier.padding(top = 14.dp)) { WhoRow(f, who) { who = it } }
                Box(Modifier.fillMaxWidth().height(2.dp).background(C.text))
            }
        }
        val l = people(f, who)
        if (l.isEmpty()) item { Empty("Nobody here right now.") }
        items(l) { p ->
            Column(Modifier.clickable { nav.person(p.j) }.padding(horizontal = 18.dp)) {
                Row(Modifier.padding(vertical = 10.dp)) { Column(Modifier.weight(1f).padding(end = 10.dp)) { Tx(p.name, 17, w = S, lines = 1); if (p.line.isNotEmpty()) Tx(p.line, 15, C.mut, lines = 1) }; Tx(p.ago, 18, C.mut, S, big = true) }
                Line()
            }
        }
    }
}
private class Cell(val l: String, val v: Long?, val s: String, val go: () -> Unit)
