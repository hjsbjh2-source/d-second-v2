package com.dsecond.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

@CapacitorPlugin(
    name = "StatusBarCard",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class StatusBarCardPlugin extends Plugin {
    @PluginMethod
    public void show(PluginCall call) {
        if (!hasNotificationPermission()) {
            call.reject("Notification permission is required.");
            return;
        }

        String eventId = call.getString("eventId", "");
        String eventType = call.getString("eventType", "love");
        String countMode = call.getString("countMode", "");
        String title = call.getString("title", "우리 함께한지");
        Integer selectedYear = call.getInt("selectedYear");
        Integer selectedMonth = call.getInt("selectedMonth");
        Integer selectedDay = call.getInt("selectedDay");
        Boolean preventDismiss = call.getBoolean("preventDismiss", true);

        if (
            eventId == null ||
            eventId.isEmpty() ||
            selectedYear == null ||
            selectedMonth == null ||
            selectedDay == null
        ) {
            call.reject("Invalid status bar card options.");
            return;
        }

        boolean isActive = StatusBarCardNotifier.show(
            getContext(),
            eventId,
            "down".equals(countMode) ? "countdown" : "love",
            title,
            selectedYear,
            selectedMonth,
            selectedDay,
            preventDismiss != null && preventDismiss
        );
        JSObject result = new JSObject();

        result.put("active", isActive);
        if (isActive) {
            result.put("eventId", eventId);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void getActive(PluginCall call) {
        String eventId = StatusBarCardNotifier.getActiveEventId(getContext());
        JSObject result = new JSObject();

        result.put("active", !eventId.isEmpty());
        if (!eventId.isEmpty()) {
            result.put("eventId", eventId);
        }

        call.resolve(result);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        String eventId = call.getString("eventId", null);
        boolean isActive = StatusBarCardNotifier.clear(getContext(), eventId);
        String activeEventId = StatusBarCardNotifier.getActiveEventId(getContext());
        JSObject result = new JSObject();

        result.put("active", isActive);
        if (!activeEventId.isEmpty()) {
            result.put("eventId", activeEventId);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void consumeOpenEvent(PluginCall call) {
        String eventId = StatusBarCardNotifier.consumeOpenEventId(getContext());
        JSObject result = new JSObject();

        if (!eventId.isEmpty()) {
            result.put("eventId", eventId);
        }

        call.resolve(result);
    }

    private boolean hasNotificationPermission() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }
}
