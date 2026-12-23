package site.gitmate.dashboard

import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * Site admin calls against a LOCAL copy of the website (never the real one):
 *   cd site && SITE_ADMIN_PASSWORD=test npm run dev      then      SITE_TEST_URL=http://localhost:3100 ./gradlew testDebugUnitTest --tests '*SiteApiTest*'
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SiteApiTest {
    @Test fun adminFlow() = runBlocking {
        val url = System.getenv("SITE_TEST_URL") ?: ""
        assumeTrue(url.startsWith("http://localhost"))
        Site.init(RuntimeEnvironment.getApplication()); Site.base = url

        try { Site.login("wrong"); fail("wrong password must not log in") } catch (e: ApiError) { assertEquals("Wrong password", e.message) }
        assertFalse(Site.loggedIn)
        Site.login("test"); assertTrue(Site.loggedIn)

        val st = Site.stats("7d"); assertEquals(7, st.getJSONArray("series").length()); assertTrue(st.getJSONObject("now").has("visitors"))

        val r = Site.load().getJSONArray("repos").getJSONObject(0); val slug = r.getString("slug")
        Site.post("repo", jo("action" to "save", "oldSlug" to slug, "repo" to r.copy().put("hook", "From the app").put("features", JSONArray(listOf("one", "two")))))
        Site.post("settings", jo("inrRate" to 85.5, "indiaPay" to "a.b@okbank"))
        val cols = Site.data!!.getJSONArray("collections").objs()
        Site.post("collections", jo("collections" to JSONArray(cols + jo("id" to "", "title" to "App test", "blurb" to "", "slugs" to JSONArray(listOf(slug))))))
        Site.post("order", jo("id" to "GM-9B1C", "status" to "live"))

        val d = Site.load(); val x = d.getJSONArray("repos").objs().first { it.getString("slug") == slug }
        assertEquals("From the app", x.getString("hook")); assertEquals(listOf("one", "two"), strs(x.getJSONArray("features")))
        assertEquals(r.getJSONObject("gh").toString(), x.getJSONObject("gh").toString())
        assertEquals(85.5, d.getJSONObject("settings").getDouble("inrRate"), 0.0); assertEquals(9, d.getJSONObject("settings").getInt("price"))
        assertEquals(cols.size + 1, d.getJSONArray("collections").length())
        assertEquals("live", d.getJSONArray("orders").objs().first { it.getString("id") == "GM-9B1C" }.getString("status"))
        try { Site.post("settings", jo("indiaPay" to "nonsense")); fail() } catch (e: ApiError) { assertEquals(400, e.code) }

        Site.logout(); assertFalse(Site.loggedIn)
        try { Site.load(); fail() } catch (e: ApiError) { assertEquals(401, e.code) }
    }
}
