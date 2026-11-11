import 'package:flutter/material.dart';
import 'package:docview_flutter/docview_flutter.dart';

void main() {
  runApp(const DocViewDemoApp());
}

class DocViewDemoApp extends StatelessWidget {
  const DocViewDemoApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'DocView Flutter Demo',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF121212),
        primaryColor: Colors.blueAccent,
      ),
      home: const DocViewDemoScreen(),
    );
  }
}

class DocViewDemoScreen extends StatefulWidget {
  const DocViewDemoScreen({Key? key}) : super(key: key);

  @override
  State<DocViewDemoScreen> createState() => _DocViewDemoScreenState();
}

class _DocViewDemoScreenState extends State<DocViewDemoScreen> {
  final DocViewController _controller = DocViewController();
  int _currentPage = 1;
  int _totalPages = 1;
  String _status = 'Initializing';

  // Sample remote PDF
  final String _sampleRemoteUrl =
      'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('DocView Flutter Demo', style: TextStyle(fontSize: 16)),
        backgroundColor: const Color(0xFF1E1E1E),
        elevation: 2,
        actions: [
          IconButton(
            icon: const Icon(Icons.zoom_out, size: 20),
            tooltip: 'Zoom Out',
            onPressed: () => _controller.setZoom(0.8),
          ),
          IconButton(
            icon: const Icon(Icons.zoom_in, size: 20),
            tooltip: 'Zoom In',
            onPressed: () => _controller.setZoom(1.4),
          ),
          IconButton(
            icon: const Icon(Icons.brightness_6, size: 20),
            tooltip: 'Toggle Theme',
            onPressed: () => _controller.setTheme(DocViewTheme.light),
          ),
        ],
      ),
      body: Column(
        children: [
          // Subheader info bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            color: const Color(0xFF252526),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Status: $_status',
                  style: const TextStyle(fontSize: 12, color: Colors.grey),
                ),
                Text(
                  'Page $_currentPage of $_totalPages',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                ),
              ],
            ),
          ),

          // Universal DocView Widget
          Expanded(
            child: DocView(
              controller: _controller,
              source: _sampleRemoteUrl,
              theme: DocViewTheme.dark,
              allowDownload: true,
              allowPrint: true,
              onReady: () {
                setState(() => _status = 'Viewer Ready');
              },
              onDocumentLoaded: (info) {
                setState(() {
                  _totalPages = info.totalPages;
                  _status = 'Loaded: ${info.filename ?? "Document"}';
                });
              },
              onPageChanged: (info) {
                setState(() {
                  _currentPage = info.currentPage;
                  _totalPages = info.totalPages;
                });
              },
              onError: (error) {
                setState(() => _status = 'Error: ${error.message}');
              },
            ),
          ),
        ],
      ),
    );
  }
}
