import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_demo/main.dart';

void main() {
  testWidgets('DocView demo smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const DocViewDemoApp());
    expect(find.text('DocView Flutter Demo'), findsOneWidget);
  });
}
