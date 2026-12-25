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

// Design 3, Chat: posts, research and questions arrive as messages; what you write goes to Claude.

private val B = FontWeight.Bold
private val S = FontWeight.SemiBold

@Composable
private fun Bar(title: String, sub: String, icon: ImageVector?, trailing: @Composable (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().background(C.soft).padding(start = 16.dp, end = 10.dp, top = 6.dp, bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
    MenuButton()
    Box(Modifier.size(42.dp).clip(CircleShape).background(C.fg), contentAlignment = Alignment.Center) { if (icon != null) Icon(icon, null, tint = C.onFg, modifier = Modifier.size(21.dp)) else Text(">_", color = C.onFg, fontSize = 16.sp, fontWeight = B, fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace) }
    Column(Modifier.weight(1f).padding(start = 11.dp)) { Tx(title, 19, w = B, lines = 1); Tx(sub, 14, C.mut, lines = 1) }
    trailing?.invoke()
}

@Composable
private fun Msg(me: Boolean, at: Long, onClick: (() -> Unit)? = null, body: @Composable ColumnScope.() -> Unit) = Box(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
    val dark = ThemeState.isDark
    Column(Modifier.align(if (me) Alignment.CenterEnd else Alignment.CenterStart).widthIn(max = 312.dp).clip(RoundedCornerShape(if (me) 20.dp else 6.dp, if (me) 6.dp else 20.dp, 20.dp, 20.dp))
        .background(if (me) C.acc else if (dark) C.card else Color.White).then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier).padding(start = 14.dp, end = 14.dp, top = 11.dp, bottom = 7.dp)) {
        body(); Tx(clock(at), 12, C.mut, m = Modifier.align(Alignment.End).padding(top = 3.dp))
    }
}

@Composable
private fun Day(t: String) = Box(Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) { Tx(t, 14, C.mut, S) }

private class Ev(val at: Long, val key: String, val draw: @Composable () -> Unit)

private fun studyEvents(s: Study, f: Feeds): List<Ev> = buildList {
    if (!s.note) {
        add(Ev(s.at, s.id) {
            Msg(false, s.at) {
                Tx(s.title, 16, w = B)
                val pics = s.numbers.filter { it.str("thumb") != null }.take(2)
                if (pics.isNotEmpty()) Row(Modifier.padding(top = 9.dp), horizontalArrangement = Arrangement.spacedBy(9.dp)) { pics.forEach { n -> Column(Modifier.width(132.dp)) { NetImage(n.str("thumb"), Modifier.fillMaxWidth().height(116.dp).clip(RoundedCornerShape(12.dp))); Tx(n.optString("value"), 18, w = B, m = Modifier.padding(top = 5.dp)); Tx(n.optString("label"), 14, C.mut, lines = 1) } } }
                else s.numbers.forEach { n -> Row(Modifier.padding(top = 4.dp)) { Tx(n.optString("label"), 15, m = Modifier.weight(1f, false)); Tx("  ${n.optString("value")}", 15, w = B) } }
                s.learned.forEach { Tx("• $it", 15, m = Modifier.padding(top = 6.dp)) }
            }
        })
        if (s.question != null) add(Ev(s.at + 1, s.id + "q") {
            Msg(false, s.at) {
                Tx(s.question, 16, w = B)
                if (s.open) Row(Modifier.padding(top = 10.dp, bottom = 3.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { s.options.take(3).forEachIndexed { i, o -> Choice(o, if (i == 0) C.fg else C.card2, if (i == 0) C.onFg else C.text) { f.answer(s.id, o) } } }
            }
        })
    }
    if (s.reply != null) {
        add(Ev(s.replyAt, s.id + "r") { Msg(true, s.replyAt) { Tx(s.reply, 16, C.onAcc) } })
        add(Ev(s.replyAt + 1, s.id + "a") { Msg(false, s.replyAt) { Tx(s.ack ?: "Sent to Claude. It reads this before its next plan.", 15, if (s.ack == null) C.mut else C.text) } })
    }
}

@Composable
private fun Feed(evs: List<Ev>, modifier: Modifier) {
    val list = rememberLazyListState()
    val rows = evs.sortedByDescending { it.at }
    LaunchedEffect(rows.firstOrNull()?.key) { list.scrollToItem(0) }
    LazyColumn(modifier.fillMaxWidth(), state = list, reverseLayout = true, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp)) {
        rows.forEachIndexed { i, e ->
            item(key = e.key) { e.draw() }
            val d = dayOf(e.at)
            if (i == rows.lastIndex || dayOf(rows[i + 1].at) != d) item(key = "d$d") { Day(dayName(d).let { if (it == "Today" || it == "Yesterday") it else fmtDay("EEEE, d MMMM", e.at) }) }
        }
    }
}

@Composable
private fun WriteBar(f: Feeds, hint: String, send: (String) -> Unit) = Box(Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, top = 6.dp, bottom = 10.dp)) { Composer(hint, bg = if (ThemeState.isDark) C.card else Color.White, enabled = !f.sending, onSend = send) }

/** room for the tab bar; none of it while the keyboard is open */
@Composable
private fun TabSpace() = Spacer(Modifier.navigationBarsPadding().height(if (WindowInsets.ime.getBottom(androidx.compose.ui.platform.LocalDensity.current) > 0) 0.dp else 66.dp))

@Composable
fun ChatToday(f: Feeds, nav: Nav) {
    val from = dayOf(Clock.now - 864e5.toLong()); val n = f.next
    val evs = buildList {
        f.posts.filter { it.done && it.day >= from }.forEach { p -> add(Ev(p.at, p.key) { Msg(false, p.at, { nav.reel(p.item) }) {
            Row(verticalAlignment = Alignment.CenterVertically) { PostPic(p, Modifier.size(60.dp, 82.dp).clip(RoundedCornerShape(11.dp))); Column(Modifier.padding(start = 12.dp).widthIn(max = 200.dp)) { Tx("${p.short} is out", 16, w = B, lines = 2); Tx("${p.kind}, ${p.note.lowercase()}", 14, C.mut) } } } }) }
        f.studies.filter { dayOf(maxOf(it.at, it.replyAt)) >= from || it.open }.forEach { addAll(studyEvents(it, f)) }
        if (f.messages.data != null) add(Ev(Clock.now, "stats") { Msg(false, Clock.now, { nav.tab(Tab.Messages) }) {
            Tx("Messages today", 16, w = B)
            Tx("${fmtNum(f.n("sent_today"))} sent, ${fmtNum(f.n("active"))} active chats, ${fmtNum(f.n("paid"))} paid. ${f.needs.size} people wait for your answer.", 15, m = Modifier.padding(top = 2.dp))
        } })
    }
    Column(Modifier.fillMaxSize().background(C.soft).imePadding()) {
        Bar("git.mate", "Everything in one chat", null) { Bell(f) { nav.tab(Tab.Research) } }
        Row(Modifier.fillMaxWidth().background(C.fg).clickable { if (n != null) nav.reel(n.item) else nav.tab(Tab.Schedule) }.padding(horizontal = 18.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            if (n != null) PostPic(n, Modifier.size(40.dp, 54.dp).clip(RoundedCornerShape(8.dp)))
            Column(Modifier.padding(start = if (n != null) 12.dp else 0.dp)) {
                Tx(if (n == null) "No time set yet" else if (f.paused) "Auto-posting is paused" else "Next post in ${left(n.at)}", 14, C.onFg.copy(alpha = .85f))
                Tx(if (n == null) "${f.waiting.size} reels are waiting" else (if (n.day == dayOf(Clock.now)) "" else dayName(n.day, false) + " ") + "${n.time}, ${n.short}", 18, C.onFg, B, lines = 1)
            }
        }
        Feed(evs, Modifier.weight(1f))
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("What goes out today" to { nav.tab(Tab.Schedule) }, "${f.needs.size} need you" to { nav.tab(Tab.Messages) }).forEach { (t, go) -> Box(Modifier.clip(CircleShape).background(if (ThemeState.isDark) C.card else Color.White).border(1.5.dp, C.fg, CircleShape).clickable(onClick = go).padding(horizontal = 14.dp, vertical = 9.dp)) { Tx(t, 14, C.fg, S) } }
        }
        WriteBar(f, "Write to Claude") { f.note(it) }
        TabSpace()
    }
}

@Composable
fun ChatResearch(f: Feeds, nav: Nav) {
    val q = f.question
    Column(Modifier.fillMaxSize().background(C.soft).imePadding()) {
        Bar("Research", if (q != null) "Claude waits for your answer" else "What Claude learned", Icons.Filled.Lightbulb)
        if (f.studies.isEmpty()) Box(Modifier.weight(1f).padding(horizontal = 18.dp)) { NoResearch() } else Feed(f.studies.flatMap { studyEvents(it, f) }, Modifier.weight(1f))
        WriteBar(f, if (q != null) "Answer the question" else "Write to Claude") { if (q != null) f.answer(q.id, it) else f.note(it) }
        TabSpace()
    }
}

@Composable
private fun CHead(t: String, trailing: @Composable (() -> Unit)? = null) = Row(Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) { MenuButton(); Tx(t, 30, w = B, m = Modifier.weight(1f), tight = -.02f); trailing?.invoke() }

@Composable
fun ChatSchedule(f: Feeds, nav: Nav) {
    val today = dayOf(Clock.now); var sel by remember { mutableStateOf(today) }
    val days = f.posts.groupBy { it.day }; val n = f.next
    val week = (-4..5).map { dayOf(Clock.now + it * 864e5.toLong()) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 110.dp)) {
        item {
            CHead("Schedule") { AddBtn(nav) }
            val st = rememberLazyListState(2)
            LazyRow(Modifier.fillMaxWidth().padding(bottom = 8.dp), state = st) { items(week) { d ->
                val on = d == sel
                Column(Modifier.width(52.dp).clip(RoundedCornerShape(18.dp)).background(if (on) C.fg else Color.Transparent).clickable { sel = d }.padding(vertical = 9.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Tx(fmtDay("EEE", dayMs(d)), 13, if (on) C.onFg.copy(alpha = .85f) else C.mut); Tx(fmtDay("d", dayMs(d)), 19, if (on) C.onFg else C.text, B)
                    Row(Modifier.height(9.dp).padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) { repeat((days[d]?.size ?: 0).coerceAtMost(5)) { Box(Modifier.size(5.dp).clip(CircleShape).background(if (on) C.onFg else C.fg)) } }
                }
            } }
        }
        val show = listOf(sel) + if (sel == today) days.keys.filter { it > today }.sorted() else emptyList()
        show.forEach { d ->
            if (d != today) item(key = "h$d") { Tx("${dayName(d)}, ${fmtDay("d MMMM", dayMs(d))}", 17, w = S, m = Modifier.padding(top = 18.dp, bottom = 2.dp)) }
            if (days[d].isNullOrEmpty()) item(key = "e$d") { Tx("Nothing planned.", 15, C.mut, m = Modifier.padding(vertical = 14.dp)) }
            items(days[d].orEmpty(), key = { it.key }) { p ->
                val cur = p.key == n?.key
                Row(Modifier.padding(top = 9.dp)) {
                    Tx(p.time, 15, w = B, m = Modifier.width(76.dp).padding(top = 14.dp), lines = 1)
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).then(if (p.done) Modifier.border(1.5.dp, C.line, RoundedCornerShape(18.dp)) else Modifier.background(if (cur) C.acc else C.card)).clickable { nav.reel(p.item) }.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        PostPic(p, Modifier.size(56.dp, 76.dp).clip(RoundedCornerShape(11.dp)))
                        Column(Modifier.padding(start = 12.dp)) { Tx(if (cur) p.title else p.short, 16, w = B, lines = 2); Tx(if (cur) "${p.kind}, in ${left(p.at)}" else if (p.done && !p.yt) "Posted, ${p.note}" else if (p.done) "YouTube, ${p.note}" else p.kind, 14, if (cur) C.onAcc.copy(alpha = .75f) else C.mut) }
                    }
                }
            }
        }
        item { Row(Modifier.padding(top = 18.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.card).clickable { nav.page("queue") }.padding(16.dp)) { Tx("${f.waiting.size} more reels wait for a time", 16, w = S, m = Modifier.weight(1f)); Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = C.mut) } }
    }
}

