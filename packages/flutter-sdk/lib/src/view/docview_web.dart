import 'dart:convert';
import 'dart:js_interop';
import 'dart:typed_data';
import 'package:web/web.dart' as web;
import 'dart:ui_web' as ui_web;
import 'package:flutter/material.dart';
import '../models.dart';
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
  bool showBackButton = true,
  DocViewController? controller,
  ValueChanged<DocumentLoadedInfo>? onDocumentLoaded,
  ValueChanged<PageChangeInfo>? onPageChanged,
  ValueChanged<DocumentErrorInfo>? onError,
  ValueChanged<ShareDocumentInfo>? onShare,
  ValueChanged<OpenWithInfo>? onOpenWith,
  VoidCallback? onBack,
  VoidCallback? onReady,
}) {
  return _WebDocView(
    key: key,
    source: source,
    bytes: bytes is Uint8List ? bytes : null,
    filename: filename,
    theme: theme,
    allowDownload: allowDownload,
    allowPrint: allowPrint,
    initialPage: initialPage,
    showBackButton: showBackButton,
    controller: controller,
    onDocumentLoaded: onDocumentLoaded,
    onPageChanged: onPageChanged,
    onError: onError,
    onShare: onShare,
    onOpenWith: onOpenWith,
    onBack: onBack,
    onReady: onReady,
  );
}

class _WebDocView extends StatefulWidget {
  final String? source;
  final Uint8List? bytes;
  final String? filename;
  final DocViewTheme theme;
  final bool allowDownload;
  final bool allowPrint;
  final int initialPage;
  final bool showBackButton;
  final DocViewController? controller;
  final ValueChanged<DocumentLoadedInfo>? onDocumentLoaded;
  final ValueChanged<PageChangeInfo>? onPageChanged;
  final ValueChanged<DocumentErrorInfo>? onError;
  final ValueChanged<ShareDocumentInfo>? onShare;
  final ValueChanged<OpenWithInfo>? onOpenWith;
  final VoidCallback? onBack;
  final VoidCallback? onReady;

  const _WebDocView({
    Key? key,
    this.source,
    this.bytes,
    this.filename,
    required this.theme,
    required this.allowDownload,
    required this.allowPrint,
    required this.initialPage,
    this.showBackButton = true,
    this.controller,
    this.onDocumentLoaded,
    this.onPageChanged,
    this.onError,
    this.onShare,
    this.onOpenWith,
    this.onBack,
    this.onReady,
  }) : super(key: key);

  @override
  State<_WebDocView> createState() => _WebDocViewState();
}

class _WebDocViewState extends State<_WebDocView> {
  final String _viewType = 'docview-web-iframe-${UniqueKey().toString()}';
  late final web.HTMLIFrameElement _iframeElement;
  late final JSFunction _messageListener;

  @override
  void initState() {
    super.initState();

    final themeStr = widget.theme == DocViewTheme.light ? 'light' : 'dark';
    final viewerBase = 'https://docview-nu.vercel.app';

    final queryParams = <String, String>{
      'theme': themeStr,
      'embedded': 'true',
      'showEmptyState': 'false',
      'allowDownload': widget.allowDownload.toString(),
      'allowPrint': widget.allowPrint.toString(),
      'showBackButton': widget.showBackButton.toString(),
    };

    if (widget.bytes == null && widget.source != null && widget.source!.isNotEmpty) {
      queryParams['url'] = widget.source!;
    }

    final params = Uri(queryParameters: queryParams).query;

    _iframeElement = web.HTMLIFrameElement()
      ..src = '$viewerBase?$params'
      ..style.border = 'none'
      ..style.width = '100%'
      ..style.height = '100%'
      ..allow = 'fullscreen; web-share; clipboard-write';

    ui_web.platformViewRegistry.registerViewFactory(
      _viewType,
      (int viewId) => _iframeElement,
    );

    _messageListener = (web.MessageEvent event) {
      try {
        final dataRaw = event.data;
        dynamic data;
        if (dataRaw.isA<JSString>()) {
          data = jsonDecode((dataRaw as JSString).toDart);
        } else if (dataRaw != null) {
          data = dataRaw.dartify();
        }
        if (data is Map) {
          final type = data['type'];
          final rawPayload = data['payload'];
          final payload = rawPayload is Map
              ? Map<String, dynamic>.from(rawPayload)
              : <String, dynamic>{};

          if (type == 'VIEWER_READY') {
            widget.onReady?.call();
            if (widget.bytes != null) {
              _sendLocalBytesToIframe(themeStr);
            }
          } else if (type == 'DOCUMENT_LOADED') {
            widget.onDocumentLoaded?.call(DocumentLoadedInfo.fromJson(payload));
          } else if (type == 'PAGE_CHANGED') {
            widget.onPageChanged?.call(PageChangeInfo.fromJson(payload));
          } else if (type == 'DOCUMENT_ERROR') {
            widget.onError?.call(DocumentErrorInfo.fromJson(payload));
          } else if (type == 'SHARE_DOCUMENT') {
            widget.onShare?.call(ShareDocumentInfo.fromJson(payload));
          } else if (type == 'OPEN_WITH') {
            widget.onOpenWith?.call(OpenWithInfo.fromJson(payload));
          } else if (type == 'NAVIGATE_BACK') {
            if (widget.onBack != null) {
              widget.onBack!.call();
            } else if (mounted) {
              Navigator.of(context).maybePop();
            }
          }
        }
      } catch (_) {}
    }.toJS;

    web.window.addEventListener('message', _messageListener);
  }

  void _sendLocalBytesToIframe(String themeStr) {
    final bytes = widget.bytes;
    if (bytes == null) return;
    final msg = jsonEncode({
      'type': 'OPEN_DOCUMENT',
      'payload': {
        'source': {
          'type': 'local_bytes',
          'data': base64Encode(bytes),
          'filename': widget.filename ?? 'document.pdf',
          'mimeType': 'application/pdf',
        },
        'config': {
          'theme': themeStr,
          'initialPage': widget.initialPage,
          'allowDownload': widget.allowDownload,
          'allowPrint': widget.allowPrint,
          'embedded': true,
          'showEmptyState': false,
        },
      },
    });
    _iframeElement.contentWindow?.postMessage(msg.toJS, '*'.toJS);
  }

  @override
  void dispose() {
    web.window.removeEventListener('message', _messageListener);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return HtmlElementView(viewType: _viewType);
  }
}
