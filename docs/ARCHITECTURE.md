# System Architecture — Multi-Tenant Real Estate CRM SaaS

## 1. Architectural Pattern: Modular Monolith
The backend is built using **NestJS** following a **Modular Monolith** architecture. Each business domain is encapsulated in its own module with strict boundaries, clear DTO validation contracts, and dependency injection, allowing seamless extraction into microservices if future scaling demands it.

```text
src/
├── auth/                # JWT authentication, registration (tenant onboarding), login
├── company/             # Tenant profile management (OWNER / ADMIN)
├── users/               # Staff management, role assignment, account suspension
├── leads/               # Lead lifecycle, preferred areas, assignment & pipeline
├── properties/          # Property inventory, multi-company listing, image uploads
├── areas/               # Geographic areas scoped per tenant
├── lead-sources/        # Acquisition channels scoped per tenant
├── interactions/        # Communication logs (Call, WhatsApp, Email, Meeting)
├── follow-ups/          # Scheduled tasks + automated CRON overdue detection
├── property-matching/   # Weighted scoring engine & property-lead interactions
├── analytics/           # Role-scoped KPIs, pipeline breakdown & agent leaderboard
├── health/              # Liveness & database connectivity probe (/health)
├── prisma/              # Global PrismaService & database lifecycle management
└── common/              # Guards (RolesGuard), Decorators, Filters, API Features
2. Multi-Tenancy & Data Isolation Strategy
The system uses a Shared Database, Shared Schema multi-tenant model with Row-Level Tenant Isolation:

Every tenant-owned entity (User, Lead, Area, LeadSource, FollowUp, Interaction) carries a mandatory companyId foreign key.

Upon authentication, the JwtStrategy injects { userId, companyId, role } into request.user via the @CurrentUser() decorator.

Every database query explicitly filters by user.companyId, preventing cross-tenant data leakage (IDOR protection).

Shared Inventory Model (PropertyCompany): Properties are decoupled from a single tenant via a many-to-many join table (PropertyCompany), enabling co-brokerage, partner agencies, and commission tracking (PERCENTAGE or FIXED) per company.

3. Authentication & Authorization (RBAC + Data Scoping)
Security operates on two layers:

Role-Based Access Control (RolesGuard + @Roles()):

OWNER: Full tenant control, billing/profile updates, managing ADMIN and OWNER accounts.

ADMIN: Managing users, properties, leads, and company settings.

SALES_MANAGER: Viewing all company leads, reassigning leads, monitoring team analytics.

SALES_AGENT: Restricted operational access.

Row-Level Data Scoping:

When user.role === 'SALES_AGENT', service queries automatically append ownerId: user.userId (for Leads) and userId: user.userId (for Follow-ups/Interactions), isolating each agent's pipeline.

4. Core Business Engines
Smart Property Matching (PropertyMatchingService): Evaluates AVAILABLE company properties against a lead's criteria using a 100-point weighted scoring algorithm:

Property Type match: 35 pts

Budget match (exact range = 35 pts, ±15% tolerance = 20 pts)

Preferred Areas match (LeadPreferredArea): 20 pts

Bedrooms range match: 10 pts

Properties scoring >= 40 are persisted in LeadPropertyMatch with human-readable match reasons.

Automated Follow-Up State Machine: A background CRON job (@nestjs/schedule) runs every 5 minutes to transition PENDING follow-ups past dueAt into OVERDUE status and syncs Lead.nextFollowUpAt.

Parallelized Analytics (AnalyticsService): Uses Promise.all with Prisma groupBy aggregations to compute conversion rates, pipeline distribution, and sales leaderboards in a single round-trip.

5. Production Hardening & Infrastructure
HTTP Security: helmet security headers and strict CORS origin allowlisting.

Rate Limiting: Global @nestjs/throttler (100 req/min) with stricter brute-force protection (5 req/min) on /auth/login and /auth/register.

Containerization: Multi-stage Dockerfile (node:20-alpine) paired with docker-compose.yml orchestrating the NestJS API and MySQL 8.0 over an isolated bridge network with healthcheck-gated startup.