@Composable
fun ChatMessages(f: Feeds, nav: Nav) {
    var who by remember { mutableStateOf(Who.Needs) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 110.dp)) {
        item {
            CHead("Messages")
            Row(Modifier.padding(top = 6.dp, bottom = 14.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.fg).padding(horizontal = 18.dp, vertical = 15.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                listOf(Triple(f.n("sent_today"), "sent today") { who = Who.Active }, Triple(f.n("active"), "active") { who = Who.Active }, Triple(f.interested, "interested") { who = Who.Interested }, Triple(f.n("paid"), "paid") { nav.page("orders") })
                    .forEach { (v, l, go) -> Column(Modifier.clickable(onClick = go)) { Tx(fmtNum(v), 31, C.onFg, B, big = true, lines = 1); Tx(l, 14, C.onFg.copy(alpha = .85f)) } }
            }
            WhoRow(f, who) { who = it }
        }
        val l = people(f, who)
        if (l.isEmpty()) item { Empty("Nobody here right now.") }
        items(l) { p ->
            Row(Modifier.fillMaxWidth().clickable { nav.person(p.j) }.padding(vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(48.dp).clip(CircleShape).background(C.card2), contentAlignment = Alignment.Center) { Tx(p.name.take(1).uppercase(), 18, C.fg, B) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) { Tx(p.name, 17, w = B, lines = 1); if (p.line.isNotEmpty()) Tx(p.line, 15, C.mut, lines = 1) }
                Column(horizontalAlignment = Alignment.End) { Tx(p.ago, 13, C.mut); if (p.interest.isNotEmpty()) Box(Modifier.padding(top = 4.dp).clip(RoundedCornerShape(10.dp)).background(if (p.interest == "Yes") C.acc else C.card2).padding(horizontal = 9.dp, vertical = 2.dp)) { Tx(p.interest, 13, if (p.interest == "Yes") C.onAcc else C.text, S) } }
            }
        }
    }
}
