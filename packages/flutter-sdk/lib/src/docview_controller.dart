import 'dart:convert';
import 'package:webview_flutter/webview_flutter.dart';
import 'models.dart';

class DocViewController {
  WebViewController? _webViewController;

  void attach(WebViewController controller) {
    _webViewController = controller;
  }

  void detach() {
    _webViewController = null;
  }

  /// Navigate to a specific page
  Future<void> goToPage(int pageNumber) async {
    await sendInbound('GO_TO_PAGE', {'pageNumber': pageNumber});
  }

  /// Set zoom level (e.g. 1.0 = 100%, 1.5 = 150%)
  Future<void> setZoom(double zoom) async {
    await sendInbound('SET_ZOOM', {'zoom': zoom});
  }

  /// Change theme dynamically
  Future<void> setTheme(DocViewTheme theme) async {
    final themeStr = theme == DocViewTheme.light
        ? 'light'
        : theme == DocViewTheme.dark
            ? 'dark'
            : 'system';
    await sendInbound('SET_THEME', {'theme': themeStr});
  }

  /// Dispatch generic bridge message
  Future<void> sendInbound(String type, Map<String, dynamic> payload) async {
    if (_webViewController == null) return;
    final jsonStr = jsonEncode({
      'type': type,
      'payload': payload,
    });
    final script = 'window.__docview_dispatchInbound__ && window.__docview_dispatchInbound__($jsonStr);';
    await _webViewController!.runJavaScript(script);
  }
}
