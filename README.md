# CloudWise — Service-Model & Cloud Cost Advisor

CloudWise is a full-stack serverless web application (**25VA302 — Problem 2**) for evaluating cloud service models, estimating monthly workload costs from hourly traffic profiles, comparing saved scenarios, and running break-even and mixed-plan analysis.

## Core Features
- **Workload Cost Estimator:** Models users, storage (GB), monthly egress (GB), 24-hour request-rate traffic profiles, IaaS VM sizing, and compliance constraints (OS-level control, data residency, multi-institution sharing).
- **Saved Scenarios & Comparison:** Save scenarios in MongoDB and compare any two side by side via `/api/compare?a=<id>&b=<id>`.
- **Rules & Templates:** Exposes decision rules (`/api/rules`) and traffic templates (`/api/templates`), plus break-even and mixed-plan analysis.
- **Multi-Tenant Audit Trail:** Role-based access (Admin & Tenant) with tenant-scoped `EventLog` records.

## Tech Stack
Node.js · Express · Mongoose · MongoDB Atlas · Vercel Serverless Functions · Vanilla HTML/CSS/JS

## Setup & Deployment
1. Install backend dependencies:
   ```bash
   cd Backend
   npm install
