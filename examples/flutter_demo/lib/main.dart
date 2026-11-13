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

  final String _sample1 =
      'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf';
  final String _sample2 =
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';

  late String _activeUrl;
  String _activeTitle = 'TraceMonkey Paper';
  DocViewTheme _theme = DocViewTheme.dark;

  @override
  void initState() {
    super.initState();
    _activeUrl = _sample1;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Host Flutter App', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
            Text(
              '$_activeTitle • Page $_currentPage / $_totalPages',
              style: const TextStyle(fontSize: 11, color: Colors.grey),
            ),
          ],
        ),
        backgroundColor: const Color(0xFF1E1E1E),
        elevation: 2,
        actions: [
          // Host Document Switchers
          TextButton.icon(
            onPressed: () {
              setState(() {
                _activeUrl = _sample1;
                _activeTitle = 'Sample 1 (Paper)';
              });
            },
            icon: const Icon(Icons.description, size: 16, color: Colors.blueAccent),
            label: const Text('Doc 1', style: TextStyle(fontSize: 12, color: Colors.white)),
          ),
          TextButton.icon(
            onPressed: () {
              setState(() {
                _activeUrl = _sample2;
                _activeTitle = 'Sample 2 (Dummy)';
              });
            },
            icon: const Icon(Icons.insert_drive_file, size: 16, color: Colors.greenAccent),
            label: const Text('Doc 2', style: TextStyle(fontSize: 12, color: Colors.white)),
          ),
          IconButton(
            icon: const Icon(Icons.zoom_out, size: 20),
            tooltip: 'Zoom Out',
            onPressed: () => _controller.setZoom(0.8),
          ),
          IconButton(
            icon: const Icon(Icons.zoom_in, size: 20),
            tooltip: 'Zoom In',
            onPressed: () => _controller.setZoom(1.3),
          ),
          IconButton(
            icon: const Icon(Icons.brightness_6, size: 20),
            tooltip: 'Toggle Theme',
            onPressed: () {
              final next = _theme == DocViewTheme.dark ? DocViewTheme.light : DocViewTheme.dark;
              setState(() => _theme = next);
              _controller.setTheme(next);
            },
          ),
        ],
      ),
      body: Column(
        children: [
          // Subheader info bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            color: const Color(0xFF252526),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Status: $_status', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                Row(
                  children: [
                    IconButton(
                      icon: const Icon(Icons.arrow_back_ios, size: 14),
                      onPressed: _currentPage > 1 ? () => _controller.goToPage(_currentPage - 1) : null,
                    ),
                    Text('$_currentPage / $_totalPages', style: const TextStyle(fontSize: 12)),
                    IconButton(
                      icon: const Icon(Icons.arrow_forward_ios, size: 14),
                      onPressed: _currentPage < _totalPages ? () => _controller.goToPage(_currentPage + 1) : null,
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Universal DocView Widget (Abstract Document Viewer)
          Expanded(
            child: DocView(
              key: ValueKey(_activeUrl),
              controller: _controller,
              source: _activeUrl,
              theme: _theme,
              allowDownload: true,
              allowPrint: true,
              onReady: () {
                setState(() => _status = 'Viewer Ready');
              },
              onDocumentLoaded: (info) {
                setState(() {
                  _totalPages = info.totalPages;
                  _status = 'Loaded: ${info.filename ?? _activeTitle}';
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
