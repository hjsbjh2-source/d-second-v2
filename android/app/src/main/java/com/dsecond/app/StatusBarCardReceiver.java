package com.dsecond.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class StatusBarCardReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) {
            return;
        }

        String action = intent.getAction();

        if (StatusBarCardNotifier.ACTION_CARD_DELETED.equals(action)) {
            if (StatusBarCardNotifier.shouldRestoreAfterDismiss(context)) {
                StatusBarCardNotifier.postStoredNotification(context);
            }
            return;
        }

        if (
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) ||
            Intent.ACTION_DATE_CHANGED.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) ||
            StatusBarCardNotifier.ACTION_CARD_REFRESH.equals(action)
        ) {
            StatusBarCardNotifier.postStoredNotification(context);
        }
    }
}
