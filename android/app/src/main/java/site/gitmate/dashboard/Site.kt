package site.gitmate.dashboard

import android.content.Context
import android.webkit.CookieManager
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Talks to the admin of the public website (gitmate.site). It is a separate login from the dashboard:
 * the owner types the site admin password once, only the session cookie is kept.
 * A 401 here logs out of the site only, never out of the dashboard.
 */
object Site {
    private lateinit var prefs: android.content.SharedPreferences
    var base: String = BuildConfig.SITE_URL
        internal set // only tests change it
    var loggedIn by mutableStateOf(false)
        private set
    /** Last answer of /api/admin/data, shared by all site screens. */
    var data by mutableStateOf<JSONObject?>(null)

    // kept here so the list looks the same after coming back from a listing
    var filter by mutableStateOf("all")
    var search by mutableStateOf("")
    var orderFilter by mutableStateOf("open")

    fun init(ctx: Context) {
        prefs = ctx.getSharedPreferences("gitmate_site", Context.MODE_PRIVATE)
        loggedIn = !prefs.getString("cookie", null).isNullOrEmpty()
    }

    fun logout() {
        prefs.edit().remove("cookie").apply()
        CookieManager.getInstance().removeAllCookies(null)
        data = null; loggedIn = false
    }

    private suspend fun call(path: String, body: JSONObject?, onHeaders: (HttpURLConnection) -> Unit = {}): JSONObject {
        val (code, j) = withContext(Dispatchers.IO) {
            val c = URL(base + path).openConnection() as HttpURLConnection
            try {
                c.requestMethod = if (body == null) "GET" else "POST"
                c.connectTimeout = 15000
                c.readTimeout = 65000
                c.instanceFollowRedirects = false
                c.setRequestProperty("accept", "application/json")
                c.setRequestProperty("user-agent", "gitmate-android/${BuildConfig.VERSION_NAME}")
                prefs.getString("cookie", null)?.let { c.setRequestProperty("cookie", it) }
                if (body != null) {
                    c.doOutput = true
                    c.setRequestProperty("content-type", "application/json")
                    c.outputStream.use { it.write(body.toString().toByteArray()) }
                }
                val code = c.responseCode
                val text = (if (code >= 400) c.errorStream else c.inputStream)?.bufferedReader()?.use { it.readText() } ?: ""
                if (code in 200..299) onHeaders(c)
                code to (try { JSONObject(text) } catch (_: Exception) { JSONObject() })
            } finally { c.disconnect() }
        }
        if (code == 401 && path != "/api/login") { logout(); throw ApiError(401, "Log in to the website again") }
        if (code !in 200..299) throw ApiError(code, j.optString("error").ifEmpty { "Website answered $code" })
        return j
    }

    suspend fun login(password: String) {
        var cookie: String? = null
        call("/api/login", jo("password" to password)) { c ->
            cookie = c.headerFields.entries.filter { it.key.equals("set-cookie", true) }.flatMap { it.value }
                .map { it.substringBefore(';') }.firstOrNull { it.startsWith("gms_admin=") }
        }
        prefs.edit().putString("cookie", cookie ?: throw IOException("The website sent no login")).apply()
        loggedIn = true
    }

    suspend fun load(): JSONObject = call("/api/admin/data", null).also { data = it }
    /** Website visits: today, 7d, 30d or 90d. */
    suspend fun stats(range: String): JSONObject = call("/api/admin/stats?range=$range", null)
    suspend fun post(path: String, body: JSONObject): JSONObject = call("/api/admin/$path", body)

    /** Gives the in-app web page (design builder) the same login. */
    fun shareLoginWithWebView() {
        val c = prefs.getString("cookie", null) ?: return
        CookieManager.getInstance().apply { setAcceptCookie(true); setCookie(base, "$c; Path=/; Secure; HttpOnly"); flush() }
    }

    fun abs(u: String?): String? = when { u.isNullOrEmpty() -> null; u.startsWith("/") -> base + u; else -> u }
    /** Small picture of a listing: our own light copy when there is one. */
    fun thumb(r: JSONObject): String? {
        val cover = r.str("cover")?.ifEmpty { null }
        val art = r.optJSONObject("art")?.str("cover")
        val pick = cover?.let { r.optJSONObject("thumbs")?.str(it) } ?: cover?.takeIf { !it.contains(".gif", true) } ?: art ?: r.str("icon")?.ifEmpty { null } ?: r.optJSONObject("gh")?.str("avatar")
        return abs(pick)
    }
}

fun strs(a: org.json.JSONArray?): List<String> = if (a == null) emptyList() else (0 until a.length()).map { a.optString(it) }
fun JSONObject.copy() = JSONObject(toString())
