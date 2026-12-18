package com.spyshield.mobile;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@CapacitorPlugin(name = "SpyShieldScanner")
public class SpyShieldScannerPlugin extends Plugin {

    private static final Set<String> SENSITIVE_PERMS = new HashSet<>(Arrays.asList(
        "android.permission.CAMERA",
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_SMS",
        "android.permission.SEND_SMS",
        "android.permission.READ_CONTACTS",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.READ_CALL_LOG",
        "android.permission.SYSTEM_ALERT_WINDOW",
        "android.permission.REQUEST_INSTALL_PACKAGES"
    ));

    @PluginMethod
    public void scanDevice(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        List<PackageInfo> packages;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            packages = pm.getInstalledPackages(PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS));
        } else {
            packages = pm.getInstalledPackages(PackageManager.GET_PERMISSIONS);
        }

        int userAppCount = 0;
        int riskyAppCount = 0;
        int totalSensitivePerms = 0;
        JSArray riskyApps = new JSArray();

        for (PackageInfo pkg : packages) {
            ApplicationInfo ai = pkg.applicationInfo;
            if (ai == null) continue;

            boolean isSystem = (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
            if (!isSystem) {
                userAppCount++;
            }

            String[] reqPerms = pkg.requestedPermissions;
            if (reqPerms == null) continue;

            JSArray matched = new JSArray();
            for (String p : reqPerms) {
                if (SENSITIVE_PERMS.contains(p)) {
                    matched.put(p.replace("android.permission.", ""));
                    totalSensitivePerms++;
                }
            }

            if (matched.length() >= 3 && !isSystem) {
                riskyAppCount++;
                JSObject appObj = new JSObject();
                appObj.put("name", pm.getApplicationLabel(ai).toString());
                appObj.put("package", pkg.packageName);
                appObj.put("permissions", matched);
                appObj.put("count", matched.length());
                riskyApps.put(appObj);
            }
        }

        int score = Math.max(0, Math.min(100, (int) Math.round(riskyAppCount * 1.5 + (totalSensitivePerms / 80.0))));

        JSObject result = new JSObject();
        result.put("manufacturer", Build.MANUFACTURER);
        result.put("model", Build.MODEL);
        result.put("androidVersion", Build.VERSION.RELEASE);
        result.put("sdkInt", Build.VERSION.SDK_INT);
        result.put("totalPackages", packages.size());
        result.put("userApps", userAppCount);
        result.put("riskyAppsCount", riskyAppCount);
        result.put("sensitivePermsTotal", totalSensitivePerms);
        result.put("riskScore", score);
        result.put("riskyApps", riskyApps);

        call.resolve(result);
    }
}
