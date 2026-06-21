package com.dsecond.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        StatusBarCardNotifier.rememberOpenIntent(this, getIntent());
        registerPlugin(GallerySaverPlugin.class);
        registerPlugin(StatusBarCardPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        StatusBarCardNotifier.rememberOpenIntent(this, intent);
    }
}
