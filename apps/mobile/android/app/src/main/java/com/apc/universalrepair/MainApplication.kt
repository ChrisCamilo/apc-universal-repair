package com.apc.universalrepair

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // The app's own modules: pinning the paired server's certificate (see ServerPin), the device key, the
          // inventory's copy and its photos, the PDFs to share, and the notifications in the shade.
          add(ServerPinPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    ServerPin.install(this)
    loadReactNative(this)
    // The copy syncs every 15 minutes or so while the app is out of sight (see BackgroundSyncJob).
    BackgroundSyncJob.schedule(this)
  }
}
