# 🌳 ARBOR-KK — Digital Tree-Cutting Permission & Edge Sensor Monitoring Platform

<p> WEBSITE LINK!
  https://smart-tree-alert-and-remote-surveillance.onrender.com
</p>
<p align="center">
  <strong>Kanniyakumari District Governance Platform ·</strong><br/>
  <em>Sub-Collector's Office, Padmanabhapuram, Kanniyakumari</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-Express%20%2B%20Socket.IO-162A1B?style=flat-square" alt="Node.js Express Socket.IO" />
  <img src="https://img.shields.io/badge/React%2019-Vite%20%2B%20Tailwind%20%2B%20Leaflet-4A5D23?style=flat-square" alt="React Vite Tailwind Leaflet" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%20%2B%202dsphere%20%2B%20Transactions-2E6F40?style=flat-square" alt="MongoDB Mongoose" />
  <img src="https://img.shields.io/badge/Security-HMAC--SHA256%20%2B%20RBAC%20%2B%20Audit%20Chain-7E4528?style=flat-square" alt="Security RBAC Audit" />
</p>

> **Decision Support Guarantee:** *"The system supports officials. The competent authority decides."*  
> **Data Policy:** All sample records use dummy accounts, simulated GPS plots, and synthetic sensor streams (zero real personal data).

---

## Table of Contents

