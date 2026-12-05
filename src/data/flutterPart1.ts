export interface FlutterCodeFile {
  id: string;
  path: string;
  title: string;
  dependencies: string;
  explanationRomanUrdu: string;
  testingRomanUrdu: string;
  code: string;
}

export interface InstallStep {
  stepNumber: string;
  title: string;
  romanUrduGuide: string;
  commands: string[];
}

export const FREE_TIER_LIMITS = [
  {
    service: 'Firebase Authentication',
    freeLimit: 'Unlimited Email/Password aur Google logins (SMS Phone OTP sirf 10/day free, is liye hum Email Auth use kar rahe hain)',
    note: 'Bilkul free Spark Plan par chalti hai.',
  },
  {
    service: 'Cloud Firestore (Database)',
    freeLimit: '50,000 Reads / day · 20,000 Writes / day · 20,000 Deletes / day · 1 GiB Storage',
    note: 'Unlimited free nahi hai; har query par limit(20) lagana zaroori hai taa-ke free quota bacha rahe.',
  },
  {
    service: 'Firebase Storage (Photos / Videos)',
    freeLimit: 'Spark plan par legacy buckets mein 5 GB storage & 1 GB/day download; naye projects mein Storage activate karne ke liye Blaze plan ($0 free tier limits ke sath) maanga ja sakta hai.',
    note: 'Beginner tip: Images upload karne se pehle compress karein taa-ke bandwidth aur storage dono free limit ke andar rahein.',
  },
  {
    service: 'Firebase Cloud Messaging (FCM)',
    freeLimit: '100% Free Push Notifications (unlimited messages)',
    note: 'Android aur iOS dono ke liye muft hai.',
  },
  {
    service: 'WebRTC Audio / Video Calling',
    freeLimit: 'Google STUN server free hai; agar caller aur receiver strict firewall/mobile data par hon to free-tier TURN server (jaise Metered.ca free 50 GB/month ya Oracle Always Free VM par Coturn) chahiye hota hai.',
    note: 'Signaling hum Firestore collections ya lightweight Node.js Socket.IO server (Render/Railway free tier) se karenge.',
  },
];

export const PART_1_INSTALL_STEPS: InstallStep[] = [
  {
    stepNumber: 'Step 1',
    title: 'Flutter SDK Install Karein (Windows / macOS)',
    romanUrduGuide:
      'Sab se pehle Flutter download karke C:\\src\\flutter (Windows) ya ~/development/flutter (Mac) mein extract karein aur System PATH mein flutter\\bin add karein. Phir terminal khol kar yeh check chalayein:',
    commands: [
      'flutter --version',
      'flutter doctor',
    ],
  },
  {
    stepNumber: 'Step 2',
    title: 'Android Studio aur VS Code Setup Karein',
    romanUrduGuide:
      'Android Studio install karein, SDK Manager se Android SDK 34 aur Command-line Tools install karein, aur Android licenses accept karein. VS Code mein "Flutter" aur "Dart" extensions install karein.',
    commands: [
      'flutter doctor --android-licenses',
      'code --install-extension Dart-Code.flutter',
    ],
  },
  {
    stepNumber: 'Step 3',
    title: 'Naya Flutter Project Banayein',
    romanUrduGuide:
      'Apne computer ke kisi clean folder (jaise Desktop ya Projects) mein terminal kholein aur RAHIM ULLAH KHAN app ka project create karein:',
    commands: [
      'flutter create rahim_ullah_khan',
      'cd rahim_ullah_khan',
    ],
  },
  {
    stepNumber: 'Step 4',
    title: 'Firebase Project aur FlutterFire CLI Connect Karein',
    romanUrduGuide:
      'console.firebase.google.com par "rahim-ullah-khan" naam ka free Spark project banayein. Node.js install karne ke baad Firebase CLI aur FlutterFire CLI install karke project ko link karein (is se lib/firebase_options.dart khud ban jayega):',
    commands: [
      'npm install -g firebase-tools',
      'firebase login',
      'dart pub global activate flutterfire_cli',
      'flutterfire configure',
    ],
  },
  {
    stepNumber: 'Step 5',
    title: 'Packages Install aur App Run Karein',
    romanUrduGuide:
      'Neeche diye gaye code files bananey ke baad packages download karein aur apne Android Emulator ya real phone (USB Debugging ON) par app chalayein:',
    commands: [
      'flutter pub get',
      'flutter run',
    ],
  },
];

