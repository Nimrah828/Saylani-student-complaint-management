# Saylani SCMS — Mobile Companion (React Native + Expo)

This mobile application connects directly to the shared Node.js / Express SCMS backend (`../server.ts`) using **Axios** with Bearer JWT authentication and **Expo Notifications** for push alerts.

## Setup

1. Install dependencies inside `mobile/`:
   ```bash
   cd mobile
   npm install
   ```
2. Copy `.env.example` to `.env` and point `EXPO_PUBLIC_API_URL` to your running SCMS backend `/api` URL (use your machine's LAN IP or deployed Cloud Run URL when testing on a physical device).
3. Start Expo:
   ```bash
   npx expo start
   ```

## Implemented Flows
- Student login connected to `POST /api/auth/login` (JWT held in memory via Axios interceptor).
- Complaint submission connected to `POST /api/complaints` including dynamic trainer fields and anonymous toggle.
- Push notification permission, channel setup, and device token registration via `POST /api/mobile/push-token`.
- Complaint list & live notification alerts feed synced with `GET /api/complaints` and `GET /api/notifications`.
