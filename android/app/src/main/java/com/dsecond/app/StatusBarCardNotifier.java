package com.dsecond.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import java.text.NumberFormat;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

public final class StatusBarCardNotifier {
    public static final String ACTION_CARD_DELETED = "com.dsecond.app.action.STATUS_BAR_CARD_DELETED";
    public static final String ACTION_CARD_OPEN = "com.dsecond.app.action.STATUS_BAR_CARD_OPEN";
    public static final String ACTION_CARD_REFRESH = "com.dsecond.app.action.STATUS_BAR_CARD_REFRESH";
    public static final String EXTRA_OPEN_EVENT_ID = "com.dsecond.app.extra.OPEN_EVENT_ID";

    private static final String CHANNEL_ID = "d_second_status_bar_card";
    private static final String CHANNEL_NAME = "D-Second 상단바";
    private static final String PREFERENCES_NAME = "d_second_status_bar_card";
    private static final String KEY_ACTIVE = "active";
    private static final String KEY_EVENT_ID = "event_id";
    private static final String KEY_EVENT_TYPE = "event_type";
    private static final String KEY_TITLE = "title";
    private static final String KEY_SELECTED_YEAR = "selected_year";
    private static final String KEY_SELECTED_MONTH = "selected_month";
    private static final String KEY_SELECTED_DAY = "selected_day";
    private static final String KEY_PREVENT_DISMISS = "prevent_dismiss";
    private static final String KEY_PENDING_OPEN_EVENT_ID = "pending_open_event_id";
    private static final int NOTIFICATION_ID = 250614;
    private static final long DAY_MS = 86_400_000L;

    private StatusBarCardNotifier() {}

    public static boolean show(
        Context context,
        String eventId,
        String eventType,
        String title,
        int selectedYear,
        int selectedMonth,
        int selectedDay,
        boolean preventDismiss
    ) {
        SharedPreferences preferences = getPreferences(context);

        preferences
            .edit()
            .putBoolean(KEY_ACTIVE, true)
            .putString(KEY_EVENT_ID, eventId)
            .putString(KEY_EVENT_TYPE, eventType)
            .putString(KEY_TITLE, title)
            .putInt(KEY_SELECTED_YEAR, selectedYear)
            .putInt(KEY_SELECTED_MONTH, selectedMonth)
            .putInt(KEY_SELECTED_DAY, selectedDay)
            .putBoolean(KEY_PREVENT_DISMISS, preventDismiss)
            .apply();

        return postStoredNotification(context);
    }

    public static String getActiveEventId(Context context) {
        SharedPreferences preferences = getPreferences(context);
        String activeEventId = preferences.getString(KEY_EVENT_ID, "");

        if (!preferences.getBoolean(KEY_ACTIVE, false) || activeEventId == null || activeEventId.isEmpty()) {
            return "";
        }

        return activeEventId;
    }

    public static boolean clear(Context context, String eventId) {
        SharedPreferences preferences = getPreferences(context);
        String activeEventId = preferences.getString(KEY_EVENT_ID, "");

        if (eventId != null && !eventId.equals(activeEventId)) {
            return preferences.getBoolean(KEY_ACTIVE, false);
        }

        preferences.edit().clear().apply();
        getNotificationManager(context).cancel(NOTIFICATION_ID);

        return false;
    }

    public static boolean postStoredNotification(Context context) {
        SharedPreferences preferences = getPreferences(context);

        if (!preferences.getBoolean(KEY_ACTIVE, false)) {
            return false;
        }

        String title = preferences.getString(KEY_TITLE, "우리 함께한지");
        String eventType = preferences.getString(KEY_EVENT_TYPE, "love");
        int selectedYear = preferences.getInt(KEY_SELECTED_YEAR, 0);
        int selectedMonth = preferences.getInt(KEY_SELECTED_MONTH, 0);
        int selectedDay = preferences.getInt(KEY_SELECTED_DAY, 0);
        boolean preventDismiss = preferences.getBoolean(KEY_PREVENT_DISMISS, true);

        if (selectedYear <= 0 || selectedMonth <= 0 || selectedDay <= 0) {
            return false;
        }

        createNotificationChannel(context);
        Notification notification = buildNotification(context, eventType, title, selectedYear, selectedMonth, selectedDay, preventDismiss);

        getNotificationManager(context).notify(NOTIFICATION_ID, notification);

        return true;
    }

    public static boolean shouldRestoreAfterDismiss(Context context) {
        SharedPreferences preferences = getPreferences(context);

        return preferences.getBoolean(KEY_ACTIVE, false) && preferences.getBoolean(KEY_PREVENT_DISMISS, false);
    }

