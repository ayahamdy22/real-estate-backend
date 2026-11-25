# 📋 Software Requirements Specification (SRS)
**Project:** Multi-Tenant Real Estate SaaS CRM  
**Version:** 1.0  

---

## 1. Purpose & Scope
The Real Estate SaaS CRM enables real estate brokerages and agencies to manage their sales teams, track client leads through the sales pipeline, organize property inventory, log client communications, and schedule follow-up tasks within an isolated multi-tenant cloud environment.

---

## 2. User Roles & Personas
1. **`OWNER`:** The creator of the company workspace. Holds unrestricted access to billing, company settings, staff, leads, and properties.
2. **`ADMIN`:** Operations manager responsible for managing staff accounts, configuring lead sources/areas, and overseeing all CRM data.
3. **`SALES_MANAGER`:** Team lead who monitors all company leads, assigns leads to agents, and tracks team follow-ups and deals.
4. **`SALES_AGENT`:** Field or inside sales representative who manages their assigned leads, logs calls/meetings, schedules follow-ups, and views available properties.

---

## 3. Functional Requirements

### FR-1: Tenant Onboarding & Authentication
- **FR-1.1:** A new agency shall register by creating a `Company` record and an initial `OWNER`/`ADMIN` `User` account atomically.
- **FR-1.2:** Users shall authenticate via email and password to receive a signed JWT containing `userId`, `companyId`, and `role`.
- **FR-1.3:** All protected endpoints shall reject unauthenticated requests with `401 Unauthorized`.

### FR-2: Lead Management
- **FR-2.1:** Users shall create leads with contact details, budget range (`budgetMin`, `budgetMax`), preferred `PropertyType`, bedroom requirements, and `LeadSource`.
- **FR-2.2:** The system shall prevent duplicate active leads with the same `phone` or `email` within the same `companyId` and return `409 Conflict` indicating the existing lead and assigned agent.
- **FR-2.3:** Users shall search leads by `name`, `phone`, or `email`, filter by `status` or `ownerId`, sort results, and paginate responses.
- **FR-2.4:** Deleting a lead shall perform a soft delete (`deletedAt` timestamp) to preserve historical audit trails.

### FR-3: Interactions & Follow-Ups
- **FR-3.1:** Agents shall log interactions (`CALL`, `WHATSAPP`, `EMAIL`, `MEETING`, `NOTE`) linked to a specific lead.
- **FR-3.2:** Logging an interaction shall automatically update the lead's `lastContactAt` timestamp within a database transaction.
- **FR-3.3:** Agents shall schedule future follow-ups (`dueAt`) with status `PENDING`.
- **FR-3.4:** Completing (`COMPLETED`) or cancelling (`CANCELLED`) a follow-up shall record `completedAt` and automatically recalculate the lead's `nextFollowUpAt` based on the earliest remaining `PENDING` follow-up.

### FR-4: Property Inventory & Lead Matching
- **FR-4.1:** Authorized roles shall create and manage properties with price, area, property type, bedrooms, bathrooms, size (`sizeSqm`), and status (`AVAILABLE`, `RESERVED`, `SOLD`, `RENTED`, `INACTIVE`).
- **FR-4.2:** The system shall support linking properties to companies with partner types (`BROKER`, `DEVELOPER`, `AGENCY`, `OWNER`) and commission structures (`PERCENTAGE`, `FIXED`).
- **FR-4.3:** The system shall track property-specific lead actions (`SHARED`, `VIEWED`, `VIEWING_SCHEDULED`, `RESERVED`, etc.) and match leads to suitable properties (`LeadPropertyMatch`).

---

## 4. Non-Functional Requirements
- **NFR-1 (Tenant Isolation):** Zero cross-tenant data visibility; all queries must filter by `companyId`.
- **NFR-2 (Data Integrity):** Multi-entity operations (e.g., logging an interaction + creating a follow-up + updating lead timestamps) must execute inside ACID database transactions.
- **NFR-3 (Performance):** Database tables shall maintain composite indexes on `(companyId, status)`, `(companyId, ownerId)`, and `(companyId, nextFollowUpAt)` for fast filtering.
- **NFR-4 (Reliability & Error Handling):** All validation, authorization, and database constraint errors must return consistent, human-readable HTTP status codes (`400`, `401`, `403`, `404`, `409`).