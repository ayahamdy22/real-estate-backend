# 🏢 Real Estate SaaS CRM - Backend API

An enterprise-grade, multi-tenant Real Estate CRM & Property Management backend built with **NestJS**, **Prisma ORM**, and **MySQL 8**. Designed with strict tenant isolation (`companyId`), Role-Based Access Control (RBAC), and standardized error handling.

---

## 🛠️ Tech Stack

- **Framework:** NestJS (TypeScript)
- **Database:** MySQL 8 (Local)
- **ORM:** Prisma ORM
- **Authentication:** Passport-JWT (`JwtAuthGuard` + `@CurrentUser()` decorator)
- **Validation:** `class-validator` & `class-transformer`
- **Architecture:** Modular Monolith with Shared Database / `companyId` isolation

---

## 🚀 Project Setup & Installation

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables
Create a `.env` file in the root directory and configure the following variables:
```env
DATABASE_URL="mysql://root:@localhost:3306/real_estate_db"
JWT_SECRET="your_super_secret_jwt_key"
PORT=3000

```

### 3. Database Migration & Prisma Client
```bash
npx prisma generate
npx prisma migrate dev
```

### 4. Run the Application
```bash
# Development (watch mode)
npm run start:dev

# Production mode
npm run start:prod

# Open Prisma Studio (Database GUI)
npx prisma studio
```

---

## 📡 Implemented API Endpoints

### 🔐 Auth Module (`/auth`)

#### Register Company & Owner/Admin
- **Endpoint:** `POST /auth/register`
- **Body:**
```json
{
  "companyName": "Skyline Real Estate",
  "companyEmail": "info@skyline.com",
  "userName": "Aya Bandary",
  "userEmail": "aya@skyline.com",
  "password": "Password123!"
}
```

#### User Login
- **Endpoint:** `POST /auth/login`
- **Body:**
```json
{
  "email": "aya@skyline.com",
  "password": "Password123!"
}
```
- **Response (`200 OK`):** Returns `access_token` (use as `Bearer <token>` in `Authorization` header).

---

### 🎯 Leads Module (`/leads`) — *Protected (`Bearer Token`)*

- `POST /leads` — Create a new lead (prevents duplicate phone/email within the same company -> `409 Conflict`).
- `GET /leads` — Get paginated, filtered, and sorted leads (`?search=Mido&status=INQUIRY&page=1&limit=10&sort=-createdAt`).
- `GET /leads/:id` — Get single lead details with owner, source, interactions, and follow-ups.
- `PATCH /leads/:id` — Update lead details.
- `DELETE /leads/:id` — Soft delete a lead (`deletedAt`).

---

### 📞 Interactions & Follow-ups (`/interactions` & `/follow-ups`) — *Protected*

- `POST /interactions` — Log a call, WhatsApp, email, or meeting (automatically updates `lastContactAt` & optionally schedules a `FollowUp` inside a Prisma transaction).
- `GET /interactions/lead/:leadId` — Get full communication timeline for a specific lead.
- `POST /follow-ups` — Schedule a future follow-up task.
- `GET /follow-ups` — List follow-ups with filtering (`?status=PENDING`).
- `PATCH /follow-ups/:id/status` — Mark follow-up as `COMPLETED` or `CANCELLED` and sync `nextFollowUpAt` on the lead.

---

## 📚 Project Documentation

- [System Architecture & Specs](./docs/ARCHITECTURE.md)
- [Software Requirements Specification (SRS)](./docs/SRS.md)

---

## 👩‍💻 Author

- **Aya Bandary**