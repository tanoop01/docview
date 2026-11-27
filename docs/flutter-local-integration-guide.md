# DocView Flutter Local Integration Guide (Agent Handoff Spec)

This document provides complete instructions for integrating the local **DocView** (`docview_flutter`) PDF/document viewer SDK into an external Flutter application running on `localhost` (not yet deployed).

---

## 1. Prerequisites & Local Paths

- **DocView Repository Root:** `D:/Web Development/Projects/DocView`
- **Flutter SDK Package Path:** `D:/Web Development/Projects/DocView/packages/flutter-sdk`
- **Local Viewer Web Server (for Flutter Web):** `http://localhost:3000` (run via `pnpm --filter @docview/viewer dev` inside `D:/Web Development/Projects/DocView`)
- **Minimum SDK Constraints (from `docview_flutter/pubspec.yaml`):**
  - Dart SDK: `>=3.4.0 <4.0.0`
  - Flutter: `>=3.10.0`

---

## 2. Add `docview_flutter` Dependency

In the target Flutter app's `pubspec.yaml`, add a local `path` dependency:

```yaml
dependencies:
  flutter:
    sdk: flutter
  docview_flutter:
    path: D:/Web Development/Projects/DocView/packages/flutter-sdk
```

Then fetch packages:

```bash
flutter pub get
```

---

## 3. Platform Configuration

### Android (`android/app/src/main/AndroidManifest.xml`)
Required for remote URLs, WebView, and `127.0.0.1` loopback streaming:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET"/>

    <application
        android:usesCleartextTraffic="true"
        ...>
    </application>
</manifest>
```

### iOS (`ios/Runner/Info.plist`)
Required for `127.0.0.1` loopback HTTP Range streaming:

```xml
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsLocalNetworking</key>
    <true/>
</dict>
```

---

## 4. Public API Reference (`package:docview_flutter/docview_flutter.dart`)

### `DocView` Widget
At least one of `source`, `file`, or `bytes` must be non-null (enforced by widget assertion).

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `source` | `String?` | `null` | Remote document URL (e.g. `https://...`). Used on both Web and Mobile. |
| `file` | `dynamic` | `null` | `dart:io` `File` for offline local viewing on Mobile (Android/iOS). |
| `bytes` | `dynamic` | `null` | `Uint8List` raw PDF bytes for in-memory viewing on Mobile (Android/iOS). |
| `filename` | `String?` | `null` | Optional filename override displayed in the viewer toolbar. |
| `theme` | `DocViewTheme` | `DocViewTheme.dark` | `DocViewTheme.light`, `DocViewTheme.dark`, or `DocViewTheme.system`. |
| `allowDownload` | `bool` | `true` | Enables/disables the Download option in the viewer menu. |
| `allowPrint` | `bool` | `true` | Print capability flag passed to viewer config. |
| `initialPage` | `int` | `1` | Starting page number. |
| `controller` | `DocViewController?` | `null` | Optional controller for programmatic navigation/zoom/theme. |
| `onReady` | `VoidCallback?` | `null` | Fired when the embedded viewer signals `VIEWER_READY`. |
| `onDocumentLoaded` | `ValueChanged<DocumentLoadedInfo>?` | `null` | Provides `totalPages` (`int`), `title` (`String?`), `filename` (`String?`). |
| `onPageChanged` | `ValueChanged<PageChangeInfo>?` | `null` | Provides `currentPage` (`int`), `totalPages` (`int`). |
| `onError` | `ValueChanged<DocumentErrorInfo>?` | `null` | Provides `code` (`String`), `message` (`String`). |
| `onShare` | `ValueChanged<ShareDocumentInfo>?` | `null` | Fired when user taps **Share Document** (`url`, `title`, `filename`). |
| `onOpenWith` | `ValueChanged<OpenWithInfo>?` | `null` | Fired when user taps **Open With External App** (`url`, `filename`, `mimeType`, `hasLocalData`). |

### `DocViewController` Methods
- `Future<void> goToPage(int pageNumber)`
- `Future<void> setZoom(double zoom)` (e.g., `1.0` = 100%, `1.5` = 150%)
- `Future<void> setTheme(DocViewTheme theme)`
- `Future<void> sendInbound(String type, Map<String, dynamic> payload)`

