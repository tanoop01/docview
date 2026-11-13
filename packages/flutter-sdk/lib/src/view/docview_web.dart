import 'dart:convert';
import 'dart:js_interop';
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
  DocViewController? controller,
  ValueChanged<DocumentLoadedInfo>? onDocumentLoaded,
  ValueChanged<PageChangeInfo>? onPageChanged,
  ValueChanged<DocumentErrorInfo>? onError,
  VoidCallback? onReady,
}) {
  return _WebDocView(
    key: key,
    source: source,
    theme: theme,
    allowDownload: allowDownload,
    allowPrint: allowPrint,
    initialPage: initialPage,
    controller: controller,
    onDocumentLoaded: onDocumentLoaded,
    onPageChanged: onPageChanged,
    onError: onError,
    onReady: onReady,
  );
}

class _WebDocView extends StatefulWidget {
  final String? source;
  final DocViewTheme theme;
  final bool allowDownload;
  final bool allowPrint;
  final int initialPage;
  final DocViewController? controller;
  final ValueChanged<DocumentLoadedInfo>? onDocumentLoaded;
  final ValueChanged<PageChangeInfo>? onPageChanged;
  final ValueChanged<DocumentErrorInfo>? onError;
  final VoidCallback? onReady;

  const _WebDocView({
    Key? key,
    this.source,
    required this.theme,
    required this.allowDownload,
    required this.allowPrint,
    required this.initialPage,
    this.controller,
    this.onDocumentLoaded,
    this.onPageChanged,
    this.onError,
    this.onReady,
  }) : super(key: key);

  @override
  State<_WebDocView> createState() => _WebDocViewState();
}

class _WebDocViewState extends State<_WebDocView> {
  final String _viewType = 'docview-web-iframe-${UniqueKey().toString()}';
  late final web.HTMLIFrameElement _iframeElement;

  @override
  void initState() {
    super.initState();

    final themeStr = widget.theme == DocViewTheme.light ? 'light' : 'dark';
    final targetUrl = widget.source ??
        'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf';

    final viewerBase = 'http://localhost:3000';
    final params = Uri(queryParameters: {
      'url': targetUrl,
      'theme': themeStr,
      'embedded': 'true',
      'showEmptyState': 'false',
      'allowDownload': widget.allowDownload.toString(),
      'allowPrint': widget.allowPrint.toString(),
    }).query;

    _iframeElement = web.HTMLIFrameElement()
      ..src = '$viewerBase?$params'
      ..style.border = 'none'
      ..style.width = '100%'
      ..style.height = '100%'
      ..allow = 'fullscreen';

    ui_web.platformViewRegistry.registerViewFactory(
      _viewType,
      (int viewId) => _iframeElement,
    );

    web.window.addEventListener(
      'message',
      (web.MessageEvent event) {
        try {
          final dataRaw = event.data;
          String? jsonStr;
          if (dataRaw.isA<JSString>()) {
            jsonStr = (dataRaw as JSString).toDart;
          }
          if (jsonStr != null) {
            final data = jsonDecode(jsonStr);
            if (data is Map) {
              final type = data['type'];
              final payload = data['payload'] as Map<String, dynamic>? ?? {};

              if (type == 'VIEWER_READY') {
                widget.onReady?.call();
              } else if (type == 'DOCUMENT_LOADED') {
                widget.onDocumentLoaded?.call(DocumentLoadedInfo.fromJson(payload));
              } else if (type == 'PAGE_CHANGED') {
                widget.onPageChanged?.call(PageChangeInfo.fromJson(payload));
              } else if (type == 'DOCUMENT_ERROR') {
                widget.onError?.call(DocumentErrorInfo.fromJson(payload));
              }
            }
          }
        } catch (_) {}
      }.toJS,
    );
  }

  @override
  Widget build(BuildContext context) {
    return HtmlElementView(viewType: _viewType);
  }
}
