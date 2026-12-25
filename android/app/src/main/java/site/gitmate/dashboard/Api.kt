package site.gitmate.dashboard

import android.content.Context
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

class ApiError(val code: Int, msg: String) : IOException(msg)

/**
 * Talks to the git.mate dashboard (same API the web dashboard uses).
 * Login = POST /api/login, the gm_session cookie is kept in SharedPreferences.
 */
object Api {
    private lateinit var prefs: android.content.SharedPreferences
    val base: String get() = prefs.getString("base", BuildConfig.BASE_URL)!!.trimEnd('/')
    val loggedIn: Boolean get() = !prefs.getString("cookie", null).isNullOrEmpty()

    fun init(ctx: Context) {
        prefs = ctx.getSharedPreferences("gitmate", Context.MODE_PRIVATE)
    }

    val themeMode: String get() = prefs.getString("mode", "own")!!
    fun saveTheme(m: String) = prefs.edit().putString("mode", m).apply()

    val uiName: String get() = prefs.getString("ui", "Cover")!!
    fun saveUi(n: String) = prefs.edit().putString("ui", n).apply()
    /** small values for the background check (last research seen...) */
    fun pref(k: String): String = prefs.getString(k, "") ?: ""
    fun setPref(k: String, v: String) = prefs.edit().putString(k, v).apply()

    fun logout() = prefs.edit().remove("cookie").apply()

    fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")

    private fun open(path: String, method: String): HttpURLConnection {
        val c = URL(if (path.startsWith("http")) path else base + path).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 15000
        c.readTimeout = 65000
        c.setRequestProperty("accept", "application/json")
        c.setRequestProperty("user-agent", "gitmate-android/${BuildConfig.VERSION_NAME}")
        prefs.getString("cookie", null)?.let { c.setRequestProperty("cookie", it) }
        return c
    }

    private fun read(c: HttpURLConnection): JSONObject {
        val code = c.responseCode
        val text = (if (code >= 400) c.errorStream else c.inputStream)?.bufferedReader()?.use { it.readText() } ?: ""
        val j = try { JSONObject(text) } catch (_: Exception) { JSONObject().put("raw", text.take(300)) }
        if (code == 401) { if (!c.url.path.endsWith("/api/login")) logout(); throw ApiError(401, j.optString("error", "Login again")) }
        if (code >= 400) throw ApiError(code, j.optString("error", "HTTP $code"))
        return j
    }

    suspend fun get(path: String): JSONObject = withContext(Dispatchers.IO) {
        val c = open(path, "GET")
        try { read(c) } finally { c.disconnect() }
    }

    suspend fun send(method: String, path: String, body: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        val c = open(path, method)
        c.doOutput = true
        c.setRequestProperty("content-type", "application/json")
        c.outputStream.use { it.write(body.toString().toByteArray()) }
        try { read(c) } finally { c.disconnect() }
    }

    suspend fun post(path: String, body: JSONObject) = send("POST", path, body)
    suspend fun patch(path: String, body: JSONObject) = send("PATCH", path, body)
    suspend fun put(path: String, body: JSONObject) = send("PUT", path, body)

    suspend fun login(password: String, baseUrl: String): Unit = withContext(Dispatchers.IO) {
        prefs.edit().putString("base", baseUrl.trim().trimEnd('/').ifEmpty { BuildConfig.BASE_URL }).remove("cookie").apply()
        val c = open("/api/login", "POST")
        c.doOutput = true
        c.instanceFollowRedirects = false
        c.setRequestProperty("content-type", "application/json")
        c.outputStream.use { it.write(JSONObject().put("password", password).toString().toByteArray()) }
        try {
            read(c)
            val cookie = c.headerFields.entries.filter { it.key.equals("set-cookie", true) }
                .flatMap { it.value }.map { it.substringBefore(';') }.firstOrNull { it.startsWith("gm_session=") }
                ?: throw IOException("No session cookie from server")
            prefs.edit().putString("cookie", cookie).apply()
        } finally { c.disconnect() }
    }

    /**
     * New reel from the phone: video goes straight to Vercel Blob (client upload, same as the web
     * dashboard), then it's added to the queue. onProgress gets 0..1.
     */
    suspend fun uploadVideo(ctx: Context, uri: Uri, onProgress: (Float) -> Unit): String = withContext(Dispatchers.IO) {
        val cr = ctx.contentResolver
        val type = cr.getType(uri) ?: "video/mp4"
        val size = cr.openAssetFileDescriptor(uri, "r")?.use { it.length } ?: -1L
        if (size <= 0) throw IOException("Can't read the video size")
        val name = "reels/app-${System.currentTimeMillis()}.mp4"
        val tok = post("/api/blob-upload", JSONObject()
            .put("type", "blob.generate-client-token")
            .put("payload", JSONObject().put("pathname", name).put("clientPayload", JSONObject.NULL).put("multipart", false)))
        val clientToken = tok.optString("clientToken").ifEmpty { throw IOException(tok.optString("error", "No upload token")) }
        val c = URL("https://vercel.com/api/blob/?pathname=" + enc(name)).openConnection() as HttpURLConnection
        c.requestMethod = "PUT"
        c.doOutput = true
        c.connectTimeout = 20000
        c.readTimeout = 120000
        c.setFixedLengthStreamingMode(size)
        c.setRequestProperty("authorization", "Bearer $clientToken")
        c.setRequestProperty("x-api-version", "11")
        c.setRequestProperty("x-content-type", type)
        c.setRequestProperty("x-content-length", size.toString())
        try {
            cr.openInputStream(uri)!!.use { input ->
                c.outputStream.use { out ->
                    val buf = ByteArray(256 * 1024)
                    var sent = 0L
                    while (true) {
                        val n = input.read(buf); if (n < 0) break
                        out.write(buf, 0, n); sent += n
                        onProgress(sent.toFloat() / size)
                    }
                }
            }
            val code = c.responseCode
            val text = (if (code >= 400) c.errorStream else c.inputStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code >= 400) throw IOException("Upload failed ($code): ${text.take(200)}")
            JSONObject(text).getString("url")
        } finally { c.disconnect() }
    }
}

// ---- small JSON helpers ----
fun JSONArray?.objs(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
fun JSONObject.str(k: String): String? = if (isNull(k) || !has(k)) null else optString(k)
fun JSONObject.num(k: String): Long? = if (isNull(k) || !has(k)) null else optLong(k)
fun jo(vararg pairs: Pair<String, Any?>) = JSONObject().apply { pairs.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) } }
