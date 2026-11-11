import 'dart:io';
import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:docview_flutter/docview_flutter.dart';

void main() {
  group('DocView Flutter Models', () {
    test('parses DocumentLoadedInfo from JSON', () {
      final json = {'totalPages': 42, 'title': 'Test Doc', 'filename': 'sample.pdf'};
      final info = DocumentLoadedInfo.fromJson(json);

      expect(info.totalPages, equals(42));
      expect(info.title, equals('Test Doc'));
      expect(info.filename, equals('sample.pdf'));
    });

    test('parses DocumentErrorInfo from JSON', () {
      final json = {'code': 'NOT_FOUND', 'message': 'File missing'};
      final error = DocumentErrorInfo.fromJson(json);

      expect(error.code, equals('NOT_FOUND'));
      expect(error.message, equals('File missing'));
    });
  });

  group('LocalDocumentServer Range Request Tests', () {
    test('serves bytes with HTTP 206 Partial Content', () async {
      final server = LocalDocumentServer();
      final sampleBytes = Uint8List.fromList(List.generate(100, (i) => i));

      await server.start(bytes: sampleBytes, filename: 'test.pdf');
      expect(server.port, greaterThan(0));

      // Make HTTP request with Range: bytes=0-9
      final client = HttpClient();
      final req = await client.getUrl(Uri.parse(server.url));
      req.headers.add('Range', 'bytes=0-9');
      final res = await req.close();

      expect(res.statusCode, equals(HttpStatus.partialContent));
      expect(res.contentLength, equals(10));
      expect(res.headers.value('Content-Range'), equals('bytes 0-9/100'));

      final receivedBytes = <int>[];
      await for (final chunk in res) {
        receivedBytes.addAll(chunk);
      }
      expect(receivedBytes.length, equals(10));
      expect(receivedBytes, equals(sampleBytes.sublist(0, 10)));

      await server.stop();
      client.close();
    });
  });
}