- [Overview](#overview)
- [System Architecture & Data Flow](#system-architecture--data-flow)
  - [1. High-Level Platform Data Flow](#1-high-level-platform-data-flow)
  - [2. Dual-Channel Permit & Document Flow](#2-dual-channel-permit--document-flow)
  - [3. Permit Lifecycle State Machine](#3-permit-lifecycle-state-machine)
  - [4. Sensor & Camera Alert Telemetry Sequence](#4-sensor--camera-alert-telemetry-sequence)
- [Case Routing Rules & 13 Governance Roles](#case-routing-rules--13-governance-roles)
- [Repository Structure](#repository-structure)
- [Tech Stack & Safeguards](#tech-stack--safeguards)
- [Getting Started](#getting-started)
- [Demo Accounts & End-to-End Walkthroughs](#demo-accounts--end-to-end-walkthroughs)
- [Automated Verification](#automated-verification)

---

## Overview

**ARBOR-KK** unifies two critical forestry governance workflows into one transactional, geo-aware platform for Kanniyakumari District:

1. **Dual-Channel Digital Tree-Felling Permit Workflow (`KKH-42`):** Models the parallel **Revenue** (land title, Chitta/Adangal, FMB boundary demarcation) and **Forest** (office scrutiny, range assignment, physical enumeration, Joint Mahazar, District Hill Area Committee review) pipelines converging at the statutory sanctioning authority (`DFO` or `DISTRICT_COLLECTOR`).
2. **Real-Time Edge Sensor & Night-Vision Alert Pipeline:** Ingests HMAC-SHA256 signed telemetry (`soundDb`, acoustic pattern, vibration, PIR motion, night-vision JPG/MP4 evidence) from field nodes, scores incidents across multiple signals, cross-checks active approved permit polygons via MongoDB `2dsphere` spatial queries, alerts officers over Socket.IO in real time, and escalates unacknowledged incidents.

---

## System Architecture & Data Flow

### 1. High-Level Platform Data Flow

```mermaid
flowchart TB
  subgraph Citizen["Citizens & Authorities (React + Leaflet UI)"]
    APP["Applicant / Landowner Portal"]
    REV["Revenue Channel (VAO & Tahsildar)"]
    FOR["Forest & Committee Portal (Clerk, FRO, DFO, Collector)"]
    SUB["Sub-Collector Oversight & Live Alert Desk"]
    PUB["Public QR Verification (/verify/:orderNumber)"]
  end

  subgraph Field["Field IoT Edge Nodes (Simulator / ESP32-CAM)"]
    SENS["Acoustic + Vibration + PIR + Night Cam"]
    HMAC["HMAC-SHA256 Signer + 60s UTC Window"]
  end

  subgraph Backend["Express API + Transactional Core (server/src)"]
    AUTH["JWT + 13-Role RBAC + Territorial Jurisdiction"]
    SM["Single-Table State Machine (MongoDB Transactions)"]
    PIPE["Multi-Signal Scorer + 2dsphere Geofence Cross-Check"]
    PDF["Official PDFKit + QR Order & Transit Generator"]
    CRON["SLA Watchdog + 10m Alert Escalation + 15m Device Offline"]
    AUDIT["SHA-256 Hash-Chained AuditLog"]
    STORE["StorageService (/uploads Local or S3 Adapter)"]
    NOTIF["NotificationService (Mock DB/Console or SMS/WhatsApp)"]
  end

  Citizen <-->|HTTPS REST + Socket.IO| Backend
  SENS --> HMAC -->|"/api/device/heartbeat, /event, /evidence"| PIPE
  AUTH --> SM --> PDF --> STORE
  SM --> AUDIT
  PIPE --> NOTIF
  CRON --> NOTIF
  PDF --> PUB
```

---

### 2. Dual-Channel Permit & Document Flow

A submitted file automatically branches into **parallel Revenue and Forest channels** after Stage 0 consents are cryptographically tied to the exact tree list:

```mermaid
flowchart LR
  S0["Stage 0: Draft + Frozen treeListHash Consent + Co-Owner NOCs"] --> SUBMIT["Submission Gate -> Ack Receipt PDF + Start SLA"]

  SUBMIT --> REV1["Revenue Channel: VAO Chitta & Adangal Verify / Discrepancy"]
  REV1 --> REV2["Tahsildar: FMB Boundary (+ Hill Committee Report)"]
  REV2 --> REVOK["REVENUE_VERIFIED (Docs SHA-256 Locked)"]

  SUBMIT --> FOR1["Forest Channel: DFO Office Clerk Scrutiny"]
  FOR1 <-->|"QUERY_RAISED (SLA Paused / Resumed)"| QRY["Applicant Portal Reply"]
  FOR1 --> FOR2["DFO Assigns Range-Matched FRO"]
  FOR2 --> FOR3["FRO/Forester Tree Enumeration + Joint Mahazar + Mismatch Check"]

  REVOK --> GATE["Inspection Complete Gate (Requires REVENUE_VERIFIED + Report)"]
  FOR3 --> GATE

  GATE -->|"ROUTE_A / ROUTE_C"| SANCDFO["DFO Final Sanction + Order PDF + QR"]
  GATE -->|"ROUTE_B Hill Area"| COMM["Hill Area Committee Agenda + Member Soil Notes + Resolution PDF"]
  COMM --> SANCCOLL["District Collector Final Sanction + Order PDF + QR"]

  SANCDFO & SANCCOLL --> FELL["Felling Log (Restricted Wages) + Post-Felling Verification"]
  FELL -->|"ROUTE_A / B / D"| TRANSIT["DFO Property Mark + Transit Permit PDF + QR"]
  FELL -->|"ROUTE_C Sandalwood"| DEPOT["Forest Depot Handover Receipt (Transit Strictly Blocked)"]
  TRANSIT & DEPOT --> REPLANT["3 / 6 / 12-Month Replanting Checks -> Deposit Release -> CLOSED"]
```

---

### 3. Permit Lifecycle State Machine

All workflow transitions are validated server-side against a single source of truth in `server/src/workflow/stateMachine.js`:

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> AWAITING_CONSENT: REQUEST_CONSENT
  AWAITING_CONSENT --> SUBMITTED: SUBMIT_APPLICATION
  SUBMITTED --> FOREST_SCRUTINY: OPEN_PARALLEL_CHANNELS
  FOREST_SCRUTINY --> QUERY_RAISED: RAISE_QUERY (Pause SLA)
  QUERY_RAISED --> FOREST_SCRUTINY: REPLY_QUERY (Resume SLA)
  FOREST_SCRUTINY --> ASSIGNED_TO_FRO: ASSIGN_TO_FRO
  ASSIGNED_TO_FRO --> INSPECTION_SCHEDULED: SCHEDULE_INSPECTION
  INSPECTION_SCHEDULED --> INSPECTED: COMPLETE_INSPECTION
  INSPECTED --> COMMITTEE_PENDING: PLACE_ON_COMMITTEE_AGENDA (ROUTE_B)
  COMMITTEE_PENDING --> COMMITTEE_DECIDED: RECORD_COMMITTEE_RESOLUTION
  COMMITTEE_DECIDED --> SANCTION_PENDING: FORWARD_TO_COLLECTOR
  INSPECTED --> SANCTION_PENDING: FORWARD_TO_DFO (ROUTE_A/C)
  SANCTION_PENDING --> APPROVED: SANCTION_APPROVE
  SANCTION_PENDING --> REJECTED: SANCTION_REJECT
  APPROVED --> FELLING_IN_PROGRESS: LOG_FELLING
  FELLING_IN_PROGRESS --> POST_FELLING_VERIFIED: POST_FELLING_VERIFY
  POST_FELLING_VERIFIED --> TRANSIT_ISSUED: ISSUE_TRANSIT_PERMIT
  POST_FELLING_VERIFIED --> HANDED_OVER: HANDOVER_SANDALWOOD (ROUTE_C)
  TRANSIT_ISSUED --> REPLANTING_MONITORING: START_REPLANTING
  HANDED_OVER --> REPLANTING_MONITORING: START_REPLANTING
  REPLANTING_MONITORING --> CLOSED: CLOSE_FILE
```

*(Revenue Sub-Channel runs concurrently: `VAO_PENDING -> TAHSILDAR_PENDING -> REVENUE_VERIFIED | REVENUE_RETURNED | REVENUE_REJECTED`.)*

---

### 4. Sensor & Camera Alert Telemetry Sequence

```mermaid
sequenceDiagram
  autonumber
  participant Node as Edge Device / Simulator
  participant API as POST /api/device/*
  participant Scorer as Multi-Signal Scorer
  participant DB as MongoDB (2dsphere)
  participant UI as Officer Dashboard (Socket.IO)

  Node->>API: Signed JSON event (X-Device-Id, Timestamp <=60s, HMAC Signature)
  API->>Scorer: Evaluate soundDb, pattern, vibration, PIR motion, confidence
  Scorer->>DB: Query active APPROVED/FELLING Applications covering [lng, lat] & time
  alt Inside Active Permit Polygon & Time Window
    DB-->>API: Matched Permit -> Mark PERMITTED_ACTIVITY (No Alert)
  else Outside Approved Permit & Severity HIGH/MEDIUM
    DB-->>API: Create Alert (NEW) + AuditLog entry
    API-->>UI: Emit live "alert:new" + trigger NotificationService
    Node->>API: Multipart snapshot.jpg + clip.mp4 -> /api/device/evidence
    API-->>UI: Emit "alert:evidence" (restricted to authorized roles)
  end
```

---

## Case Routing Rules & 13 Governance Roles

Routing is computed automatically at creation from village hill-area status, land category, species catalog, and applicant type:

| Route | Trigger Criteria | Approval & Sanction Authority | Default Sample SLA* |
|---|---|---|---|
| `ROUTE_A` | Patta land · scheduled/exempt timber | Revenue -> Forest Scrutiny -> **DFO** Final Order | 18 days |
| `ROUTE_B` | Notified Hill Area village or Private Forest | Revenue + Forest -> **Hill Area Committee** -> **District Collector** | 37 days |
| `ROUTE_C` | Sandalwood (`Santalum album`) on Patta land | **DFO** Order -> Mandatory **Forest Depot Handover** (Transit blocked) | 37 days |
| `ROUTE_D` | Government / Utility Agency (`GOVT_UTILITY`) | Notice + Compensation Valuation / Objection -> follows `ROUTE_A` or `ROUTE_B` | 37 days |

*\*SLA days are sample figures configurable by Admin and marked "sample, verify with office" across the UI.*

| Role | Primary Responsibility | Strict Server-Side Enforcement |
|---|---|---|
| `APPLICANT` | Create drafts, edit tree list, answer Clerk queries, log felling & replanting photos | Refused from official review stages & sensor clips |
| `LANDOWNER` | Accept/reject frozen `treeListHash` consent, sign Co-Owner NOCs, Route D notice, Joint Mahazar | Cannot tamper approved permits |
| `VAO` | Verify Chitta & Adangal or raise discrepancy; Joint Mahazar sign-off | Scoped to assigned `jurisdiction.villages` |
| `TAHSILDAR` | Verify FMB demarcation, lock revenue documents (`REVENUE_VERIFIED`), reject/return | Scoped to assigned `jurisdiction.taluks` |
| `DFO_OFFICE_CLERK` | Check completeness and raise portal queries (pauses SLA clock) | Cannot assign FROs or sanction orders |
| `DFO` | Assign Range FRO, sanction `ROUTE_A`/`C`, issue Timber Transit Permit PDF + QR | Blocked (`403`) on `ROUTE_B` sanctions & `ROUTE_C` transit |
| `FRO` | Schedule joint inspection, record inspection PDF, post-felling check, Sandalwood handover | Scoped to assigned `jurisdiction.ranges` |
| `FORESTER` | Capture on-site GPS tree measurements into field enumeration list | Cannot finalize inspection or sanction |
| `COMMITTEE_SECRETARY` | Place `ROUTE_B` files on Hill Area Committee agenda and issue Resolution PDF | Restricted to `ROUTE_B` committee stages |
| `COMMITTEE_MEMBER` | Record department & EE Agriculture soil-conservation remarks | Cannot issue final Collector sanction |
| `DISTRICT_COLLECTOR` | Chair Hill Area Committee and issue final `ROUTE_B` permission orders | Sole sanctioning authority for `ROUTE_B` |
| `SUB_COLLECTOR` | Division-wide dashboard oversight, alert escalations, SLA monitoring, oversight comments | Strictly read-only on permit decisions (`403` on approvals) |
| `ADMIN` | Manage users, villages, hill-area flags, species/SLA settings, edge sensor devices | Strictly blocked (`403`) from modifying or approving permit files |

---

## Repository Structure

```text
├── client/                     # React 19 + Vite + React Router + Tailwind v4 + Leaflet UI
│   └── src/
│       ├── api.js              # Authenticated REST client, IST formatters, media token helper
│       ├── components/         # Navbar, QrCodeBox, matte design-system Buttons, StatusBadges, Logo
│       └── pages/              # Login, Dashboard, Applications Queue, Draft Builder, File Dossier, Alerts, Live Map, Admin, Public QR Verify
├── server/                     # Node.js + Express + Socket.IO + Mongoose Backend
│   ├── src/
│   │   ├── config/db.js        # MongoDB connection + WiredTiger in-memory replica set transaction helper
│   │   ├── middleware/         # JWT RBAC, jurisdiction checks, HMAC-SHA256 device auth, error formatting
│   │   ├── models/             # Application, SurveyParcel, Village, Consent, NOC, Document, Query, Inspection, CommitteeMeeting, Order, FellingLog, TransitPermit, ReplantingCheck, SlaTimer, AuditLog, Device, SensorEvent, Alert, Settings, User
│   │   ├── routes/             # applicationRoutes, adminRoutes, verifyRoutes, alertRoutes, deviceRoutes, mediaRoutes, authRoutes, auditRoutes
│   │   ├── services/           # PDFKit+QR generator, SLA timers, SHA-256 audit chain, Alert Pipeline, Scorer, NotificationService, StorageService, Schedulers, MQTT Adapter
│   │   ├── workflow/           # stateMachine.js single-table transition rules
│   │   └── seed.js             # Seeds 14 dummy users, 8 villages, 5 parcels, 4 routes (A–D), sensors D001–D003
│   └── tests/                  # Integration suites: pipeline.test.js & workflow.test.js
├── simulator/                  # Edge node hardware simulator CLI (chainsaw, permitted, false-alarm, offline)
├── hardware/                   # ESP32-CAM sensor firmware sketch outline
├── arbor-kk-workflow.http      # VS Code REST Client collection for Stages 0–6, Admin, and QR verify
├── arbor-kk-device.http        # REST Client collection for device telemetry endpoints
└── postman_collection.json     # Postman API collection
```

---

## Tech Stack & Safeguards

- **Frontend:** React 19, Vite 6, `react-router-dom`, Tailwind CSS v4, Leaflet, Socket.IO client, `lucide-react`, `qrcode`
- **Backend:** Node.js, Express, Socket.IO, Mongoose 8 (ACID transactions across every state transition), Zod, `pdfkit`, `qrcode`, `node-cron`, `express-rate-limit`, `multer`, optional `mqtt`
- **Core Non-Negotiable Safeguards:**
  - **Privacy:** Aadhaar/ID numbers masked (`XXXX-XXXX-0000`); worker wages restricted exclusively to `DFO`, `DISTRICT_COLLECTOR`, `SUB_COLLECTOR`, and `ADMIN`; public `/verify/:orderNumber` exposes zero personal data.
  - **Consent Integrity:** Updating trees after drafting voids previous consents and co-owner NOCs tied to the old `treeListHash`.
  - **Tamper-Evident Audit Chain:** Every `AuditLog` entry hashes the previous entry's `entryHash` (`SHA-256`) verifiable at `GET /api/audit/verify`.
  - **Document Locking:** Completed Revenue and Inspection documents are stamped with SHA-256 hashes and locked read-only; corrections require a written `correctionReason` creating a new version while preserving older versions.

---

## Getting Started

```bash
# 1. Configure environment variables (auto-uses in-memory replica set if local MongoDB is stopped)
cp .env.example .env

# 2. Install root, backend, frontend, and simulator dependencies
npm run install:all

# 3. Seed Kanniyakumari dummy data
npm --prefix server run seed

# 4. Run full dev stack (Frontend :5173 + Backend/Socket.IO :3001)
npm run dev
```

*(Optional Docker Compose for external MongoDB & Mosquitto MQTT: `docker compose up -d mongo mosquitto`)*

---

## Demo Accounts & End-to-End Walkthroughs

All seeded sample accounts share the password **`arbor-demo-pass`** and are available via one-click sign-in cards on `/login` (with `ADMIN` excluded from quick cards):

| Role | Email | Role | Email |
|---|---|---|---|
| `APPLICANT` | `applicant@arbor-kk.example` | `FORESTER` | `forester@arbor-kk.example` |
| `LANDOWNER` (Primary) | `landowner@arbor-kk.example` | `DFO` | `dfo@arbor-kk.example` |
| `LANDOWNER` (Co-Owner) | `coowner@arbor-kk.example` | `COMMITTEE_SECRETARY` | `secretary@arbor-kk.example` |
| `VAO` | `vao@arbor-kk.example` | `COMMITTEE_MEMBER` | `committee@arbor-kk.example` |
| `TAHSILDAR` | `tahsildar@arbor-kk.example` | `DISTRICT_COLLECTOR` | `collector@arbor-kk.example` |
| `DFO_OFFICE_CLERK` | `clerk@arbor-kk.example` | `SUB_COLLECTOR` | `subcollector@arbor-kk.example` |
| `FRO` | `fro@arbor-kk.example` | `ADMIN` | `admin@arbor-kk.example` |

### Sample Walkthroughs
1. **Public QR Verification:** Open `http://localhost:5173/verify/ORD-2026-1001` without logging in to verify non-PII status and validity.
2. **Route A (`KKH42-2026-1001`, Approved Active):** Log felling as `APPLICANT` -> Post-Felling Verify as `FRO` -> Issue Transit Permit PDF+QR as `DFO` -> Verify Replanting & Close File.
3. **Route B (`KKH42-2026-2002`, Hill Area Committee):** Add EE Agriculture Soil Note as `COMMITTEE_MEMBER` -> Record Resolution PDF as `COMMITTEE_SECRETARY` -> Issue final Order PDF as `DISTRICT_COLLECTOR` (`DFO` is blocked).
4. **Route C (`KKH42-2026-3003`, Sandalwood Depot):** Transit permit is refused (`400 SANDALWOOD_TRANSIT_PROHIBITED`); complete via `FRO` **Sandalwood Depot Handover**.
5. **Route D (`KKH42-2026-4004`, Utility Agency):** Record compensation valuation/objection as `LANDOWNER` alongside parallel Revenue & Forest verification.
6. **Hardware Telemetry Simulator:**
   ```bash
   node simulator/simulate.js --device D001 --scenario chainsaw     # HIGH Socket.IO alert + snapshot + clip
   node simulator/simulate.js --device D002 --scenario permitted    # Matched inside ORD-2026-1001 geofence
   node simulator/simulate.js --device D001 --scenario false-alarm  # Suppressed at LOW
   node simulator/simulate.js --device D003 --scenario offline      # Triggers 15m offline watchdog
   ```

---

## Automated Verification

```bash
npm test
```

Verified integration coverage (`16 passed / 0 failed` across `7 suites` in `server/tests/pipeline.test.js` & `server/tests/workflow.test.js`):
- Table-driven RBAC refusals across all 13 roles + territorial jurisdiction boundaries
- End-to-end happy paths for `ROUTE_A`, `ROUTE_B`, `ROUTE_C`, and `ROUTE_D`
- Consent hash voiding on tree modification & Co-Owner NOC blocking
- `REVENUE_VERIFIED` & Inspection stage gates
- Enumeration mismatch detection & unauthorized felling flags + wage hiding
- Clerk query SLA pause/resume & SLA breach sweeps
- SHA-256 `AuditLog` tamper detection
- Sandalwood transit permit refusal
- HMAC-SHA256 replay protection, multi-signal scoring, `2dsphere` geofencing, escalation & offline watchdogs
