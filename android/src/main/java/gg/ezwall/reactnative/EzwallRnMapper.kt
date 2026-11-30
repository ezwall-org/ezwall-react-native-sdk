package gg.ezwall.reactnative

import gg.ezwall.sdk.EzwallConfig
import gg.ezwall.sdk.EzwallOptions
import gg.ezwall.sdk.EzwallView
import java.util.Locale

internal object EzwallRnMapper {
    fun buildConfig(baseUrl: String?, collectGaid: Boolean): EzwallConfig {
        val effective = baseUrl?.trim()?.takeIf { it.isNotEmpty() } ?: EzwallConfig.DEFAULT_BASE_URL
        return EzwallConfig(baseUrl = effective, collectGaid = collectGaid)
    }

    fun parseView(raw: String?): EzwallView {
        return when (raw?.trim()?.uppercase(Locale.US)) {
            "OFFERS" -> EzwallView.OFFERS
            "SURVEYS" -> EzwallView.SURVEYS
            else -> EzwallView.ALL
        }
    }

    fun buildOptions(
        viewName: String?,
        subId1: String?,
        subId2: String?,
        subId3: String?,
    ): EzwallOptions {
        return EzwallOptions(
            view = parseView(viewName),
            subId1 = subId1?.takeIf { it.isNotEmpty() },
            subId2 = subId2?.takeIf { it.isNotEmpty() },
            subId3 = subId3?.takeIf { it.isNotEmpty() },
        )
    }
}
