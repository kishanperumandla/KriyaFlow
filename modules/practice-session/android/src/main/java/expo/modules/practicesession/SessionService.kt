package expo.modules.practicesession

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat

/**
 * Foreground service that keeps the practice session alive while the app is in the
 * background or the screen is off. It owns the notification and a CPU wake lock; the
 * module's native ticker (PracticeSessionModule) keeps the JS engine ticking meanwhile.
 */
class SessionService : Service() {
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Kriya in progress"
    val text = intent?.getStringExtra(EXTRA_TEXT) ?: ""
    val withMic = intent?.getBooleanExtra(EXTRA_MIC, false) ?: false
    val notification = buildNotification(title, text)

    if (Build.VERSION.SDK_INT >= 29) {
      var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      if (withMic) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
      try {
        startForeground(NOTIFICATION_ID, notification, type)
      } catch (e: SecurityException) {
        // Microphone type refused (e.g. permission missing): run as playback only.
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
      }
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    acquireWakeLock()
    return START_NOT_STICKY
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "practice:session").apply {
      setReferenceCounted(false)
      acquire(3 * 60 * 60 * 1000L) // safety timeout: 3 hours
    }
  }

  override fun onDestroy() {
    wakeLock?.let { if (it.isHeld) it.release() }
    super.onDestroy()
  }

  private fun buildNotification(title: String, text: String): Notification {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL_ID) == null) {
      val ch = NotificationChannel(CHANNEL_ID, "Kriya session", NotificationManager.IMPORTANCE_LOW)
      ch.setSound(null, null)
      ch.setShowBadge(false)
      nm.createNotificationChannel(ch)
    }
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val pi = PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(text)
      .setSmallIcon(R.drawable.ic_stat_practice)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setContentIntent(pi)
      .build()
  }

  companion object {
    const val CHANNEL_ID = "practice_session"
    const val NOTIFICATION_ID = 4711
    const val ACTION_STOP = "expo.modules.practicesession.STOP"
    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
    const val EXTRA_MIC = "mic"
  }
}
