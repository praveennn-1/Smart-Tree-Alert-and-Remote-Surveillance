# KKH-42: Digital Tree-Cutting Permission & Monitoring Platform

**Pilot:** Padmanabhapuram Sub-Collector's Office, Kanniyakumari District, Tamil Nadu  
**Built by:** Team Fine-Tuners

## Quick Start (Zero External Setup)

```bash
npm run install:all
npm run dev
```

- **Frontend (React + Vite + Tailwind CSS):** http://localhost:5173
- **Backend (Node.js + Express + Seeded JSON Store):** http://localhost:3001

Or build and run in single-server production mode:

```bash
npm run build
npm start
```

## Live Demo Role Switcher
Use the sticky **Role Switcher** banner at the top to switch instantly between:
1. **Applicant Portal** — Dynamic legal verification docs (Citizen / Institution / Govt Dept), geo-tagged photo upload, AI Tree Evidence & Count Analyzer, and Worker Roster registration.
2. **Field & Revenue Officials** — Sequential approval chain (`VAO -> Tahsildar -> [Optional Forest Dept] -> Sub-Collector`), CSPRNG Randomized Inspector Assignment, DSC SHA-256 signatures, and Printable QR-Coded Cutting Permit.
3. **Check-Post & Transit** — Load examination, AI Load vs. Permit Comparator (Red/Amber/Green anomaly detection), Digital Transit Pass (QR + Simulated Live GPS Route), Check-Post inspection, and Import/Export customs clearance.
4. **Admin, Audit & AI Control Room** — Tamper-proof SHA-256 hash-chained audit trail with live integrity verification, simulated edge-sensor acoustic/ANPR alerts, and Printable Physical Office Register Copy (`Form TC/KKH-42`).

## Pre-Seeded Kanniyakumari Sample Cases
- `KKH42-2026-0101` — **Pending VAO Check** (Individual Citizen: Selvamani Nadar, Thuckalay)
- `KKH42-2026-0102` — **Ready for Sub-Collector Approval** (Institution: St. Xavier's Educational Trust, Kuzhithurai; VAO, Tahsildar & Forest NOC complete)
- `KKH42-2026-0103` — **In Transit with AI Load Discrepancy Flag** (Govt Dept: PWD Highways; 16 loaded logs vs 12 permitted trees flagged **RED** at Kaliyakkavilai Check-Post)
- `KKH42-2026-0104` — **Cleared & Completed** (Individual Estate: Meenakshi Sundaram, Thiruvattar; DBT paid, cleared at Colachel Port Customs Gate)
# Smart-Tree-Alert-and-Remote-Surveillance
