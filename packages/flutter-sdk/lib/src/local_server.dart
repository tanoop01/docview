import 'dart:io';
import 'dart:typed_data';

class LocalDocumentServer {
  HttpServer? _server;
  File? _activeFile;
  Uint8List? _activeBytes;
  String _filename = 'document.pdf';

  int get port => _server?.port ?? 0;
  String get url => 'http://127.0.0.1:$port/document';

  /// Start ephemeral loopback server on a randomized port
  Future<void> start({File? file, Uint8List? bytes, String? filename}) async {
    _activeFile = file;
    _activeBytes = bytes;
    if (filename != null) _filename = filename;

    // Bind strictly to loopback 127.0.0.1 for security
    _server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);

    _server!.listen((HttpRequest request) async {
      // CORS headers allowing WebView access
      request.response.headers.add('Access-Control-Allow-Origin', '*');
      request.response.headers.add('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      request.response.headers.add('Access-Control-Allow-Headers', 'Range, Content-Type, Accept');

      if (request.method == 'OPTIONS') {
        request.response.statusCode = HttpStatus.ok;
        await request.response.close();
        return;
      }

      if (request.uri.path != '/document') {
        request.response.statusCode = HttpStatus.notFound;
        await request.response.close();
        return;
      }

      try {
        final totalLength = _activeFile != null
            ? await _activeFile!.length()
            : (_activeBytes?.length ?? 0);

        request.response.headers.contentType = ContentType('application', 'pdf');
        request.response.headers.add('Accept-Ranges', 'bytes');
        request.response.headers.add('Content-Disposition', 'inline; filename="$_filename"');

        final rangeHeader = request.headers.value('range');

        if (rangeHeader != null && rangeHeader.startsWith('bytes=')) {
          // Parse Range: bytes=start-end
          final rangeParts = rangeHeader.substring(6).split('-');
          final start = int.parse(rangeParts[0]);
          final end = rangeParts.length > 1 && rangeParts[1].isNotEmpty
              ? int.parse(rangeParts[1])
              : totalLength - 1;

          final contentLength = (end - start) + 1;
          request.response.statusCode = HttpStatus.partialContent;
          request.response.headers.add('Content-Range', 'bytes $start-$end/$totalLength');
          request.response.headers.contentLength = contentLength;

          if (_activeFile != null) {
            final stream = _activeFile!.openRead(start, end + 1);
            await request.response.addStream(stream);
          } else if (_activeBytes != null) {
            request.response.add(_activeBytes!.sublist(start, end + 1));
          }
        } else {
          // Full content
          request.response.statusCode = HttpStatus.ok;
          request.response.headers.contentLength = totalLength;

          if (_activeFile != null) {
            await request.response.addStream(_activeFile!.openRead());
          } else if (_activeBytes != null) {
            request.response.add(_activeBytes!);
          }
        }
      } catch (err) {
        request.response.statusCode = HttpStatus.internalServerError;
      } finally {
        await request.response.close();
      }
    });
  }

  Future<void> stop() async {
    await _server?.close(force: true);
    _server = null;
    _activeFile = null;
    _activeBytes = null;
  }
}