export const PART_1_FOLDER_TREE = `rahim_ullah_khan/
├── android/
│   └── app/build.gradle.kts        # minSdk = 23 (Firebase & WebRTC ke liye)
├── ios/
│   └── Runner/Info.plist           # Camera, Microphone & Photo permissions
├── firestore.rules                 # Database security rules
├── storage.rules                   # Photo & Video upload security rules
├── pubspec.yaml                    # App name, packages, assets
└── lib/
    ├── main.dart                   # App entry point & Firebase init
    ├── firebase_options.dart       # flutterfire configure se auto-generated
    ├── app.dart                    # Theme, Auth router & Bottom Navigation
    ├── core/
    │   ├── constants/
    │   │   └── app_constants.dart  # Collection names, limits & app strings
    │   ├── theme/
    │   │   └── app_theme.dart      # Light & Dark mode design system
    │   └── widgets/
    │       └── brand_logo.dart     # Custom vector logo widget
    └── features/
        ├── splash/presentation/splash_screen.dart
        ├── auth/                   # (Part 2) Login, Signup, Password Reset
        ├── feed/                   # (Part 3) Posts, Likes, Comments, Share
        ├── friends/                # (Part 4) Requests, Follow, Search
        ├── chat/                   # (Part 5) 1-to-1 & Group Messaging
        ├── stories/                # (Part 6) 24-Hour Image Stories
        ├── shorts/                 # (Part 6) Short Vertical Videos
        ├── notifications/          # (Part 7) Push & In-app Alerts
        ├── profile/                # (Part 7) Profile, Cover, Privacy
        ├── calls/                  # (Part 8) WebRTC Audio & Video Calls
        └── admin/                  # (Part 9) Moderation & Analytics`;

