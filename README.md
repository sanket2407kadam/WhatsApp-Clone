# WhatsApp Web Clone

A locally runnable messaging app built with Next.js, TypeScript, Express, MongoDB, and Socket.IO.

## Run locally

Requirements: Node.js 18+, npm, and MongoDB (local or hosted).

1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and a long random `JWT_SECRET`. Cloudinary values are required only for uploads.
2. Copy `frontend/.env.local.example` to `frontend/.env.local` if you need to change the default API/socket URLs.
3. In `backend/`, run `npm install`, then `npm run dev`.
4. In `frontend/`, run `npm install`, then `npm run dev`.
5. Open <http://localhost:3000>. Register at least two accounts in separate browser sessions to test real-time chat and groups.

The API health check is available at <http://localhost:5000/api/health>.

## Included

- Registration/login with bcrypt password hashing and JWT-protected API/socket connections.
- User directory and editable name, phone, and about profile; Cloudinary-backed profile photo and message attachments.
- Persistent one-to-one and group conversations, message history, live messages, typing state, online/last-seen presence, delivery/read ticks, and conversation archiving.
- Group creation/member management endpoints, message edit/delete endpoints, responsive chat layout, and a theme toggle.

Uploads require Cloudinary credentials. The app does not include email delivery for password resets, voice/video calling, or a full WhatsApp feature set such as message reactions, forwarding, blocking, or per-chat mute/pin controls.

## API

Routes are mounted under `/api`: `auth`, `users`, `conversations`, `messages`, `groups`, and `uploads`. Authenticated routes require `Authorization: Bearer <token>`. See the route files in `backend/routes/` for request shapes.
