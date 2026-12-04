package com.apc.universalrepair

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.LargeTest
import androidx.test.rule.ActivityTestRule
import com.wix.detox.Detox
import com.wix.detox.config.DetoxConfig
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

// Where Detox starts the app for the end-to-end tests (apps/mobile/e2e): an instrumentation test that hands the app's
// activity to Detox, which then runs the steps its server on the computer sends.

@RunWith(AndroidJUnit4::class)
@LargeTest
class DetoxTest {
    /** The app's activity, started by Detox rather than when the test starts. */
    @get:Rule
    val activityRule = ActivityTestRule(MainActivity::class.java, false, false)

    @Test
    fun runDetoxTests() {
        val config = DetoxConfig().apply {
            idlePolicyConfig.masterTimeoutSec = 90
            idlePolicyConfig.idleResourceTimeoutSec = 60
            rnContextLoadTimeoutSec = 180
        }
        Detox.runTests(activityRule, config)
    }
}
