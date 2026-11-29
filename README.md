# 🏢 Multi-Tenant Real Estate CRM SaaS (Backend)

A production-ready, multi-tenant Real Estate CRM API built with **NestJS**, **TypeScript**, **Prisma ORM**, and **MySQL**. Designed for real estate brokerages and agencies to manage leads, property inventories, agent assignments, automated follow-ups, smart property matching, and sales analytics.

---

## ✨ Key Features

- **Multi-Tenant Architecture:** Strict row-level data isolation per company (`companyId`) with co-brokerage property sharing (`PropertyCompany`).
- **Authentication & RBAC:** JWT authentication with 4 role tiers (`OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_AGENT`), account suspension checks, and agent-level data scoping.
- **Lead & Pipeline Management:** Full lead lifecycle (`INQUIRY` → `WON` / `LOST`), preferred areas (`LeadPreferredArea`), lead reassignment with audit logs, and advanced filtering/pagination.
- **Smart Property Matching Engine:** 100-point weighted scoring algorithm matching leads to available properties by type, budget (±15% tolerance), preferred areas, and bedrooms.
- **Interactions & Automated Follow-Ups:** Communication logging (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`) and scheduled follow-ups with a background CRON job marking missed tasks as `OVERDUE`.
- **Real-Time Analytics & Leaderboard:** Role-aware KPIs (conversion rate, pipeline breakdown, lead sources) and sales agent performance rankings.
- **Production Hardened:** Configured with Helmet, CORS, Throttler rate limiting, Swagger UI (`/api/docs`), Health Check (`/health`), and Docker Compose.

---

## 🛠️ Tech Stack

- **Framework:** NestJS v11 (TypeScript)
- **Database & ORM:** MySQL 8.0 & Prisma ORM
- **Authentication:** Passport JWT & Bcrypt
- **Validation:** `class-validator` & `class-transformer`
- **Documentation:** Swagger / OpenAPI (`@nestjs/swagger`)
- **Background Jobs:** `@nestjs/schedule`
- **Containerization:** Docker & Docker Compose

---

## 🚀 Getting Started (Local Development)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/ayahamdy22/real-estate-backend.git
cd real-estate-backend
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory based on `.env.example`:
```env
NODE_ENV=development
PORT=3000
DATABASE_URL="mysql://root:password@localhost:3306/real_estate_crm"
JWT_SECRET="your_super_secret_jwt_key"
JWT_EXPIRES_IN="7d"
ALLOWED_ORIGINS="http://localhost:3000,http://localhost:5173"
ENABLE_SWAGGER=true
```

### 3. Run Database Migrations & Seed
```bash
npx prisma migrate dev
npx prisma db seed
```

### 4. Start the Server
```bash
npm run start:dev
```
- **API Base URL:** `http://localhost:3000`
- **Swagger Docs:** `http://localhost:3000/api/docs`
- **Health Check:** `http://localhost:3000/health`

---

## 🐳 Running with Docker

To spin up both **MySQL 8.0** and the **NestJS API** containers:
```bash
docker compose up -d --build
```

---

## 📚 Core API Endpoints

| Module | Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/auth/register` | Register a new company & Owner account | Public (Throttled) |
| **Auth** | `POST` | `/auth/login` | Authenticate & receive JWT token | Public (Throttled) |
| **Company** | `GET / PATCH` | `/company/profile` | View or update company details | Owner, Admin |
| **Users** | `GET / POST` | `/users` | Manage company staff & roles | Owner, Admin |
| **Leads** | `GET / POST` | `/leads` | List (filtered/paginated) or create leads | All Roles (Scoped) |
| **Leads** | `PATCH` | `/leads/:id/assign` | Reassign lead to a sales agent | Owner, Admin, Manager |
| **Properties** | `GET / POST` | `/properties` | Manage property listings & commissions | All Roles |
| **Matching** | `POST` | `/matching/leads/:id/run` | Run 100-pt property matching engine | All Roles (Scoped) |
| **Follow-Ups** | `GET / POST` | `/follow-ups` | Schedule & track client follow-ups | All Roles (Scoped) |
| **Analytics** | `GET` | `/analytics/overview` | Dashboard KPIs & pipeline stats | All Roles (Scoped) |
| **Analytics** | `GET` | `/analytics/sales-performance` | Sales team leaderboard | Owner, Admin, Manager |
| **Health** | `GET` | `/health` | Server & database health status | Public |

---

## 📖 Architecture

For detailed system design, multi-tenancy isolation, and database schema decisions, see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 👩‍💻 Author

**Aya Hamdy** — Backend Software Engineer  
- GitHub: [@ayahamdy22](https://github.com/ayahamdy22)