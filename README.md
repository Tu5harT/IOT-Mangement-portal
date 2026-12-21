# IoT Device Management Portal

A web portal to register, assign, monitor and control IoT devices in real time.
Devices send voltage and current readings over MQTT; the portal shows them live, flags abnormal readings
with statistics (Layer 1 AI), and explains a device's health in plain English with an LLM (Layer 2 AI).

## Tech stack

| Part | Technology |
|------|------------|
| Backend | Node.js 20, Express 5, Mongoose 9 (MongoDB Atlas), JWT, bcryptjs, express-validator |
| Real time | Socket.IO (browser), MQTT via Mosquitto (devices) |
| Frontend | Angular 19 (standalone components + Signals), Angular Material, ECharts |
| AI | z-score anomaly detection (no API) + Google Gemini API with offline fallback |

## Architecture

```
 IoT device / simulator --MQTT--> Mosquitto --MQTT--> Express backend --Mongoose--> MongoDB Atlas
                                                         |   ^
                                                Socket.IO|   |REST (JWT)
                                                         v   |
                                                     Angular frontend
                                                         |
                                       Gemini API <------+ (backend calls it for AI Insight)
```

- **REST API** (`/api/...`) for login, CRUD and readings. Every request carries a JWT.
- **Socket.IO** pushes changes (status, new reading, anomaly) to every open browser tab, so pages update without refresh.
- **MQTT**: devices publish to `iot-portal-tushar/devices/<serialNumber>/data`. The backend subscribes, saves the
  reading and marks the device online. A watcher marks devices offline after 30 s of silence.
- **Status vs switch**: `status` (online/offline) means "connected and sending data" and only the system sets it
  (MQTT data -> online, 30 s of silence -> offline). The **switch** (`isOn`, e.g. a street lamp's light) is set by people;
  the portal publishes `{"on":true|false}` to `iot-portal-tushar/devices/<serialNumber>/command` (retained, QoS 1).
  A switched-OFF lamp is still online and still sends voltage and current (the simulator drops to ~0.2 A standby).

## Prerequisites

- Node.js 20+
- A MongoDB Atlas cluster (free tier is fine)
- Mosquitto MQTT broker on `localhost:1883` (Windows installer from https://mosquitto.org/download/ installs it as a service)
- Optional: a Gemini API key from https://aistudio.google.com/apikey

## Setup

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env  -> then fill in MONGO_URI, JWT_SECRET (and GEMINI_API_KEY)
npm run seed             # creates the demo users and devices (safe to run again)

# 2. Frontend
cd ../frontend
npm install
```

### Environment variables (`backend/.env`)

| Key | Required | Meaning |
|-----|----------|---------|
| `PORT` | no (3000) | API port |
| `MONGO_URI` | yes | Atlas connection string, database `iot_portal` |
| `JWT_SECRET` | yes | Long random text used to sign login tokens |
| `MQTT_URL` | no | Broker URL, default `mqtt://localhost:1883` |
| `MQTT_TOPIC_PREFIX` | no | Topic prefix, default `iot-portal-tushar` |
| `GEMINI_API_KEY` | no | Enables LLM insight; without it rule-based text is used |
| `GEMINI_MODEL` | no | Default `gemini-3.5-flash-lite` |

The server refuses to start and names the key if `MONGO_URI` or `JWT_SECRET` is missing.

## Run

Use three terminals (Mosquitto must already be running: `net start mosquitto` as Administrator).

```bash
cd backend  && npm run dev          # API + Socket.IO on http://localhost:3000
cd frontend && npx ng serve         # app on http://localhost:4200
cd backend  && npm run simulate     # fake devices SN-001, SN-002, SN-006 send a reading every 3 s
```

Simulate a fault: `node scripts/simulate.js SN-001 --spike` (sends ~285 V / ~16 A, which triggers an anomaly alert).

## Demo accounts (from `npm run seed`)

| Email | Password | Role | Owns devices |
|-------|----------|------|--------------|
| admin@example.com | admin123 | admin | - |
| ravi@example.com | user123 | user | SN-001, SN-002 |
| asha@example.com | user123 | user | SN-003 |

## Roles

| Action | admin | user |
|--------|:-----:|:----:|
| View dashboard, devices, device detail, AI insight | yes | yes |
| Switch a device ON/OFF | any device | only devices assigned to them |
| Create / edit / delete / assign devices | yes | no |
| Manage users | yes | no |

Public sign-up (`/register`) always creates a `user`.

## API

All routes except login/register need `Authorization: Bearer <token>`.
Errors always look like `{ "message": "...", "errors": [{ "field", "message" }] }`.

| Method | Route | Who | Purpose |
|--------|-------|-----|---------|
| POST | `/api/auth/register` | public | Sign up (role user) |
| POST | `/api/auth/login` | public | Returns `{ token, user }` |
| GET/POST | `/api/users` | admin | List / create users |
| GET/PUT/DELETE | `/api/users/:id` | admin | Read / update / delete user |
| GET | `/api/devices?search=&status=&type=` | any | List with search and filters |
| GET | `/api/devices/:id` | any | One device |
| POST | `/api/devices` | admin | Create device |
| PUT/DELETE | `/api/devices/:id` | admin | Update / delete device |
| PATCH | `/api/devices/:id/assign` | admin | Assign to a user |
| PATCH | `/api/devices/:id/switch` | admin or owner | Switch the load ON/OFF, body `{ "isOn": true }` |
| GET | `/api/devices/:id/readings?limit=` | any | Latest readings |
| POST | `/api/devices/:id/readings` | any | Add a reading by hand |
| POST | `/api/devices/:id/insight` | any | AI health summary (cached 60 s) |
| GET | `/api/dashboard/summary` | any | Counts, by type, average voltage/current |

Socket.IO events (server -> browser): `device:created`, `device:updated`, `device:deleted`, `device:statusChanged`,
`devices:refresh`, `reading:new`, `reading:anomaly`. The socket connection also requires the JWT.

## AI layers

1. **Anomaly detection (statistics).** For every new reading the backend takes the device's last 20 normal readings,
   computes mean and standard deviation (separately for switch-ON and switch-OFF readings), and flags the reading if it is more than 3 standard deviations away
   (needs at least 5 readings; a minimum spread stops tiny jitter from alerting). Flagged readings are saved with an
   `anomaly` message and pushed live as `reading:anomaly`, which shows a red banner on the Dashboard and Device Detail.
2. **AI Insight (LLM).** The "Get AI Insight" button sends only summary stats (min/max/avg/std-dev, anomaly count,
   status) to Gemini with a 10 s timeout. Answers are cached 60 s per device. If there is no key, no internet, or an
   error, a rule-based summary is shown instead, so the feature never breaks.

## Tests

```bash
cd backend
npm run test:anomaly   # unit self-check of the anomaly detector (no database needed)
npm run test:api       # bad-path checks: 400/401/403/404/409 (backend must be running and seeded)
```

## Project structure

```
backend/
  scripts/      seed.js, simulate.js, test-anomaly.js, test-api.js
  src/
    config/     db.js (MongoDB connection)
    models/     User, Device, Reading
    middleware/ auth (JWT + roles), validate, errorHandler
    validators/ express-validator rules
    controllers/ request handlers
    routes/     URL -> middleware -> controller
    services/   deviceStatus, reading, anomaly, insight, mqtt, offlineWatcher
    socket/     Socket.IO setup with JWT check
frontend/src/app/
  core/         config, models, services (API + socket), interceptor, guards
  shared/       layout (toolbar + sidenav), confirm dialog
  features/     auth, dashboard, devices (list, dialog, detail), users
```
