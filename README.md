# Selah: Before the Throne

A production-ready, mobile-first Progressive Web App (PWA) for spiritual reflection and growth, built with React, Vite, TypeScript, and Tailwind CSS.

## Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Type checking
tsc -b
```

## XAMPP Hosting

The app is configured to run at `http://localhost/selah/` via XAMPP Apache:

1. Ensure Apache is running in XAMPP
2. Build the app: `npm run build`
3. The `.htaccess` file handles routing to serve from the `dist/` folder
4. Access at: `http://localhost/selah/`

## Capacitor (iOS & Android)

This project is structured for Capacitor wrapping to create native iOS and Android apps.

### Setup

```bash
# Install Capacitor CLI and core
npm install @capacitor/cli @capacitor/core

# Install iOS and Android platforms
npm install @capacitor/android @capacitor/ios

# Initialize Capacitor (uses capacitor.config.ts)
npx cap init
```

### Build and Sync

```bash
# Build the web app
npm run build

# Sync the built files to native platforms
npx cap sync

# To update web assets after changes
npm run build
npx cap sync
```

### Opening in IDEs

```bash
# Open Android Studio (Android)
npx cap open android

# Open Xcode (iOS)
npx cap open ios
```

### Development Workflow

1. Make changes to the web app
2. Run `npm run build` to build the dist folder
3. Run `npx cap sync` to sync changes to native platforms
4. Test in the respective IDE or device

### Building for Production

**Android:**
```bash
npx cap sync android
npx cap open android
# In Android Studio: Build > Build Bundle(s) / APK(s) > Build APK(s)
```

**iOS:**
```bash
npx cap sync ios
npx cap open ios
# In Xcode: Product > Archive (requires Apple Developer account)
```

### GitHub Actions - Android APK Build

This project includes a GitHub Actions workflow (`.github/workflows/android-apk.yml`) that automatically builds a debug Android APK without requiring Android Studio locally.

**Workflow Features:**
- Triggers on push/PR to `main` branch or manual workflow dispatch
- Sets up Node.js 20 and Java JDK 21
- Runs `npm ci` and `npm run build`
- Adds Android platform if not present
- Runs `npx cap sync android`
- Builds debug APK using Gradle
- Uploads `app-debug.apk` as a workflow artifact (retained for 30 days)

**Downloading the APK:**
1. Navigate to the Actions tab in your GitHub repository
2. Select the "Build Android APK" workflow run
3. Scroll to the "Artifacts" section at the bottom
4. Download `selah-android-debug.zip`
5. Extract and install the APK on your Android device

**Note on iOS:**
iOS builds require macOS and Xcode with an Apple Developer account. For iOS, the PWA can be installed directly on iOS by tapping "Share" > "Add to Home Screen" from Safari. For production iOS distribution, cloud-based macOS CI services or local Xcode builds are required to generate `.ipa` files.

## PWA Features

- **Installable**: Works as a standalone app on iOS (Add to Home Screen) and Android
- **Offline Support**: Service worker caches app shell and assets
- **Responsive**: Mobile-first design optimized for 375x812 and similar viewports
- **Theme Support**: Night/Sanctuary Mode (default) and Day Mode

## Data Persistence

All app data is persisted to localStorage with the key `selah_app_data`. Data can be exported/imported via the Settings modal for backup/restore.

## Project Structure

```
selah/
├── public/              # Static assets (manifest, service worker, favicon)
├── src/
│   ├── components/      # Reusable components (SettingsModal, ErrorBoundary)
│   ├── context/         # React Context for state management
│   ├── pages/           # Tab pages (Sanctuary, Deeds, Eternity, Shield, Journal)
│   ├── App.tsx          # Main app shell with navigation
│   ├── main.tsx         # Entry point
│   ├── types.ts         # TypeScript interfaces
│   └── index.css        # Tailwind CSS and custom styles
├── dist/                # Production build output
├── capacitor.config.ts  # Capacitor configuration
└── tailwind.config.js   # Tailwind CSS configuration
```

## Design System

**Night/Sanctuary Mode (Default):**
- Background: `#0D1117`
- Surface: `#161B22`
- Gold accent: `#E2B857`
- Text: `#F3EFE6`
- Muted: `#9BA1A6`

**Day Mode:**
- Background: `#FAF8F5`
- Surface: `#FFFFFF`
- Ink: `#1A1918`
- Gold accent: `#C59B27`
- Sage: `#3B5E4D`

**Fonts:**
- Headings/Scripture: Playfair Display
- UI: Plus Jakarta Sans
