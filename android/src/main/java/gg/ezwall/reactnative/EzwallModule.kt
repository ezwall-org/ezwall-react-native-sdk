package gg.ezwall.reactnative

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import gg.ezwall.sdk.Ezwall
import gg.ezwall.sdk.EzwallError
import gg.ezwall.sdk.EzwallListener

@ReactModule(name = EzwallModule.NAME)
class EzwallModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = NAME

    @ReactMethod
    fun configure(baseUrl: String?, collectGaid: Boolean, promise: Promise) {
        try {
            Ezwall.configure(EzwallRnMapper.buildConfig(baseUrl, collectGaid))
            promise.resolve(null)
        } catch (error: IllegalArgumentException) {
            promise.reject("INVALID_CONFIG", error.message ?: "Invalid Ezwall configuration.", error)
        }
    }

    @ReactMethod
    fun showOfferwall(
        placementId: String,
        externalUserId: String,
        viewName: String?,
        subId1: String?,
        subId2: String?,
        subId3: String?,
        promise: Promise,
    ) {
        val hostActivity = reactApplicationContext.currentActivity
        if (hostActivity == null) {
            promise.reject("INVALID_PARAMETERS", "Current Android Activity is null.")
            return
        }
        val options = EzwallRnMapper.buildOptions(viewName, subId1, subId2, subId3)
        val listener = createListener()
        hostActivity.runOnUiThread {
            Ezwall.showOfferwall(hostActivity, placementId, externalUserId, options, listener)
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun showOfferwallWithSessionUrl(sessionUrl: String, promise: Promise) {
        val hostActivity = reactApplicationContext.currentActivity
        if (hostActivity == null) {
            promise.reject("INVALID_PARAMETERS", "Current Android Activity is null.")
            return
        }
        val listener = createListener()
        hostActivity.runOnUiThread {
            Ezwall.showOfferwallWithSessionUrl(hostActivity, sessionUrl, listener)
        }
        promise.resolve(null)
    }

    // Required by React Native's NativeEventEmitter to avoid listener warnings.
    @ReactMethod
    fun addListener(eventName: String) {
        // Events are emitted via RCTDeviceEventEmitter whenever an offerwall is active.
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Managed by NativeEventEmitter on the JavaScript side.
    }

    private fun createListener(): EzwallListener = object : EzwallListener {
        override fun onOpened() {
            emitEvent(EVENT_OPENED, null)
        }

        override fun onClosed() {
            emitEvent(EVENT_CLOSED, null)
        }

        override fun onError(error: EzwallError) {
            val payload = Arguments.createMap().apply {
                putString("code", error.code.name)
                putString("message", error.message)
            }
            emitEvent(EVENT_ERROR, payload)
        }
    }

    private fun emitEvent(eventName: String, params: Any?) {
        val context = reactApplicationContext
        if (!context.hasActiveReactInstance()) {
            return
        }
        context
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    companion object {
        const val NAME = "EzwallModule"
        private const val EVENT_OPENED = "ezwall:opened"
        private const val EVENT_CLOSED = "ezwall:closed"
        private const val EVENT_ERROR = "ezwall:error"
    }
}
