# DocView Flutter SDK Integration Guide
`docview_flutter`

The `docview_flutter` package provides reusable document viewing for Android and iOS applications with zero-network offline rendering and memory-efficient HTTP Range streaming.

---

## 1. Installation

Add `docview_flutter` to your `pubspec.yaml`:

```yaml
dependencies:
  flutter:
    sdk: flutter
  docview_flutter: ^1.0.0
```

Run:
```bash
flutter pub get
```

---

## 2. Platform Requirements

### Android
In `android/app/src/main/AndroidManifest.xml`:
```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- Required for remote document loading and loopback streaming -->
    <uses-permission android:name="android.permission.INTERNET"/>
    
    <application
        android:usesCleartextTraffic="true"
        ...>
    </application>
</manifest>
```

### iOS
In `ios/Runner/Info.plist`:
```xml
<key>NSAppTransportSecurity</key>
<dict>
    <!-- Allows localhost loopback HTTP server for local PDF streaming -->
    <key>NSAllowsLocalNetworking</key>
    <true/>
</dict>
```

---

## 3. Usage Examples

### A. Local File Viewing (Offline & Private)
Documents are loaded directly from device storage without server uploads:

```dart
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:docview_flutter/docview_flutter.dart';

class LocalPdfScreen extends StatelessWidget {
  final File pdfFile;
  const LocalPdfScreen({Key? key, required this.pdfFile}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Local Document')),
      body: DocView(
        file: pdfFile,
        theme: DocViewTheme.dark,
        allowDownload: false,
        onDocumentLoaded: (info) {
          print('Loaded ${info.totalPages} pages');
        },
        onPageChanged: (info) {
          print('Viewing page: ${info.currentPage}');
        },
      ),
    );
  }
}
```

### B. Remote Cloud Documents
Streams documents directly from Amazon S3, Cloudflare R2, Firebase, or Supabase:

```dart
DocView(
  source: 'https://storage.example.com/company-handbook.pdf',
  theme: DocViewTheme.light,
  initialPage: 5,
  onError: (error) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Failed to load: ${error.message}')),
    );
  },
)
```

### C. Programmatic Controller
Control zooming and navigation from Flutter widgets:

```dart
final DocViewController controller = DocViewController();

// Navigate
controller.goToPage(12);

// Zoom
controller.setZoom(1.5);

// Change theme
controller.setTheme(DocViewTheme.dark);
```

---

## 4. Architecture: Loopback HTTP Streaming

Large PDF files (e.g. 50 MB manuals) are never converted to Base64 strings. Instead, `docview_flutter` launches an ephemeral Dart `HttpServer` bound to `127.0.0.1` on a random port.

The embedded PDF engine fetches byte chunks as needed using standard `206 Partial Content` HTTP Range requests, keeping mobile RAM footprint minimal.
