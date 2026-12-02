# DocView Deployed Integration Checklist (Flutter Mobile & Web)

Use this checklist to update your `docview_flutter` SDK and external Flutter app to connect to your live deployed **DocView** (`apps/viewer`) URL.

Replace `https://YOUR-DEPLOYED-VIEWER-URL` below with your live Vercel URL.

---

## 1. Update `docview_flutter` SDK URLs

### A. Flutter Web (`packages/flutter-sdk/lib/src/view/docview_web.dart`)
- **Current state:** Line 82 hardcodes `final viewerBase = 'http://localhost:3000';`.
- **Required change:** Replace `'http://localhost:3000'` with `'https://YOUR-DEPLOYED-VIEWER-URL'` (or pass a `hostedUrl` parameter from `DocView`).

### B. Flutter Mobile (`packages/flutter-sdk/lib/src/view/docview_mobile.dart`)
- **Current state:** Line 104 loads `packages/docview_flutter/assets/viewer/index.html` (an older static HTML stub that does **not** include the latest `apps/viewer` features like auto-hide navbar, sepia/dimmer, pinch/double-tap zoom, or the 3-dot menu).
- **Required change (to use your deployed viewer on mobile):**
  Replace `_webViewController.loadFlutterAsset(...)` in `_initializeWebView()` with:
  ```dart
  _webViewController.loadRequest(
    Uri.parse('https://YOUR-DEPLOYED-VIEWER-URL?embedded=true&showEmptyState=false'),
  );
  ```

---

## 2. Mobile Local File (`File` / `Uint8List`) Mixed-Content Check

- **Why this matters:** `docview_mobile.dart` currently serves local `File` / `Uint8List` PDFs over `http://127.0.0.1:<port>` (`LocalDocumentServer`).
- **The issue with HTTPS:** Once `WebViewController` loads `https://YOUR-DEPLOYED-VIEWER-URL`, Android WebView and iOS WKWebView will block `fetch('http://127.0.0.1:...')` as **HTTP Mixed Content** inside an HTTPS page.
- **How to handle it:**
  - **If your app only opens remote `https://` PDF URLs:** No change needed — HTTPS-to-HTTPS works out of the box.
  - **If your app opens local device `File` / `Uint8List` PDFs:** Update `_sendDocumentToViewer()` in `docview_mobile.dart` to send `type: 'local_bytes'` with base64/byte data over `window.__docview_dispatchInbound__` instead of `http://127.0.0.1`, **or** keep the local asset viewer for offline files.

---

## 3. Mobile WebView `NavigationDelegate` Check (for Links & "Open With")

- In `packages/flutter-sdk/lib/src/view/docview_mobile.dart`, `WebViewController` currently has no `NavigationDelegate`.
- If the viewer triggers an external link or Android `intent://` URI (for **Open With External App**), add a `NavigationDelegate` so non-viewer URLs / `intent://` schemes don't fail inside the WebView, **and** wire `onOpenWith` / `onShare` in your Flutter app (see Step 5).

---

## 4. External Flutter App Platform Checks

### Android (`android/app/src/main/AndroidManifest.xml`)
Ensure internet permission is present:
```xml
<uses-permission android:name="android.permission.INTERNET"/>
```
*(Note: `android:usesCleartextTraffic="true"` is no longer required for the viewer itself once using `https://`, unless your app still fetches `http://` PDFs or `127.0.0.1`.)*

### iOS (`ios/Runner/Info.plist`)
No special ATS exception is needed for `https://YOUR-DEPLOYED-VIEWER-URL`. Keep `NSAllowsLocalNetworking: true` only if you still use `127.0.0.1` local loopback streaming.

### Remote PDF CORS Check
- The deployed viewer fetches remote PDFs client-side via PDF.js.
- Ensure whatever storage hosts your PDFs (S3, Cloudflare R2, Firebase Storage, Supabase, your API) returns CORS headers allowing your deployed viewer origin (`Access-Control-Allow-Origin: *` or `https://YOUR-DEPLOYED-VIEWER-URL`).

---

## 5. External Flutter App Widget Integration Checks

In your external Flutter app screen where `DocView` is used:
1. Run `flutter pub get` after updating `packages/flutter-sdk`.
2. Wire `onShare` and `onOpenWith` callbacks on `DocView(...)` to native Flutter plugins (e.g. `share_plus` for sharing, `open_filex` or `url_launcher` for opening in external PDF apps):
   ```dart
   DocView(
     source: pdfUrl, // or file: localFile
     theme: DocViewTheme.dark,
     onShare: (info) {
       // Call Share.share(info.url ?? '') or Share.shareXFiles([...])
     },
     onOpenWith: (info) {
       // Call OpenFilex.open(localPath) or launchUrl(Uri.parse(info.url!), mode: LaunchMode.externalApplication)
     },
     onError: (err) {
       debugPrint('DocView Error [${err.code}]: ${err.message}');
     },
   )
   ```
3. **Final Verification:**
   - Test opening a remote `https://` PDF on Android/iOS/Web.
   - Verify initial page fit, pinch-to-zoom, double-tap zoom, auto-hiding navbar on scroll, Reading Comfort (Sepia + Dimmer), Fullscreen, Share, and Open With.
