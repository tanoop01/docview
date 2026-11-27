enum DocViewTheme {
  light,
  dark,
  system,
}

class DocumentLoadedInfo {
  final int totalPages;
  final String? title;
  final String? filename;

  DocumentLoadedInfo({
    required this.totalPages,
    this.title,
    this.filename,
  });

  factory DocumentLoadedInfo.fromJson(Map<String, dynamic> json) {
    return DocumentLoadedInfo(
      totalPages: json['totalPages'] as int? ?? 1,
      title: json['title'] as String?,
      filename: json['filename'] as String?,
    );
  }
}

class DocumentErrorInfo {
  final String code;
  final String message;

  DocumentErrorInfo({
    required this.code,
    required this.message,
  });

  factory DocumentErrorInfo.fromJson(Map<String, dynamic> json) {
    return DocumentErrorInfo(
      code: json['code'] as String? ?? 'UNKNOWN',
      message: json['message'] as String? ?? 'An error occurred while loading document',
    );
  }

  @override
  String toString() => 'DocumentErrorInfo(code: $code, message: $message)';
}

class PageChangeInfo {
  final int currentPage;
  final int totalPages;

  PageChangeInfo({
    required this.currentPage,
    required this.totalPages,
  });

  factory PageChangeInfo.fromJson(Map<String, dynamic> json) {
    return PageChangeInfo(
      currentPage: json['currentPage'] as int? ?? 1,
      totalPages: json['totalPages'] as int? ?? 1,
    );
  }
}

class ShareDocumentInfo {
  final String? url;
  final String? title;
  final String? filename;

  ShareDocumentInfo({this.url, this.title, this.filename});

  factory ShareDocumentInfo.fromJson(Map<String, dynamic> json) {
    return ShareDocumentInfo(
      url: json['url'] as String?,
      title: json['title'] as String?,
      filename: json['filename'] as String?,
    );
  }
}

class OpenWithInfo {
  final String? url;
  final String? filename;
  final String? mimeType;
  final bool hasLocalData;

  OpenWithInfo({
    this.url,
    this.filename,
    this.mimeType,
    this.hasLocalData = false,
  });

  factory OpenWithInfo.fromJson(Map<String, dynamic> json) {
    return OpenWithInfo(
      url: json['url'] as String?,
      filename: json['filename'] as String?,
      mimeType: json['mimeType'] as String?,
      hasLocalData: json['hasLocalData'] as bool? ?? false,
    );
  }
}
