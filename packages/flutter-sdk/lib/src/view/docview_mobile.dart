import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../models.dart';
import '../local_server.dart';
import '../docview_controller.dart';

Widget buildPlatformDocView({
  Key? key,
  String? source,
  dynamic file,
  dynamic bytes,
  String? filename,
  required DocViewTheme theme,
  required bool allowDownload,
  required bool allowPrint,
  required int initialPage,
  DocViewController? controller,
  ValueChanged<DocumentLoadedInfo>? onDocumentLoaded,
  ValueChanged<PageChangeInfo>? onPageChanged,
  ValueChanged<DocumentErrorInfo>? onError,
  ValueChanged<ShareDocumentInfo>? onShare,
  ValueChanged<OpenWithInfo>? onOpenWith,
  VoidCallback? onReady,
}) {
  return _MobileDocView(
    key: key,
    source: source,
    file: file,
    bytes: bytes,
    filename: filename,
    theme: theme,
    allowDownload: allowDownload,
    allowPrint: allowPrint,
    initialPage: initialPage,
    controller: controller,
    onDocumentLoaded: onDocumentLoaded,
    onPageChanged: onPageChanged,
    onError: onError,
    onShare: onShare,
    onOpenWith: onOpenWith,
    onReady: onReady,
  );
}

class _MobileDocView extends StatefulWidget {
  final String? source;
  final dynamic file;
  final dynamic bytes;
  final String? filename;
  final DocViewTheme theme;
  final bool allowDownload;
  final bool allowPrint;
  final int initialPage;
  final DocViewController? controller;
  final ValueChanged<DocumentLoadedInfo>? onDocumentLoaded;
  final ValueChanged<PageChangeInfo>? onPageChanged;
  final ValueChanged<DocumentErrorInfo>? onError;
  final ValueChanged<ShareDocumentInfo>? onShare;
  final ValueChanged<OpenWithInfo>? onOpenWith;
  final VoidCallback? onReady;

  const _MobileDocView({
    Key? key,
    this.source,
    this.file,
    this.bytes,
    this.filename,
    required this.theme,
    required this.allowDownload,
    required this.allowPrint,
    required this.initialPage,
    this.controller,
    this.onDocumentLoaded,
    this.onPageChanged,
    this.onError,
    this.onShare,
    this.onOpenWith,
    this.onReady,
  }) : super(key: key);

  @override
  State<_MobileDocView> createState() => _MobileDocViewState();
}

class _MobileDocViewState extends State<_MobileDocView> {
  late final WebViewController _webViewController;
  LocalDocumentServer? _localServer;

  @override
  void initState() {
    super.initState();
    _initializeWebView();
  }

  void _initializeWebView() {
    _webViewController = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(
        widget.theme == DocViewTheme.light ? Colors.white : const Color(0xFF1E1E1E),
      )
      ..addJavaScriptChannel(
        'DocViewChannel',
        onMessageReceived: (JavaScriptMessage message) {
          _handleInboundMessage(message.message);
        },
      );

    widget.controller?.attach(_webViewController);
    _webViewController.loadFlutterAsset('packages/docview_flutter/assets/viewer/index.html');
  }

  Future<void> _handleInboundMessage(String messageStr) async {
    try {
      final Map<String, dynamic> data = jsonDecode(messageStr);
      final type = data['type'] as String?;
      final payload = data['payload'] as Map<String, dynamic>? ?? {};

      switch (type) {
        case 'VIEWER_READY':
          widget.onReady?.call();
          await _sendDocumentToViewer();
          break;

        case 'DOCUMENT_LOADED':
          widget.onDocumentLoaded?.call(DocumentLoadedInfo.fromJson(payload));
          break;

        case 'PAGE_CHANGED':
          widget.onPageChanged?.call(PageChangeInfo.fromJson(payload));
          break;

        case 'DOCUMENT_ERROR':
          widget.onError?.call(DocumentErrorInfo.fromJson(payload));
          break;

        case 'SHARE_DOCUMENT':
          widget.onShare?.call(ShareDocumentInfo.fromJson(payload));
          break;

        case 'OPEN_WITH':
          widget.onOpenWith?.call(OpenWithInfo.fromJson(payload));
          break;
      }
    } catch (e) {
      debugPrint('[DocView Flutter Mobile Bridge] Error parsing message: $e');
    }
  }

  Future<void> _sendDocumentToViewer() async {
    String? targetUrl;
    String filename = widget.filename ?? 'document.pdf';

    if (widget.file != null || widget.bytes != null) {
      _localServer = LocalDocumentServer();
      await _localServer!.start(
        file: widget.file is File ? widget.file as File : null,
        bytes: widget.bytes is Uint8List ? widget.bytes as Uint8List : null,
        filename: filename,
      );
      targetUrl = _localServer!.url;
    } else if (widget.source != null) {
      targetUrl = widget.source!;
    }

    if (targetUrl == null) return;

    final themeStr = widget.theme == DocViewTheme.light
        ? 'light'
        : widget.theme == DocViewTheme.dark
            ? 'dark'
            : 'system';

    final openMsg = jsonEncode({
      'type': 'OPEN_DOCUMENT',
      'payload': {
        'source': {
          'type': 'url',
          'url': targetUrl,
          'filename': filename,
        },
        'config': {
          'theme': themeStr,
          'allowDownload': widget.allowDownload,
          'allowPrint': widget.allowPrint,
          'initialPage': widget.initialPage,
        },
      },
    });

    await _webViewController.runJavaScript('window.__docview_dispatchInbound__($openMsg);');
  }

  @override
  void dispose() {
    widget.controller?.detach();
    _localServer?.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return WebViewWidget(controller: _webViewController);
  }
}
