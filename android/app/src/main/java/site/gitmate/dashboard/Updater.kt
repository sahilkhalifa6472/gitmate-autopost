package site.gitmate.dashboard

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

data class Release(val code: Int, val name: String, val url: String, val notes: String, val force: Boolean, val size: Long, val sha256: String?)

/**
 * Over-the-air updates. The dashboard (GET /api/app) says which version is newest; when it is newer
 * than this build, the app downloads the APK and hands it to Android's installer.
 * Release a new version with: node android/release.mjs (see android/README.md).
 */
object Updater {
    suspend fun check(): Release? {
        val r = Api.get("/api/app").optJSONObject("release") ?: return null
        val code = r.optInt("version_code")
        if (code <= BuildConfig.VERSION_CODE) return null
        return Release(code, r.optString("version_name"), r.getString("apk_url"), r.optString("notes"),
            r.optBoolean("force"), r.optLong("size"), r.str("sha256"))
    }

    suspend fun download(ctx: Context, rel: Release, onProgress: (Float) -> Unit): File = withContext(Dispatchers.IO) {
        val dir = File(ctx.cacheDir, "updates").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
        val f = File(dir, "gitmate-${rel.code}.apk")
        val c = URL(rel.url).openConnection() as HttpURLConnection
        c.connectTimeout = 20000; c.readTimeout = 60000
        try {
            if (c.responseCode != 200) throw IOException("Download failed (${c.responseCode})")
            val total = c.contentLengthLong.takeIf { it > 0 } ?: rel.size
            val md = MessageDigest.getInstance("SHA-256")
            c.inputStream.use { input ->
                f.outputStream().use { out ->
                    val buf = ByteArray(128 * 1024); var got = 0L
                    while (true) {
                        val n = input.read(buf); if (n < 0) break
                        out.write(buf, 0, n); md.update(buf, 0, n); got += n
                        if (total > 0) onProgress(got.toFloat() / total)
                    }
                }
            }
            val sum = md.digest().joinToString("") { "%02x".format(it) }
            if (rel.sha256 != null && rel.sha256 != sum) { f.delete(); throw IOException("Downloaded file is damaged, try again") }
            f
        } finally { c.disconnect() }
    }

    /** True when Android lets this app install APKs (user turns it on once in Settings). */
    fun canInstall(ctx: Context) = Build.VERSION.SDK_INT < 26 || ctx.packageManager.canRequestPackageInstalls()

    fun openInstallPermission(ctx: Context) {
        ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun install(ctx: Context, apk: File) {
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.files", apk)
        ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
