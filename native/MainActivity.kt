package vn.tafi.tafi_fit

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.Executors

class MainActivity : FlutterActivity() {
    private val decoder = Executors.newSingleThreadExecutor()
    private var reader: MediaMetadataRetriever? = null
    private var source = ""
    private fun clear() {
        reader?.release()
        reader = null
        source = ""
    }
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger, "tafi/startup").setMethodCallHandler { call, result ->
            when (call.method) {
                "supportDirectory" -> result.success(applicationContext.filesDir.absolutePath)
                "homeReady" -> {
                    android.util.Log.i("TafiFit", "Home ready")
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
        MethodChannel(engine.dartExecutor.binaryMessenger, "tafi/frames").setMethodCallHandler { call, result ->
            decoder.execute {
                try {
                    if (call.method == "close") {
                        clear()
                        runOnUiThread { result.success(null) }
                    } else {
                        val path = call.argument<String>("path")!!
                        if (path != source) {
                            clear()
                            reader = MediaMetadataRetriever()
                            reader!!.setDataSource(path)
                            source = path
                        }
                        val r = reader!!
                        val us = call.argument<Number>("ms")!!.toLong() * 1000L
                        val mode = MediaMetadataRetriever.OPTION_CLOSEST
                        val frame = if (Build.VERSION.SDK_INT >= 27) r.getScaledFrameAtTime(us, mode, 720, 720)
                                    else r.getFrameAtTime(us, mode)
                        val out = File(cacheDir, "tafi-${call.argument<Number>("token")!!.toLong()}.jpg")
                        if (frame != null) {
                            try {
                                out.outputStream().use { check(frame.compress(Bitmap.CompressFormat.JPEG, 92, it)) }
                            } finally { frame.recycle() }
                        }
                        runOnUiThread { result.success(if (frame == null) null else out.path) }
                    }
                } catch (e: Exception) {
                    runOnUiThread { result.error("frame", e.message, null) }
                }
            }
        }
    }
    override fun onDestroy() {
        decoder.execute { clear() }
        decoder.shutdown()
        super.onDestroy()
    }
}
