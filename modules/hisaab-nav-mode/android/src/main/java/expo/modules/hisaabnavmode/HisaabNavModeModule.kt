package expo.modules.hisaabnavmode

import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reads Android's own "navigation_mode" setting: 0 = 3-button, 1 = 2-button, 2 = gestures.
 * Returns -1 when the OEM does not expose it, so the JS side falls back to the reported inset.
 */
class HisaabNavModeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HisaabNavMode")

    Function("getNavigationMode") {
      try {
        val resolver = appContext.reactContext?.contentResolver ?: return@Function -1
        Settings.Secure.getInt(resolver, "navigation_mode", -1)
      } catch (e: Exception) {
        -1
      }
    }
  }
}
