# The website calls these through window.RivalfolioAndroid; R8 must not remove
# or rename them (they are never called from Java).
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