export const PART_1_FILES: FlutterCodeFile[] = [
  {
    id: 'pubspec',
    path: 'pubspec.yaml',
    title: 'Project Configuration & Dependencies',
    dependencies: 'firebase_core, firebase_auth, cloud_firestore, firebase_storage, firebase_messaging, flutter_webrtc, google_fonts, image_picker, cached_network_image, provider',
    explanationRomanUrdu:
      'Yeh file Flutter app ka dil hai. Is mein app ka naam (rahim_ullah_khan), Dart version, aur woh tamam free-tier packages likhe hote hain jo hum Firebase, WebRTC calling, Google Fonts aur image picker ke liye use karenge.',
    testingRomanUrdu:
      'File save karne ke baad terminal mein "flutter pub get" chalayein. Agar exit code 0 aaye aur koi version conflict na ho to dependencies sahi install ho gayi hain.',
    code: `name: rahim_ullah_khan
description: "RAHIM ULLAH KHAN — International Social Media Platform for Android & iOS."
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.4.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  cupertino_icons: ^1.0.8

  # Firebase Core & Free-Tier Services
  firebase_core: ^3.8.0
  firebase_auth: ^5.3.3
  cloud_firestore: ^5.5.0
  firebase_storage: ^12.3.6
  firebase_messaging: ^15.1.5

  # Real-time Audio / Video Calling (WebRTC)
  flutter_webrtc: ^0.12.1

  # State Management, UI & Media
  provider: ^6.1.2
  google_fonts: ^6.2.1
  image_picker: ^1.1.2
  cached_network_image: ^3.4.1
  intl: ^0.19.0
  uuid: ^4.5.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^5.0.0

flutter:
  uses-material-design: true`,
  },
  {
    id: 'main_dart',
    path: 'lib/main.dart',
    title: 'Application Entry Point & Firebase Initialization',
    dependencies: 'firebase_core, flutter/material.dart, provider',
    explanationRomanUrdu:
      'Jab user phone par app icon dabata hai to sab se pehle main() function chalta hai. Hum WidgetsFlutterBinding.ensureInitialized() call karte hain aur Firebase.initializeApp() se database & auth ko connect karte hain. ThemeController yahan poore app ko Light aur Dark mode switch karne ki taqat deta hai.',
    testingRomanUrdu:
      'Ensure karein ke aapne "flutterfire configure" chala kar lib/firebase_options.dart bana li hai. Phir "flutter run" chalayein — agar console mein koi Firebase error nahi aata to initialization kamyab hai.',
    code: `import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'app.dart';
import 'core/theme/app_theme.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );

  runApp(
    ChangeNotifierProvider(
      create: (_) => ThemeController(),
      child: const RahimUllahKhanApp(),
    ),
  );
}`,
  },
  {
    id: 'app_constants',
    path: 'lib/core/constants/app_constants.dart',
    title: 'Database Collection Names & Free-Tier Limits',
    dependencies: 'None (Pure Dart)',
    explanationRomanUrdu:
      'Yahan hum Firestore ki tamam 11 collections (users, posts, comments, likes, friends, followers, messages, conversations, stories, notifications, reports) ke exact naam ek jagah save karte hain taa-ke spelling ki galti na ho. Free-tier quota bachane ke liye feedPageSize = 15 aur storyDurationHours = 24 bhi yahan set kiye gaye hain.',
    testingRomanUrdu:
      'Is file ko import karke check karein ke koi syntax error nahi hai ("flutter analyze").',
    code: `class AppConstants {
  AppConstants._();

  static const String appName = 'RAHIM ULLAH KHAN';
  static const String appTagline = 'Connect · Share · Communicate';

  // Firestore Collections
  static const String usersCollection = 'users';
  static const String postsCollection = 'posts';
  static const String commentsCollection = 'comments';
  static const String likesCollection = 'likes';
  static const String friendsCollection = 'friends';
  static const String followersCollection = 'followers';
  static const String conversationsCollection = 'conversations';
  static const String messagesCollection = 'messages';
  static const String storiesCollection = 'stories';
  static const String notificationsCollection = 'notifications';
  static const String reportsCollection = 'reports';
  static const String callsCollection = 'calls';

  // Quota & Media Safety Limits (Spark Free-Tier Friendly)
  static const int feedPageSize = 15;
  static const int storyExpiryHours = 24;
  static const int maxPostLength = 2000;
  static const int maxBioLength = 260;
}`,
  },
  {
    id: 'app_theme',
    path: 'lib/core/theme/app_theme.dart',
    title: 'Light & Dark Theme System + ThemeController',
    dependencies: 'flutter/material.dart, google_fonts',
    explanationRomanUrdu:
      'Yeh file app ko modern aur professional look deti hai. Is mein Light Mode aur Dark Mode dono ke exact colors, Plus Jakarta Sans headings, DM Sans body text, aur buttons ke clean styles maujood hain. ThemeController user ko ek tap mein Light/Dark mode change karne deta hai.',
    testingRomanUrdu:
      'App run hone ke baad top-right sun/moon icon tap karke verify karein ke saari screens cleanly Dark aur Light mode mein switch hoti hain.',
    code: `import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class ThemeController extends ChangeNotifier {
  ThemeMode _themeMode = ThemeMode.system;

  ThemeMode get themeMode => _themeMode;
  bool get isDark => _themeMode == ThemeMode.dark;

  void toggleTheme() {
    _themeMode =
        _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    notifyListeners();
  }
}

class AppTheme {
  static const Color primaryTeal = Color(0xFF0F766E);
  static const Color accentTeal = Color(0xFF14B8A6);
  static const Color lightCanvas = Color(0xFFF8FAFC);
  static const Color darkCanvas = Color(0xFF0B1120);
  static const Color darkSurface = Color(0xFF111827);

  static ThemeData get lightTheme {
    final base = ThemeData.light(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: lightCanvas,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primaryTeal,
        brightness: Brightness.light,
        primary: primaryTeal,
        surface: Colors.white,
      ),
      textTheme: GoogleFonts.dmSansTextTheme(base.textTheme).copyWith(
        headlineMedium: GoogleFonts.plusJakartaSans(
          fontWeight: FontWeight.w700,
          color: const Color(0xFF0F172A),
        ),
        titleLarge: GoogleFonts.plusJakartaSans(
          fontWeight: FontWeight.w700,
          color: const Color(0xFF0F172A),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: Color(0xFF0F172A),
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: Color(0xFFE2E8F0)),
        ),
      ),
    );
  }

  static ThemeData get darkTheme {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: darkCanvas,
      colorScheme: ColorScheme.fromSeed(
        seedColor: accentTeal,
        brightness: Brightness.dark,
        primary: accentTeal,
        surface: darkSurface,
      ),
      textTheme: GoogleFonts.dmSansTextTheme(base.textTheme).copyWith(
        headlineMedium: GoogleFonts.plusJakartaSans(
          fontWeight: FontWeight.w700,
          color: const Color(0xFFF8FAFC),
        ),
        titleLarge: GoogleFonts.plusJakartaSans(
          fontWeight: FontWeight.w700,
          color: const Color(0xFFF8FAFC),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: darkSurface,
        foregroundColor: Color(0xFFF8FAFC),
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: darkSurface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: Color(0xFF1E293B)),
        ),
      ),
    );
  }
}`,
  },
  {
    id: 'brand_logo',
    path: 'lib/core/widgets/brand_logo.dart',
    title: 'Custom Application Logo Widget',
    dependencies: 'flutter/material.dart',
    explanationRomanUrdu:
      'Yeh custom geometric logo hai jo kisi external image file par depend nahi karta, is liye har Android aur iPhone screen par crystal-clear nazar aata hai. Splash screen aur AppBar dono mein yehi logo use hoga.',
    testingRomanUrdu:
      'Splash screen aur home header par check karein ke teal square aur white R monogram cleanly render ho raha hai.',
    code: `import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class BrandLogo extends StatelessWidget {
  final double size;

  const BrandLogo({super.key, this.size = 44});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppTheme.primaryTeal,
        borderRadius: BorderRadius.circular(size * 0.25),
      ),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Text(
            'R',
            style: TextStyle(
              color: Colors.white,
              fontSize: size * 0.54,
              fontWeight: FontWeight.w800,
              height: 1,
            ),
          ),
          Positioned(
            top: size * 0.2,
            right: size * 0.2,
            child: Container(
              width: size * 0.16,
              height: size * 0.16,
              decoration: const BoxDecoration(
                color: Color(0xFF5EEAD4),
                shape: BoxShape.circle,
              ),
            ),
          ),
        ],
      ),
    );
  }
}`,
  },
  {
    id: 'splash_screen',
    path: 'lib/features/splash/presentation/splash_screen.dart',
    title: 'Professional Splash Screen & Auth Check',
    dependencies: 'firebase_auth, flutter/material.dart',
    explanationRomanUrdu:
      'App open hone par yeh Splash Screen smooth fade animation ke sath custom logo aur "RAHIM ULLAH KHAN" title dikhati hai, aur saath hi FirebaseAuth.instance.currentUser check karti hai ke user pehle se login hai ya nahi.',
    testingRomanUrdu:
      'App restart karein aur dekhein ke 1.4 seconds ke baad splash screen smoothly MainShell (ya Login) par navigate karti hai.',
    code: `import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/widgets/brand_logo.dart';

class SplashScreen extends StatefulWidget {
  final Widget Function(User? user) onReady;

  const SplashScreen({super.key, required this.onReady});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    )..forward();

    Future.delayed(const Duration(milliseconds: 1400), () {
      if (!mounted) return;
      final currentUser = FirebaseAuth.instance.currentUser;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => widget.onReady(currentUser)),
      );
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Scaffold(
      body: Center(
        child: FadeTransition(
          opacity: _controller,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const BrandLogo(size: 84),
              const SizedBox(height: 20),
              Text(
                AppConstants.appName,
                style: textTheme.titleLarge?.copyWith(
                  letterSpacing: 1.1,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                AppConstants.appTagline,
                style: textTheme.bodyMedium?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}`,
  },
  {
    id: 'app_dart',
    path: 'lib/app.dart',
    title: 'Root MaterialApp & Responsive Bottom Navigation Shell',
    dependencies: 'firebase_auth, provider, flutter/material.dart',
    explanationRomanUrdu:
      'Yeh file app ki theme apply karti hai aur Foundation Stage ka 5-tab navigation shell (Feed, Shorts, Friends, Messages, Profile) banati hai. Is mein Light/Dark toggle button bhi top bar mein mojood hai. Part 2 mein hum is mein full Firebase LoginScreen aur SignupScreen connect karenge.',
    testingRomanUrdu:
      'Har bottom tab (Feed, Shorts, Friends, Messages, Profile) par click karke dekhein ke screens smoothly switch hoti hain aur koi overflow warning nahi aati.',
    code: `import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/constants/app_constants.dart';
import 'core/theme/app_theme.dart';
import 'core/widgets/brand_logo.dart';
import 'features/splash/presentation/splash_screen.dart';

class RahimUllahKhanApp extends StatelessWidget {
  const RahimUllahKhanApp({super.key});

  @override
  Widget build(BuildContext context) {
    final themeController = context.watch<ThemeController>();
    return MaterialApp(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: themeController.themeMode,
      home: SplashScreen(
        onReady: (User? user) => MainFoundationShell(currentUser: user),
      ),
    );
  }
}

class MainFoundationShell extends StatefulWidget {
  final User? currentUser;

  const MainFoundationShell({super.key, this.currentUser});

  @override
  State<MainFoundationShell> createState() => _MainFoundationShellState();
}

class _MainFoundationShellState extends State<MainFoundationShell> {
  int _selectedIndex = 0;

  static const _tabs = [
    (label: 'Feed', icon: Icons.home_rounded),
    (label: 'Shorts', icon: Icons.play_circle_outline_rounded),
    (label: 'Friends', icon: Icons.people_outline_rounded),
    (label: 'Messages', icon: Icons.chat_bubble_outline_rounded),
    (label: 'Profile', icon: Icons.person_outline_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    final themeController = context.watch<ThemeController>();
    final currentTab = _tabs[_selectedIndex];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const BrandLogo(size: 30),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                AppConstants.appName,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Switch Light / Dark Mode',
            onPressed: themeController.toggleTheme,
            icon: Icon(
              themeController.isDark
                  ? Icons.light_mode_outlined
                  : Icons.dark_mode_outlined,
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '\${currentTab.label} Module — Foundation Ready',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    widget.currentUser == null
                        ? 'Firebase connected. Next stage (Part 2) connects Email Signup, Login & Profile creation here.'
                        : 'Signed in as \${widget.currentUser!.email}',
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) => setState(() => _selectedIndex = index),
        destinations: _tabs
            .map((t) => NavigationDestination(icon: Icon(t.icon), label: t.label))
            .toList(),
      ),
    );
  }
}`,
  },
  {
    id: 'firestore_rules',
    path: 'firestore.rules',
    title: 'Hardened Firestore Security Rules Blueprint',
    dependencies: 'Firebase CLI (firebase deploy --only firestore:rules)',
    explanationRomanUrdu:
      'Yeh security rules kisi bhi unauthorized shakhs ko kisi doosre ka private data parhne ya delete karne se rokti hain. Sirf logged-in user hi apna post edit/delete kar sakta hai, aur sirf conversation ke participants hi apni chats parh sakte hain. Admin role sirf verified admin document se check hota hai.',
    testingRomanUrdu:
      'Firebase Console > Firestore > Rules Playground mein jakar simulate karein ke non-owner user kisi post ko delete na kar sake.',
    code: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isAdmin() {
      return isSignedIn() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }

    match /users/{userId} {
      allow read: if isSignedIn();
      allow create: if isOwner(userId) &&
        request.resource.data.role == 'user' &&
        request.resource.data.suspended == false;
      allow update: if (isOwner(userId) &&
        request.resource.data.role == resource.data.role &&
        request.resource.data.suspended == resource.data.suspended) || isAdmin();
      allow delete: if isAdmin();
    }

    match /posts/{postId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() &&
        request.resource.data.authorId == request.auth.uid &&
        request.resource.data.content.size() <= 2000;
      allow update, delete: if isSignedIn() &&
        (resource.data.authorId == request.auth.uid || isAdmin());

      match /comments/{commentId} {
        allow read: if isSignedIn();
        allow create: if isSignedIn() && request.resource.data.authorId == request.auth.uid;
        allow delete: if isSignedIn() &&
          (resource.data.authorId == request.auth.uid || isAdmin());
      }
    }

    match /conversations/{convId} {
      allow read, update: if isSignedIn() &&
        request.auth.uid in resource.data.participantIds;
      allow create: if isSignedIn() &&
        request.auth.uid in request.resource.data.participantIds;

      match /messages/{msgId} {
        allow read: if isSignedIn() &&
          request.auth.uid in get(/databases/$(database)/documents/conversations/$(convId)).data.participantIds;
        allow create: if isSignedIn() &&
          request.resource.data.senderId == request.auth.uid &&
          request.auth.uid in get(/databases/$(database)/documents/conversations/$(convId)).data.participantIds;
      }
    }

    match /stories/{storyId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() && request.resource.data.authorId == request.auth.uid;
      allow delete: if isSignedIn() &&
        (resource.data.authorId == request.auth.uid || isAdmin());
    }

    match /notifications/{notifId} {
      allow read, update: if isSignedIn() && resource.data.userId == request.auth.uid;
      allow create: if isSignedIn();
    }

    match /reports/{reportId} {
      allow create: if isSignedIn() && request.resource.data.reporterId == request.auth.uid;
      allow read, update: if isAdmin();
    }
  }
}`,
  },
];
