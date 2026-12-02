import 'package:flutter/material.dart';
import 'models.dart';
import 'docview_controller.dart';
import 'view/docview_platform_view.dart';

class DocView extends StatelessWidget {
  /// Remote document URL
  final String? source;

  /// Local device file (rendered offline without uploading)
  final dynamic file;

  /// Raw document bytes
  final dynamic bytes;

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

  /// Show back button in viewer navbar
  final bool showBackButton;

  /// Optional controller for programmatic manipulation
  final DocViewController? controller;

  // Callbacks
  final ValueChanged<DocumentLoadedInfo>? onDocumentLoaded;
  final ValueChanged<PageChangeInfo>? onPageChanged;
  final ValueChanged<DocumentErrorInfo>? onError;
  final ValueChanged<ShareDocumentInfo>? onShare;
  final ValueChanged<OpenWithInfo>? onOpenWith;
  final VoidCallback? onBack;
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
    this.showBackButton = true,
    this.controller,
    this.onDocumentLoaded,
    this.onPageChanged,
    this.onError,
    this.onShare,
    this.onOpenWith,
    this.onBack,
    this.onReady,
  }) : assert(
          source != null || file != null || bytes != null,
          'Either source (URL), file, or bytes must be provided to DocView',
        ),
        super(key: key);

  @override
  Widget build(BuildContext context) {
    return buildPlatformDocView(
      key: key,
      source: source,
      file: file,
      bytes: bytes,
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
}
