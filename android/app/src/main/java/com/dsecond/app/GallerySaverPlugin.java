package com.dsecond.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Surface;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.OutputStream;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

@CapacitorPlugin(name = "GallerySaver")
public class GallerySaverPlugin extends Plugin {
    private static final long DAY_MS = 86_400_000L;

    @PluginMethod
    public void saveImage(PluginCall call) {
        String base64Data = call.getString("base64Data");
        String fileName = call.getString("fileName", "d-second-card.png");

        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Image data is empty.");
            return;
        }

        try {
            byte[] imageBytes = Base64.decode(base64Data, Base64.DEFAULT);
            Uri imageUri = saveBytesToMediaStore(imageBytes, fileName, "image/png", true);

            JSObject result = new JSObject();
            result.put("uri", imageUri.toString());
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not save image.", exception);
        }
    }

    @PluginMethod
    public void saveVideo(PluginCall call) {
        new Thread(() -> {
            File videoFile = null;

            try {
                VideoRenderOptions options = VideoRenderOptions.fromCall(call);
                videoFile = new File(getContext().getCacheDir(), options.fileName);

                renderVideoToFile(options, videoFile);
                Uri videoUri = saveFileToMediaStore(videoFile, options.fileName, "video/mp4", false);

                JSObject result = new JSObject();
                result.put("uri", videoUri.toString());
                resolveOnMainThread(call, result);
            } catch (Exception exception) {
                rejectOnMainThread(call, "Could not save video.", exception);
            } finally {
                if (videoFile != null) {
                    videoFile.delete();
                }
            }
        }).start();
    }

    private void renderVideoToFile(VideoRenderOptions options, File videoFile) throws Exception {
        MediaRecorder recorder = new MediaRecorder();

        recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
        recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
        recorder.setOutputFile(videoFile.getAbsolutePath());
        recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
        recorder.setVideoSize(options.width, options.height);
        recorder.setVideoFrameRate(options.frameRate);
        recorder.setVideoEncodingBitRate(Math.max(6_000_000, options.width * options.height * 6));
        recorder.prepare();

        Surface surface = recorder.getSurface();
        Typeface lightTypeface = loadTypeface("public/fonts/nanum-square/NanumSquareL.ttf", Typeface.NORMAL);
        Typeface boldTypeface = loadTypeface("public/fonts/nanum-square/NanumSquareB.ttf", Typeface.BOLD);
        Bitmap backgroundBitmap = decodeDataUrlBitmap(options.photoDataUrl);

        recorder.start();

        long startedAt = System.nanoTime();
        int frameCount = Math.max(1, Math.round(options.durationMs * options.frameRate / 1000f));

        try {
            for (int frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
                Canvas canvas = surface.lockCanvas(null);

                try {
                    long frameOffsetMs = Math.round(frameIndex * 1000.0 / options.frameRate);
                    drawVideoFrame(canvas, options, frameOffsetMs, backgroundBitmap, lightTypeface, boldTypeface);
                } finally {
                    surface.unlockCanvasAndPost(canvas);
                }

                long targetNs = startedAt + Math.round((frameIndex + 1) * 1_000_000_000.0 / options.frameRate);
                long sleepNs = targetNs - System.nanoTime();

                if (sleepNs > 0) {
                    Thread.sleep(sleepNs / 1_000_000L, (int) (sleepNs % 1_000_000L));
                }
            }
        } finally {
            try {
                recorder.stop();
            } finally {
                recorder.release();
                surface.release();
                if (backgroundBitmap != null) {
                    backgroundBitmap.recycle();
                }
            }
        }
    }

    private void drawVideoFrame(
        Canvas canvas,
        VideoRenderOptions options,
        long frameOffsetMs,
        Bitmap backgroundBitmap,
        Typeface lightTypeface,
        Typeface boldTypeface
    ) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        canvas.drawColor(Color.rgb(18, 18, 18));

        if (backgroundBitmap != null) {
            drawCroppedBitmap(canvas, backgroundBitmap, options);

            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.rgb(18, 18, 18));
            paint.setAlpha(Math.round(options.backgroundDimOpacity * 255));
            canvas.drawRect(0, 0, options.width, options.height, paint);
            paint.setAlpha(255);
        }

        DecimalFormat decimalFormat = new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.KOREA));
        long elapsedMs;

        if ("down".equals(options.countMode)) {
            elapsedMs = Math.max(0L, options.elapsedBaseMs - frameOffsetMs);
        } else if ("hold".equals(options.countMode)) {
            elapsedMs = Math.max(0L, options.elapsedBaseMs);
        } else {
            elapsedMs = Math.max(0L, options.elapsedBaseMs + frameOffsetMs);
        }
        long frameTimeMs = options.startTimeMs + elapsedMs;
        int dayCount = getCalendarDayCountAt(
            frameTimeMs,
            options.selectedYear,
            options.selectedMonth,
            options.selectedDay,
            options.dayCount
        );
        String secondsText = decimalFormat.format(elapsedMs / 1000.0);
        String secondsCaption = options.secondsCaption.trim();
        String dayText = options.dayLabel.isEmpty() ? String.format(Locale.KOREA, "%,d일째", dayCount) : options.dayLabel;
        float scale = options.width / 360f;
        float contentMaxWidth = options.width - 32f * scale;
        float titleFontSize = 12.8f * scale;
        float titleLineHeight = 14f * scale;
        float secondsFontSize = 28.8f * scale;
        float secondsLineHeight = 30.5f * scale;
        float dayFontSize = 13.1f * scale;
        float dayLineHeight = 15.8f * scale;
        float messageFontSize = 12.2f * scale;
        float messageLineHeight = 15.9f * scale;
        float titleToSeconds = 12f * scale;
        float secondsToDay = 8f * scale;
        float dayToMessage = 10f * scale;

        paint.setTextAlign(Paint.Align.CENTER);
        paint.setColor(Color.rgb(250, 250, 250));

        paint.setTypeface(lightTypeface);
        paint.setTextSize(titleFontSize);
        List<String> titleLines = getWrappedLines(paint, options.title, contentMaxWidth, 2);

        paint.setTextSize(messageFontSize);
        List<String> messageLines = getWrappedLines(paint, options.message, contentMaxWidth, 2);
        float totalTextHeight =
            titleLines.size() * titleLineHeight +
            titleToSeconds +
            secondsLineHeight +
            (secondsCaption.isEmpty() ? 0f : titleLineHeight) +
            secondsToDay +
            dayLineHeight +
            dayToMessage +
            messageLines.size() * messageLineHeight;
        float nextY = (options.height - totalTextHeight) / 2f + options.textOffsetY * scale;
        float centerX = options.width / 2f;

        paint.setTypeface(lightTypeface);
        paint.setTextSize(titleFontSize);
        drawCenteredLines(canvas, paint, titleLines, centerX, nextY, titleLineHeight);
        nextY += titleLines.size() * titleLineHeight + titleToSeconds;

        paint.setTypeface(boldTypeface);
        paint.setTextSize(secondsFontSize);
        drawSecondsTop(canvas, paint, secondsText, options.secondsSuffix, centerX, nextY, secondsFontSize);
        nextY += secondsLineHeight;

        if (!secondsCaption.isEmpty()) {
            paint.setTypeface(lightTypeface);
            paint.setTextSize(titleFontSize);
            drawTextTop(canvas, paint, secondsCaption, centerX, nextY);
            nextY += titleLineHeight;
        }

        nextY += secondsToDay;

        paint.setTypeface(lightTypeface);
        paint.setTextSize(dayFontSize);
        drawTextTop(canvas, paint, dayText, centerX, nextY);
        nextY += dayLineHeight + dayToMessage;

        paint.setTextSize(messageFontSize);
        drawCenteredLines(canvas, paint, messageLines, centerX, nextY, messageLineHeight);
    }

    private void drawCroppedBitmap(Canvas canvas, Bitmap bitmap, VideoRenderOptions options) {
        float frameRatio = options.width / (float) options.height;
        float imageRatio = bitmap.getWidth() / (float) bitmap.getHeight();
        float baseWidth;
        float baseHeight;

        if (imageRatio > frameRatio) {
            baseHeight = options.height;
            baseWidth = options.height * imageRatio;
        } else {
            baseWidth = options.width;
            baseHeight = options.width / imageRatio;
        }

        float drawWidth = baseWidth * options.photoZoom;
        float drawHeight = baseHeight * options.photoZoom;
        float maxOffsetX = Math.max(0f, (drawWidth - options.width) / 2f);
        float maxOffsetY = Math.max(0f, (drawHeight - options.height) / 2f);
        float left = (options.width - drawWidth) / 2f + options.photoX * maxOffsetX;
        float top = (options.height - drawHeight) / 2f + options.photoY * maxOffsetY;
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);

        canvas.drawBitmap(bitmap, null, new RectF(left, top, left + drawWidth, top + drawHeight), paint);
    }

    private List<String> getWrappedLines(Paint paint, String value, float maxWidth, int maxLines) {
        List<String> lines = new ArrayList<>();
        String[] paragraphs = value.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);

        for (String paragraph : paragraphs) {
            String text = paragraph.isEmpty() ? " " : paragraph;
            StringBuilder currentLine = new StringBuilder();

            for (int offset = 0; offset < text.length(); ) {
                int codePoint = text.codePointAt(offset);
                String character = new String(Character.toChars(codePoint));
                String nextLine = currentLine + character;

                if (currentLine.length() > 0 && paint.measureText(nextLine) > maxWidth) {
                    lines.add(currentLine.toString());
                    currentLine = new StringBuilder(character);
                } else {
                    currentLine.append(character);
                }

                offset += Character.charCount(codePoint);

                if (lines.size() >= maxLines) {
                    return lines.subList(0, maxLines);
                }
            }

            lines.add(currentLine.toString());

            if (lines.size() >= maxLines) {
                return lines.subList(0, maxLines);
            }
        }

        return lines;
    }

    private void drawCenteredLines(Canvas canvas, Paint paint, List<String> lines, float centerX, float startY, float lineHeight) {
        for (int index = 0; index < lines.size(); index += 1) {
            drawTextTop(canvas, paint, lines.get(index), centerX, startY + index * lineHeight);
        }
    }

    private void drawSecondsTop(
        Canvas canvas,
        Paint paint,
        String secondsText,
        String suffixText,
        float centerX,
        float top,
        float fontSize
    ) {
        int decimalSeparatorIndex = secondsText.lastIndexOf('.');
        String integerText = decimalSeparatorIndex >= 0 ? secondsText.substring(0, decimalSeparatorIndex) : secondsText;
        String decimalText = decimalSeparatorIndex >= 0 ? secondsText.substring(decimalSeparatorIndex) : "";
        float decimalFontSize = fontSize * 0.75f;
        Paint.Align previousAlign = paint.getTextAlign();

        paint.setTextAlign(Paint.Align.LEFT);
        paint.setTextSize(fontSize);
        float integerWidth = paint.measureText(integerText);
        float suffixWidth = paint.measureText(suffixText);
        float decimalWidth = 0f;

        if (!decimalText.isEmpty()) {
            paint.setTextSize(decimalFontSize);
            decimalWidth = paint.measureText(decimalText);
        }

        float nextX = centerX - (integerWidth + decimalWidth + suffixWidth) / 2f;

        paint.setTextSize(fontSize);
        drawTextTop(canvas, paint, integerText, nextX, top);
        nextX += integerWidth;

        if (!decimalText.isEmpty()) {
            paint.setTextSize(decimalFontSize);
            drawTextTop(canvas, paint, decimalText, nextX, top + fontSize * 0.4f);
            nextX += decimalWidth;
        }

        paint.setTextSize(fontSize);
        drawTextTop(canvas, paint, suffixText, nextX, top);
        paint.setTextAlign(previousAlign);
    }

    private void drawTextTop(Canvas canvas, Paint paint, String text, float x, float top) {
        Paint.FontMetrics metrics = paint.getFontMetrics();
        canvas.drawText(text, x, top - metrics.ascent, paint);
    }

    private Typeface loadTypeface(String assetPath, int fallbackStyle) {
        try {
            return Typeface.createFromAsset(getContext().getAssets(), assetPath);
        } catch (Exception exception) {
            return Typeface.create(Typeface.SANS_SERIF, fallbackStyle);
        }
    }

    private Bitmap decodeDataUrlBitmap(String dataUrl) {
        if (dataUrl == null || dataUrl.isEmpty()) {
            return null;
        }

        try {
            String base64Data = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
            byte[] bitmapBytes = Base64.decode(base64Data, Base64.DEFAULT);

            return BitmapFactory.decodeByteArray(bitmapBytes, 0, bitmapBytes.length);
        } catch (Exception exception) {
            return null;
        }
    }

    private static int getCalendarDayCountAt(
        long timeMs,
        int selectedYear,
        int selectedMonth,
        int selectedDay,
        int fallbackDayCount
    ) {
        if (selectedYear < 1900 || selectedMonth < 1 || selectedMonth > 12 || selectedDay < 1 || selectedDay > 31) {
            return Math.max(1, fallbackDayCount);
        }

        Calendar localDate = Calendar.getInstance();
        localDate.setTimeInMillis(timeMs);

        return Math.max(
            1,
            getCalendarDayDifference(
                selectedYear,
                selectedMonth,
                selectedDay,
                localDate.get(Calendar.YEAR),
                localDate.get(Calendar.MONTH) + 1,
                localDate.get(Calendar.DAY_OF_MONTH)
            ) + 1
        );
    }

    private static int getCalendarDayDifference(
        int selectedYear,
        int selectedMonth,
        int selectedDay,
        int endYear,
        int endMonth,
        int endDay
    ) {
        Calendar selectedDate = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.KOREA);
        selectedDate.clear();
        selectedDate.set(selectedYear, selectedMonth - 1, selectedDay);

        Calendar endDate = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.KOREA);
        endDate.clear();
        endDate.set(endYear, endMonth - 1, endDay);

        return (int) ((endDate.getTimeInMillis() - selectedDate.getTimeInMillis()) / DAY_MS);
    }

    private Uri saveBytesToMediaStore(byte[] bytes, String fileName, String mimeType, boolean isImage) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = createMediaStoreValues(fileName, mimeType, isImage);
        Uri collectionUri = isImage ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
        Uri mediaUri = resolver.insert(collectionUri, values);

        if (mediaUri == null) {
            throw new IllegalStateException("Could not create media item.");
        }

        try (OutputStream outputStream = resolver.openOutputStream(mediaUri)) {
            if (outputStream == null) {
                throw new IllegalStateException("Could not open media item.");
            }

            outputStream.write(bytes);
        }

        markMediaStoreItemComplete(resolver, mediaUri);

        return mediaUri;
    }

    private Uri saveFileToMediaStore(File file, String fileName, String mimeType, boolean isImage) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = createMediaStoreValues(fileName, mimeType, isImage);
        Uri collectionUri = isImage ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
        Uri mediaUri = resolver.insert(collectionUri, values);

        if (mediaUri == null) {
            throw new IllegalStateException("Could not create media item.");
        }

        try (FileInputStream inputStream = new FileInputStream(file); OutputStream outputStream = resolver.openOutputStream(mediaUri)) {
            if (outputStream == null) {
                throw new IllegalStateException("Could not open media item.");
            }

            byte[] buffer = new byte[8192];
            int bytesRead;

            while ((bytesRead = inputStream.read(buffer)) != -1) {
                outputStream.write(buffer, 0, bytesRead);
            }
        }

        markMediaStoreItemComplete(resolver, mediaUri);

        return mediaUri;
    }

    private ContentValues createMediaStoreValues(String fileName, String mimeType, boolean isImage) {
        ContentValues values = new ContentValues();
        values.put(isImage ? MediaStore.Images.Media.DISPLAY_NAME : MediaStore.Video.Media.DISPLAY_NAME, fileName);
        values.put(isImage ? MediaStore.Images.Media.MIME_TYPE : MediaStore.Video.Media.MIME_TYPE, mimeType);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            values.put(
                isImage ? MediaStore.Images.Media.RELATIVE_PATH : MediaStore.Video.Media.RELATIVE_PATH,
                isImage ? "Pictures/D-Second" : "Movies/D-Second"
            );
            values.put(isImage ? MediaStore.Images.Media.IS_PENDING : MediaStore.Video.Media.IS_PENDING, 1);
        }

        return values;
    }

    private void markMediaStoreItemComplete(ContentResolver resolver, Uri mediaUri) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return;
        }

        ContentValues completeValues = new ContentValues();
        completeValues.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(mediaUri, completeValues, null, null);
    }

    private void resolveOnMainThread(PluginCall call, JSObject result) {
        getActivity().runOnUiThread(() -> call.resolve(result));
    }

    private void rejectOnMainThread(PluginCall call, String message, Exception exception) {
        getActivity().runOnUiThread(() -> call.reject(message, exception));
    }

    private static double getNumberOption(PluginCall call, String name, double defaultValue) {
        Object value = call.getData().opt(name);

        if (value instanceof Number) {
            return ((Number) value).doubleValue();
        }

        return defaultValue;
    }

    private static int getIntOption(PluginCall call, String name, int defaultValue) {
        return Math.round((float) getNumberOption(call, name, defaultValue));
    }

    private static long getLongOption(PluginCall call, String name, long defaultValue) {
        return Math.round(getNumberOption(call, name, defaultValue));
    }

    private static class VideoRenderOptions {
        final String title;
        final String message;
        final String countMode;
        final long startTimeMs;
        final long elapsedBaseMs;
        final int dayCount;
        final String dayLabel;
        final String secondsCaption;
        final String secondsSuffix;
        final int selectedYear;
        final int selectedMonth;
        final int selectedDay;
        final float textOffsetY;
        final float backgroundDimOpacity;
        final String photoDataUrl;
        final float photoZoom;
        final float photoX;
        final float photoY;
        final String fileName;
        final int width;
        final int height;
        final int durationMs;
        final int frameRate;

        private VideoRenderOptions(
            String title,
            String message,
            String countMode,
            long startTimeMs,
            long elapsedBaseMs,
            int dayCount,
            String dayLabel,
            String secondsCaption,
            String secondsSuffix,
            int selectedYear,
            int selectedMonth,
            int selectedDay,
            float textOffsetY,
            float backgroundDimOpacity,
            String photoDataUrl,
            float photoZoom,
            float photoX,
            float photoY,
            String fileName,
            int width,
            int height,
            int durationMs,
            int frameRate
        ) {
            this.title = title;
            this.message = message;
            this.countMode = countMode;
            this.startTimeMs = startTimeMs;
            this.elapsedBaseMs = elapsedBaseMs;
            this.dayCount = dayCount;
            this.dayLabel = dayLabel;
            this.secondsCaption = secondsCaption;
            this.secondsSuffix = secondsSuffix;
            this.selectedYear = selectedYear;
            this.selectedMonth = selectedMonth;
            this.selectedDay = selectedDay;
            this.textOffsetY = textOffsetY;
            this.backgroundDimOpacity = backgroundDimOpacity;
            this.photoDataUrl = photoDataUrl;
            this.photoZoom = photoZoom;
            this.photoX = photoX;
            this.photoY = photoY;
            this.fileName = fileName;
            this.width = width;
            this.height = height;
            this.durationMs = durationMs;
            this.frameRate = frameRate;
        }

        static VideoRenderOptions fromCall(PluginCall call) {
            return new VideoRenderOptions(
                call.getString("title", "우리 함께한지"),
                call.getString("message", "하루보다 작은 사랑까지 기억하는 중"),
                call.getString("countMode", "up"),
                getLongOption(call, "startTimeMs", System.currentTimeMillis()),
                getLongOption(
                    call,
                    "elapsedBaseMs",
                    Math.max(0L, System.currentTimeMillis() - getLongOption(call, "startTimeMs", System.currentTimeMillis()))
                ),
                getIntOption(
                    call,
                    "dayCount",
                    Math.max(
                        1,
                        getCalendarDayCountAt(
                            System.currentTimeMillis(),
                            getIntOption(call, "selectedYear", 1970),
                            getIntOption(call, "selectedMonth", 1),
                            getIntOption(call, "selectedDay", 1),
                            1
                        )
                    )
                ),
                call.getString("dayLabel", ""),
                call.getString(
                    "secondsCaption",
                    "hold".equals(call.getString("countMode", "up")) ? "기다리던 시간이 왔어요" : ""
                ),
                call.getString(
                    "secondsSuffix",
                    "down".equals(call.getString("countMode", "up"))
                        ? "초 남음"
                        : "hold".equals(call.getString("countMode", "up"))
                            ? "초"
                            : "초"
                ),
                getIntOption(call, "selectedYear", 1970),
                getIntOption(call, "selectedMonth", 1),
                getIntOption(call, "selectedDay", 1),
                (float) getNumberOption(call, "textOffsetY", 0.0),
                (float) getNumberOption(call, "backgroundDimOpacity", 0.45),
                call.getString("photoDataUrl", null),
                (float) getNumberOption(call, "photoZoom", 1.0),
                (float) getNumberOption(call, "photoX", 0.0),
                (float) getNumberOption(call, "photoY", 0.0),
                call.getString("fileName", "d-second-card.mp4"),
                getIntOption(call, "width", 1080),
                getIntOption(call, "height", 1350),
                getIntOption(call, "durationMs", 10_000),
                getIntOption(call, "frameRate", 30)
            );
        }
    }
}
