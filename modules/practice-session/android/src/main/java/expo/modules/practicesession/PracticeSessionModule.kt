package expo.modules.practicesession

import android.content.Context
import android.content.Intent
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.os.PowerManager
import android.provider.Settings
import android.util.Base64
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.ByteBuffer
import java.nio.ByteOrder

class PracticeSessionModule : Module() {
  @Volatile private var recording = false
  private var micThread: Thread? = null

  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("PracticeSession")
    Events("onAudio", "onMicError", "onTick")

    AsyncFunction("startForeground") { title: String, text: String, withMicrophone: Boolean ->
      val i = Intent(context, SessionService::class.java)
        .putExtra(SessionService.EXTRA_TITLE, title)
        .putExtra(SessionService.EXTRA_TEXT, text)
        .putExtra(SessionService.EXTRA_MIC, withMicrophone)
      ContextCompat.startForegroundService(context, i)
    }

    AsyncFunction("stopForeground") {
      stopMic()
      context.startService(Intent(context, SessionService::class.java).setAction(SessionService.ACTION_STOP))
    }

    // React Native's JS timers are driven by display frames and stop when the screen is off.
    // This native heartbeat keeps the session engine ticking regardless.
    AsyncFunction("startTicker") { intervalMs: Int -> startTicker(intervalMs.toLong()) }
    AsyncFunction("stopTicker") { stopTicker() }

    AsyncFunction("startMicrophone") { sampleRate: Int -> startMic(sampleRate) }
    AsyncFunction("stopMicrophone") { stopMic() }

    Function("isIgnoringBatteryOptimizations") {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    AsyncFunction("requestIgnoreBatteryOptimizations") {
      val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(i)
    }

    OnDestroy {
      stopMic()
      stopTicker()
    }
  }

  private var tickThread: HandlerThread? = null
  private var tickHandler: Handler? = null

  private fun startTicker(intervalMs: Long) {
    stopTicker()
    val thread = HandlerThread("practice-tick").also { it.start() }
    val handler = Handler(thread.looper)
    val task = object : Runnable {
      override fun run() {
        sendEvent("onTick", mapOf("t" to SystemClock.elapsedRealtime()))
        handler.postDelayed(this, intervalMs)
      }
    }
    tickThread = thread
    tickHandler = handler
    handler.postDelayed(task, intervalMs)
  }

  private fun stopTicker() {
    tickHandler?.removeCallbacksAndMessages(null)
    tickThread?.quitSafely()
    tickHandler = null
    tickThread = null
  }

  private fun pickSource(): Int {
    // UNPROCESSED avoids the noise suppression that can erase a steady hum.
    if (Build.VERSION.SDK_INT >= 24) {
      val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (am.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED) == "true") {
        return MediaRecorder.AudioSource.UNPROCESSED
      }
    }
    return MediaRecorder.AudioSource.MIC
  }

  private fun startMic(sampleRate: Int) {
    if (recording) return
    val minBuf = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
    val chunk = sampleRate / 10 // 100 ms
    val rec = try {
      AudioRecord(pickSource(), sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(minBuf, chunk * 4))
    } catch (e: SecurityException) {
      sendEvent("onMicError", mapOf("message" to "Microphone permission denied"))
      return
    }
    if (rec.state != AudioRecord.STATE_INITIALIZED) {
      rec.release()
      sendEvent("onMicError", mapOf("message" to "Microphone could not start"))
      return
    }
    recording = true
    micThread = Thread {
      val shorts = ShortArray(chunk)
      val bytes = ByteBuffer.allocate(chunk * 2).order(ByteOrder.LITTLE_ENDIAN)
      try {
        rec.startRecording()
        while (recording) {
          val n = rec.read(shorts, 0, chunk)
          if (n < 0) {
            sendEvent("onMicError", mapOf("message" to "Microphone read failed ($n)"))
            break
          }
          if (n == 0) continue
          bytes.clear()
          for (i in 0 until n) bytes.putShort(shorts[i])
          sendEvent("onAudio", mapOf("data" to Base64.encodeToString(bytes.array(), 0, n * 2, Base64.NO_WRAP)))
        }
      } catch (e: Exception) {
        sendEvent("onMicError", mapOf("message" to (e.message ?: "Microphone error")))
      } finally {
        try { rec.stop() } catch (_: Exception) {}
        rec.release()
        recording = false
      }
    }.also { it.name = "practice-mic"; it.start() }
  }

  private fun stopMic() {
    recording = false
    micThread?.join(500)
    micThread = null
  }
}
