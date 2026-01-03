package com.example.mascot.ui.security;

import android.content.Context;
import android.os.Build;
import android.os.Debug;
import android.provider.Settings;
import android.content.pm.PackageManager;
import android.content.pm.ApplicationInfo;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;

public final class EnvironmentDetectors {

    // 1) Débogueur
    public static boolean isDebuggerAttached() {
        return Debug.isDebuggerConnected() || Debug.waitingForDebugger();
    }

    // 2) Mode développeur (ADB activé)
    public static boolean isDeveloperModeEnabled(Context ctx) {
        try {
            int adb = 0;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1) {
                adb = Settings.Global.getInt(ctx.getContentResolver(), Settings.Global.ADB_ENABLED, 0);
            } else {
                adb = Settings.Secure.getInt(ctx.getContentResolver(), Settings.Secure.ADB_ENABLED, 0);
            }
            return adb == 1;
        } catch (Exception e) {
            return false;
        }
    }

    // 3) Root (ensemble d'heuristiques)
    public static boolean isDeviceRooted() {
        return checkSuExists() || checkCanExecuteSu() || checkForDangerousProps() || checkForRootPackages();
    }

    private static boolean checkSuExists() {
        String[] paths = {
                "/system/app/Superuser.apk",
                "/sbin/su",
                "/system/bin/su",
                "/system/xbin/su",
                "/data/local/xbin/su",
                "/data/local/bin/su",
                "/system/sd/xbin/su",
                "/system/bin/failsafe/su",
                "/data/local/su"
        };
        for (String path : paths) {
            if (new File(path).exists()) return true;
        }
        return false;
    }

    private static boolean checkCanExecuteSu() {
        Process p = null;
        try {
            p = Runtime.getRuntime().exec(new String[] { "/system/xbin/which", "su" });
            BufferedReader in = new BufferedReader(new InputStreamReader(p.getInputStream()));
            if (in.readLine() != null) {
                return true;
            }
            return false;
        } catch (Exception e) {
            return false;
        } finally {
            if (p != null) p.destroy();
        }
    }

    private static boolean checkForDangerousProps() {
        String roSecure = getSystemProperty("ro.secure");
        String roDebuggable = getSystemProperty("ro.debuggable");
        if ("0".equals(roSecure) || "1".equals(roDebuggable)) return true;
        return false;
    }

    private static String getSystemProperty(String key) {
        Process p = null;
        BufferedReader in = null;
        try {
            p = Runtime.getRuntime().exec(new String[]{"getprop", key});
            in = new BufferedReader(new InputStreamReader(p.getInputStream()));
            String line = in.readLine();
            return line != null ? line : "";
        } catch (Exception e) {
            return "";
        } finally {
            try { if (in != null) in.close(); } catch (Exception ignored){}
            if (p != null) p.destroy();
        }
    }

    private static boolean checkForRootPackages() {
        String[] packages = {
                "com.noshufou.android.su",
                "com.thirdparty.superuser",
                "eu.chainfire.supersu",
                "com.koushikdutta.superuser",
                "com.kingroot.kinguser",
                "com.topjohnwu.magisk"
        };
        for (String pkg : packages) {
            try {
                ApplicationInfo ai = AppContextHolder.getContext().getPackageManager().getApplicationInfo(pkg, 0);
                if (ai != null) return true;
            } catch (PackageManager.NameNotFoundException ignored) {}
        }
        return false;
    }

    // 4) Émulateur
    public static boolean isProbablyRunningOnEmulator(Context ctx) {
        boolean basicEmu =
                Build.FINGERPRINT.startsWith("generic") ||
                        Build.FINGERPRINT.toLowerCase().contains("vbox") ||
                        Build.FINGERPRINT.toLowerCase().contains("test-keys") ||
                        Build.MODEL.contains("Emulator") ||
                        Build.MODEL.contains("Android SDK built for x86") ||
                        Build.MANUFACTURER.contains("Genymotion") ||
                        Build.BRAND.startsWith("generic") && Build.DEVICE.startsWith("generic") ||
                        "google_sdk".equals(Build.PRODUCT);

        boolean qemuFiles = new File("/dev/qemu_pipe").exists() ||
                new File("/dev/qemu_trace").exists();

        return basicEmu || qemuFiles;
    }

    // MÉTHODE PRINCIPALE : Exécuter tous les checks et appliquer la remédiation
    public static void checkAndProtect(Context ctx) {
        AppContextHolder.initialize(ctx);

        boolean emulator = isProbablyRunningOnEmulator(ctx);
        boolean debugger = isDebuggerAttached();
        boolean developerMode = isDeveloperModeEnabled(ctx);
        boolean root = isDeviceRooted();

        if (emulator || debugger || developerMode || root) {
            String threat = "Unknown";
            if (emulator) threat = "Emulator";
            else if (debugger) threat = "Debugger";
            else if (developerMode) threat = "Developer Mode";
            else if (root) threat = "Root";

            android.util.Log.e("EnvironmentDetectors", "THREAT DETECTED: " + threat);

            // Remédiation : Tuer l'application
            android.os.Process.killProcess(android.os.Process.myPid());
            System.exit(1);
        }
    }

    // Classe utilitaire pour récupérer Context
    public static final class AppContextHolder {
        private static Context sCtx;
        public static void initialize(Context ctx) { sCtx = ctx.getApplicationContext(); }
        public static Context getContext() { return sCtx; }
    }
}