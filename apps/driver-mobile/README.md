# Corfu Digital Driver

Android companion app for sharing a driver's assigned vehicle position during an active shift.

## ERP connection

The app's default ERP address is `https://erp.gtsystems.gr/goto`. Set `EXPO_PUBLIC_ERP_API_URL` at build time if the ERP is hosted at another origin or path. The branch must have the database configured and migration `0006_vehicle_tracking.sql` applied before pairing can work.

In the ERP, open **Transfers & tours → Fleet & crew**, choose the driver and vehicle, and create a one-time pairing code. Enter the code in the app. Pairing tokens are stored in Android secure storage and expire after 90 days. Managers can revoke a paired device from the same Fleet & crew screen.

## Location behavior

The driver explicitly starts and ends location sharing for each shift. Android displays an ongoing notification while tracking. The app requests foreground and background location access so the position continues to update when the screen is off. Only the latest position per vehicle is kept; the ERP does not store a location trail. Position updates use balanced accuracy and a 30-second interval.

## Build an installable APK

Install dependencies from the monorepo root, sign in to Expo Application Services, initialize the EAS project once, then run:

```sh
npm run build:apk --workspace @corfu-digital/driver-mobile
```

The `preview` EAS profile produces an installable APK. An EAS account is required for cloud builds. Local Android builds additionally require the Android SDK and JDK.
