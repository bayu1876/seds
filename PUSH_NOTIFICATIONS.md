# SEDS web push notifications

The PWA sends web push notifications when an admin creates an announcement that
is active immediately. Users opt in under Profile / Notifikasi Push. On iPhone
and iPad, users must first add SEDS to the Home Screen and open it from there.

## Server setup

1. From the backend directory, generate a VAPID key pair:

   ~~~sh
   npx web-push generate-vapid-keys --json
   ~~~

2. Set PUSH_VAPID_PUBLIC_KEY, PUSH_VAPID_PRIVATE_KEY, and PUSH_VAPID_SUBJECT
   in the backend environment. Use an organization-controlled mailto contact
   for the subject. Keep the private key secret.
3. Install backend dependencies and apply the Prisma migration:

   ~~~sh
   cd backend
   npm ci
   npx prisma migrate deploy
   npx prisma generate
   npm run build
   ~~~

4. Rebuild and restart the frontend so /sw.js is served from its public folder.

The frontend and API must use HTTPS outside localhost. Push is sent only to
users with active accounts who opted in on a device. Expired browser
subscriptions are removed when the push service reports them as gone.

Announcements scheduled to start in the future do not send a push at creation
time. A scheduler is needed to notify at their start time.