    public static void rememberOpenIntent(Context context, Intent intent) {
        if (intent == null || !ACTION_CARD_OPEN.equals(intent.getAction())) {
            return;
        }

        String eventId = intent.getStringExtra(EXTRA_OPEN_EVENT_ID);

        if (eventId == null || eventId.isEmpty()) {
            return;
        }

        getPreferences(context).edit().putString(KEY_PENDING_OPEN_EVENT_ID, eventId).apply();
    }

    public static String consumeOpenEventId(Context context) {
        SharedPreferences preferences = getPreferences(context);
        String eventId = preferences.getString(KEY_PENDING_OPEN_EVENT_ID, "");

        if (eventId == null || eventId.isEmpty()) {
            return "";
        }

        preferences.edit().remove(KEY_PENDING_OPEN_EVENT_ID).apply();

        return eventId;
    }

    private static Notification buildNotification(
        Context context,
        String eventType,
        String title,
        int selectedYear,
        int selectedMonth,
        int selectedDay,
        boolean preventDismiss
    ) {
        String dayCountLabel = "love".equals(eventType)
            ? formatDayCount(selectedYear, selectedMonth, selectedDay)
            : formatPromiseDayCount(selectedYear, selectedMonth, selectedDay);
        String contentText = title + " " + dayCountLabel;
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setAction(ACTION_CARD_OPEN);
        launchIntent.putExtra(EXTRA_OPEN_EVENT_ID, getPreferences(context).getString(KEY_EVENT_ID, ""));
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent deleteIntent = PendingIntent.getBroadcast(
            context,
            1,
            new Intent(context, StatusBarCardReceiver.class).setAction(ACTION_CARD_DELETED),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_dsecond)
            .setContentTitle(contentText)
            .setContentText("")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(contentText))
            .setContentIntent(contentIntent)
            .setDeleteIntent(deleteIntent)
            .setOngoing(preventDismiss)
            .setAutoCancel(false)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_STATUS);

        return builder.build();
    }

    private static String formatDayCount(int selectedYear, int selectedMonth, int selectedDay) {
        TimeZone utcTimeZone = TimeZone.getTimeZone("UTC");
        Calendar startCalendar = Calendar.getInstance(utcTimeZone, Locale.KOREA);
        startCalendar.clear();
        startCalendar.set(selectedYear, selectedMonth - 1, selectedDay, 0, 0, 0);

        Calendar localTodayCalendar = Calendar.getInstance(TimeZone.getDefault(), Locale.KOREA);
        Calendar todayCalendar = Calendar.getInstance(utcTimeZone, Locale.KOREA);

        todayCalendar.clear();
        todayCalendar.set(
            localTodayCalendar.get(Calendar.YEAR),
            localTodayCalendar.get(Calendar.MONTH),
            localTodayCalendar.get(Calendar.DAY_OF_MONTH),
            0,
            0,
            0
        );

        long dayDifference = Math.floorDiv(todayCalendar.getTimeInMillis() - startCalendar.getTimeInMillis(), DAY_MS);
        long dayCount = Math.max(1L, dayDifference + 1L);

        return NumberFormat.getNumberInstance(Locale.KOREA).format(dayCount) + "일째";
    }

    private static String formatPromiseDayCount(int selectedYear, int selectedMonth, int selectedDay) {
        TimeZone utcTimeZone = TimeZone.getTimeZone("UTC");
        Calendar targetCalendar = Calendar.getInstance(utcTimeZone, Locale.KOREA);
        targetCalendar.clear();
        targetCalendar.set(selectedYear, selectedMonth - 1, selectedDay, 0, 0, 0);

        Calendar localTodayCalendar = Calendar.getInstance(TimeZone.getDefault(), Locale.KOREA);
        Calendar todayCalendar = Calendar.getInstance(utcTimeZone, Locale.KOREA);

        todayCalendar.clear();
        todayCalendar.set(
            localTodayCalendar.get(Calendar.YEAR),
            localTodayCalendar.get(Calendar.MONTH),
            localTodayCalendar.get(Calendar.DAY_OF_MONTH),
            0,
            0,
            0
        );

        long dayDifference = Math.floorDiv(targetCalendar.getTimeInMillis() - todayCalendar.getTimeInMillis(), DAY_MS);

        if (dayDifference == 0L) {
            return "D-Day";
        }

        if (dayDifference > 0L) {
            return "D-" + NumberFormat.getNumberInstance(Locale.KOREA).format(dayDifference);
        }

        return "D+" + NumberFormat.getNumberInstance(Locale.KOREA).format(Math.abs(dayDifference));
    }

    private static void createNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }

        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("선택한 D-Second 카드를 상단바에 표시합니다.");
        channel.setShowBadge(false);
        getNotificationManager(context).createNotificationChannel(channel);
    }

    private static SharedPreferences getPreferences(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE);
    }

    private static NotificationManager getNotificationManager(Context context) {
        return (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    }
}
