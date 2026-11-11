import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'models.dart';
import 'local_server.dart';
import 'docview_controller.dart';

class DocView extends StatefulWidget {
  /// Remote document URL
  final String? source;

  /// Local device file (rendered offline without uploading)
  final File? file;

  /// Raw document bytes
  final Uint8List? bytes;

  /// Optional filename override
  final String? filename;

  /// Reading theme
  final DocViewTheme theme;

  /// Allow downloading
  final bool allowDownload;

  /// Allow printing
  final bool allowPrint;

  /// Initial page
  final int initialPage;

  /// Optional controller for programmatic manipulation
  final DocViewController? controller;

  // Callbacks
  final ValueChanged<DocumentLoadedInfo>? onDocumentLoaded;
  final ValueChanged<PageChangeInfo>? onPageChanged;
  final ValueChanged<DocumentErrorInfo>? onError;
  final VoidCallback? onReady;

  const DocView({
    Key? key,
    this.source,
    this.file,
    this.bytes,
    this.filename,
    this.theme = DocViewTheme.dark,
    this.allowDownload = true,
    this.allowPrint = true,
    this.initialPage = 1,
    this.controller,
    this.onDocumentLoaded,
    this.onPageChanged,
    this.onError,
    this.onReady,
  })  : assert(
          source != null || file != null || bytes != null,
          'Either source (URL), file, or bytes must be provided to DocView',
        ),
        super(key: key);

  @override
  State<DocView> createState() => _DocViewState();
}

class _DocViewState extends State<DocView> {
  late final WebViewController _webViewController;
  LocalDocumentServer? _localServer;
  bool _isViewerReady = false;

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

    // Load bundled local assets
    _webViewController.loadFlutterAsset('packages/docview_flutter/assets/viewer/index.html');
  }

  Future<void> _handleInboundMessage(String messageStr) async {
    try {
      final Map<String, dynamic> data = jsonDecode(messageStr);
      final type = data['type'] as String?;
      final payload = data['payload'] as Map<String, dynamic>? ?? {};

      switch (type) {
        case 'VIEWER_READY':
          _isViewerReady = true;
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
      }
    } catch (e) {
      debugPrint('[DocView Flutter Bridge] Error parsing message: $e');
    }
  }

  Future<void> _sendDocumentToViewer() async {
    String? targetUrl;

    if (widget.file != null || widget.bytes != null) {
      // Start local loopback server with HTTP Range requests
      _localServer = LocalDocumentServer();
      await _localServer!.start(
        file: widget.file,
        bytes: widget.bytes,
        filename: widget.filename ?? widget.file?.path.split(Platform.pathSeparator).last,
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
          'filename': widget.filename ?? (widget.file?.path.split(Platform.pathSeparator).last ?? 'document.pdf'),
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
