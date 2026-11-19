# R3 Fitness Studio — Automated Gym Membership Control System

A full-stack Progressive Web App (PWA) built to manage gym memberships, automate fee reminders and birthday/festival wishes via WhatsApp, generate pixel-exact digital payment receipts delivered via EmailJS and WhatsApp, and synchronize member records in real time across desktop and mobile devices.

---

## Core Features

- **Real-Time Cloud & Excel Sync:** Bi-directional synchronization with **Supabase** (`Cloud Live`) alongside `.xlsx` Excel import/export and local browser fallback.
- **Member Lifecycle Management:** Full CRUD operations with Gender tracking (`Male`, `Female`, `Other`), automated expiry date calculation, and custom membership tier support.
- **Official Digital Payment Receipts:** Live interactive receipt card preview with PNG rendering (`html-to-image`), Supabase Storage hosting, and 1-click automated HTML/PNG email dispatch via **EmailJS**.
- **Single-Window WhatsApp Dispatch:** Streamlined routing via native `whatsapp://` desktop protocol or single-tab Web WhatsApp mode to eliminate browser tab clutter across renewal alerts, birthday wishes, and festival greetings.
- **Mobile & Desktop PWA:** Installable on Android, iOS, and Windows with offline caching, PIN/lock screen security, and audit logging.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Database & Storage:** Supabase (PostgreSQL, Row-Level Security, Public Storage Buckets)
- **Email Automation:** `@emailjs/browser`
- **Utilities:** `html-to-image` (PNG receipt generation), `xlsx` (SheetJS Excel sync)
- **Hosting:** Netlify

---

## Environment Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/PAWANKRISHNA28/r3-fitness-studio.git](https://github.com/PAWANKRISHNA28/r3-fitness-studio.git)
   cd r3-fitness-studio