> **Note:** `DocViewController` attaches to `WebViewController` on mobile (`docview_mobile.dart`). On Flutter Web (`docview_web.dart`), `HtmlElementView` renders the viewer iframe pointed at `http://localhost:3000`.

---

## 5. Complete Integration Example

```dart
import 'package:flutter/material.dart';
import 'package:docview_flutter/docview_flutter.dart';

class DocumentReaderScreen extends StatefulWidget {
  final String? documentUrl;
  final dynamic localFile; // dart:io File on mobile, null on web
  final String? title;

  const DocumentReaderScreen({
    super.key,
    this.documentUrl,
    this.localFile,
    this.title,
  });

  @override
  State<DocumentReaderScreen> createState() => _DocumentReaderScreenState();
}

class _DocumentReaderScreenState extends State<DocumentReaderScreen> {
  final DocViewController _controller = DocViewController();
  int _currentPage = 1;
  int _totalPages = 1;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title ?? 'Document'),
        actions: [
          Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text('$_currentPage / $_totalPages'),
            ),
          ),
        ],
      ),
      body: DocView(
        source: widget.documentUrl,
        file: widget.localFile,
        filename: widget.title,
        controller: _controller,
        theme: DocViewTheme.dark,
        allowDownload: true,
        onDocumentLoaded: (info) {
          setState(() {
            _totalPages = info.totalPages;
          });
        },
        onPageChanged: (info) {
          setState(() {
            _currentPage = info.currentPage;
            _totalPages = info.totalPages;
          });
        },
        onShare: (info) {
          // Recommended on mobile: pass info.url or localFile to share_plus
          debugPrint('DocView Share: url=${info.url}, title=${info.title}');
        },
        onOpenWith: (info) {
          // Recommended on mobile: open localFile with open_filex or info.url with url_launcher
          debugPrint('DocView OpenWith: url=${info.url}, filename=${info.filename}');
        },
        onError: (err) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Error loading document: ${err.message}')),
          );
        },
      ),
    );
  }
}
```

---

## 6. Important Implementation Notes for the Host App Agent

1. **Host-Controlled File Selection:** The embedded viewer has `showEmptyState: false` and `embedded: true`. Do **not** expect an internal file picker inside `DocView`; your Flutter app should own file/URL selection (`file_picker`, network list, etc.) and pass `source`, `file`, or `bytes` into `DocView`.
2. **Share & Open With on Mobile:** When running inside a native Android/iOS app, the viewer emits `onShare` and `onOpenWith` callbacks over the bridge. Wire those callbacks in the host Flutter app to native packages (such as `share_plus` for sharing and `open_filex` / `url_launcher` for opening in external PDF apps) for full native OS behavior.
3. **Web vs Mobile Architecture:**
   - **Flutter Web (`dart.library.html`):** Renders an `HtmlElementView` `<iframe>` pointing to `http://localhost:3000` with `allow="fullscreen; web-share; clipboard-write"`. Pass a `source` URL (remote `https://` or local HTTP URL).
   - **Flutter Mobile (Android/iOS):** Renders a `WebViewWidget` loading `packages/docview_flutter/assets/viewer/index.html`. Local `File` or `Uint8List` inputs are automatically served over an ephemeral `127.0.0.1` HTTP server with `206 Partial Content` Range support.

---

## 7. Local Testing Workflow

### Testing on Flutter Web (Chrome)
1. Start the DocView viewer dev server on port `3000`:
   ```powershell
   cd "D:\Web Development\Projects\DocView"
   pnpm --filter @docview/viewer dev
   ```
2. Run the external Flutter app on Chrome:
   ```powershell
   cd "<path-to-external-flutter-app>"
   flutter run -d chrome
   ```

### Testing on Android Emulator / Device
1. Ensure `AndroidManifest.xml` has `INTERNET` permission and `android:usesCleartextTraffic="true"`.
2. Run:
   ```powershell
   cd "<path-to-external-flutter-app>"
   flutter run -d android
   ```
3. *(Optional)* If you need the latest unbundled `apps/viewer` dev changes on Android before re-exporting `packages/flutter-sdk/assets/viewer/index.html`, run `pnpm --filter @docview/viewer dev` on the host machine and either use `http://10.0.2.2:3000` (Android Emulator) or forward port `3000` via `adb reverse tcp:3000 tcp:3000` (physical device).
