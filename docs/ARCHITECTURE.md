# 🏗️ Real Estate SaaS - System Architecture & Engineering Specs

## 1. System Overview & Vision
This project is an enterprise-grade Multi-Tenant Real Estate CRM and Management SaaS system built with **NestJS**, **Prisma ORM**, and **MySQL 8**.

The architecture is designed as a **Modular Monolith** (`/src/auth`, `/src/leads`, `/src/interactions`, `/src/follow-ups`, `/src/properties`, `/src/prisma`, `/src/common`) to ensure domain isolation, high maintainability, and seamless future extraction into microservices if scale demands it.

---

## 2. Tech Stack & Key Libraries
- **Framework:** NestJS (Node.js) with TypeScript.
- **Database:** MySQL 8 (Cloud-hosted on Aiven).
- **ORM:** Prisma ORM.
- **Authentication:** JWT (JSON Web Tokens) with Passport-JWT strategies.
- **Validation:** `class-validator` & `class-transformer` for strict DTO payload inspection.
- **API Documentation:** OpenAPI / Swagger UI.

---

## 3. Multi-Tenancy & Data Isolation Strategy
To operate as a B2B SaaS platform, the backend enforces strict Multi-Tenancy at the database and service layers:
- **Model:** Shared Database, Shared Schema with row-level isolation via `companyId`.
- **Token-Based Context:** `companyId` is never trusted from client request bodies. `JwtStrategy` extracts `userId`, `companyId`, and `role` from the verified JWT token and injects them via `@CurrentUser()`.
- **Query Enforcement:** Every database query includes `where: { companyId, deletedAt: null }` to prevent cross-tenant data leaks.
- **Tenant-Scoped Uniqueness:** Duplicate checks (e.g., Lead phone/email) are scoped per `companyId`, allowing different real estate agencies on the platform to manage the same prospect independently.

---

## 4. Request Lifecycle & Infrastructure Pipeline
Every HTTP request passes through a standardized NestJS execution pipeline:
1. **`JwtAuthGuard`:** Validates the `Bearer` token and attaches the active user payload to the request.
2. **`RolesGuard` (RBAC):** Verifies the user's `UserRole` against endpoint permissions.
3. **`ValidationPipe`:** Strips non-whitelisted properties (`whitelist: true`), transforms types (`transform: true`), and validates DTO constraints.
4. **Service Layer & `PrismaApiFeatures`:** Constructs dynamic, SQL-injection-safe Prisma queries (`search`, `filter`, `sort`, `paginate`) and wraps multi-table operations in `prisma.$transaction()` for atomicity.
5. **`AllExceptionsFilter`:** Global exception handler converting `AppError`, `HttpException`, and Prisma errors (`P2002`, `P2003`, `P2025`) into unified JSON error responses.

---

## 5. System Modules Breakdown

1. **Auth & Identity Module (`/src/auth`):** Company onboarding (`register`), `login`, JWT issuance, and staff invitations.
2. **Company & Subscriptions Module (`/src/company`):** Tenant profile settings and SaaS plan limits (max users, max leads).
3. **Users Module (`/src/users`):** Team management, role assignment, and account statuses (`ACTIVE`, `INVITED`, `SUSPENDED`).
4. **Leads Module (`/src/leads`):** Full CRM pipeline (`INQUIRY` ➡️ `QUALIFIED` ➡️ `SERIOUS` ➡️ `VIEWING` ➡️ `NEGOTIATION` ➡️ `WON` / `LOST` / `ARCHIVED`), budget/bedroom preferences, preferred areas, and soft deletion.
5. **Properties Module (`/src/properties`):** Real estate inventory (`APARTMENT`, `VILLA`, `TOWNHOUSE`, etc.), pricing, areas, images, partner commissions (`PropertyCompany`), and lead-property matching (`LeadPropertyMatch`).
6. **Interactions & Follow-ups Module (`/src/interactions`, `/src/follow-ups`):** Communication logs (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, `NOTE`) and scheduled tasks (`PENDING`, `COMPLETED`, `CANCELLED`, `OVERDUE`) synchronized automatically with `lastContactAt` and `nextFollowUpAt`.

---

## 6. RBAC (Role-Based Access Control) Matrix

| Feature / Domain Module | `OWNER` | `ADMIN` | `SALES_MANAGER` | `SALES_AGENT` |
| :--- | :---: | :---: | :---: | :---: |
| **Company Settings & Billing** | ✅ Full | ❌ Read Only | ❌ | ❌ |
| **User & Staff Management** | ✅ Full | ✅ Full | ❌ Read Only | ❌ |
| **Leads (All Company Leads)** | ✅ Full | ✅ Full | ✅ Full | ❌ Assigned Only |
| **Lead Assignment** | ✅ Full | ✅ Full | ✅ Full | ❌ |
| **Properties Inventory** | ✅ Full | ✅ Full | ✅ Full | 👁️ Read Only |
| **Interactions & Follow-ups** | ✅ Full | ✅ Full | ✅ Full | ✅ Own Leads |

---

## 7. Standardized API Response Formats

### Single Resource Response (`200` / `201`)
```json
{
  "id": 1,
  "companyId": 4,
  "name": "Mido",
  "status": "INQUIRY"
}
```

### Paginated Collection Response (`200 OK`)
```json
{
  "status": "success",
  "results": 1,
  "total": 1,
  "page": 1,
  "totalPages": 1,
  "data": []
}
```

### Error Response (`400`, `401`, `403`, `404`, `409`)
```json
{
  "status": "fail",
  "message": "Descriptive error message"
}
```