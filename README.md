# ShopLite - Multi-Service App with Docker, AWS ECR and GitHub Actions

DevOps Bootcamp Project &middot; **Team Alpha**

---

## 👥 Team Members & Responsibilities

| # | Name | Role | Core Ownership | Jira Tasks |
|---|------|------|----------------|------------|
| 1 | **Muhammad Junaid** | **Team Lead & App Architect** | Multi-service core implementation, multi-stage Dockerfiles, image optimization budgets, local network orchestration (`up.sh`, `down.sh`), isolation validation tests (1.5), and instructor demo lead. | `ALP-28`, `ALP-29`, `ALP-30`, `ALP-31`, `ALP-38` |
| 2 | **Muhammad Adnan** | **GitHub & CI/CD Lead** | Repository structure, branch protection on `main`, pull request review gates, `.github/workflows/ci.yml` (hadolint, matrix build, budget validator), AWS OIDC integration, and `.github/workflows/deploy.yml`. | `ALP-32`, `ALP-33`, `ALP-34` |
| 3 | **Khitab Ullah** | **Server & Infrastructure Lead** | AWS EC2 (Ubuntu 24.04 LTS, `t3.medium`), Elastic IP, DNS A record, security groups (port 80 public, port 22 restricted), AWS ECR private repositories setup, VM directory structure (`/opt/shoplite/`), IAM role, and VM `deploy.sh`. | `ALP-35`, `ALP-36`, `ALP-37` |

---

## 🏗️ Architecture Overview

ShopLite is split across **5 containers** and **2 Docker networks**:
* `frontend-net`: Bridge network connecting the Nginx frontend proxy and backend services.
* `backend-net`: Internal network (`--internal`) connecting backend services and PostgreSQL.

```
                      +-------------------+
                      |      Browser      |
                      |  (shoplite.test)  |
                      +---------+---------+
                                | (port 80)
                                v
                      +-------------------+
                      |     frontend      |
                      |   React + Nginx   |
                      +----+---------+----+
                           |         |
          [frontend-net]   |         |
         +-----------------+         +-----------------+
         |                                             |
         v                                             v
+-----------------+   [backend-net]   +-----------------+   [backend-net]   +-----------------+
| catalog-service | <================ |  order-service  | =================>|inventory-service|
| Node.js / 3000  |                   |   Java / 8082   |                   |    Go / 8081    |
+--------+--------+                   +--------+--------+                   +--------+--------+
         |                                     |                                     |
         +-------------------------------------+-------------------------------------+
                                               |
                                        [backend-net]
                                               |
                                               v
                                      +-----------------+
                                      |    postgres     |
                                      |  postgres:17    |
                                      | (Internal Only) |
                                      +-----------------+
```

---

## 📁 Repository Structure

```
shoplite/
├── frontend/               # React (Vite) + Nginx proxy
├── catalog-service/        # Node.js 26 + Express (Port 3000, table: products)
├── inventory-service/      # Go 1.26, net/http (Port 8081, table: stock)
├── order-service/          # Java 21, Spring Boot (Port 8082, table: orders)
├── db/                     # PostgreSQL initialization schema
│   └── init.sql
├── scripts/
│   ├── up.sh              # Phase 1: Local stack startup with health gates
│   ├── down.sh            # Phase 1: Stack teardown (keeps volume unless --purge)
│   ├── push.sh            # Phase 2: Build, tag with Git SHA, push to ECR
│   └── deploy.sh          # Phase 2: Rolling update on the cloud VM
├── .github/workflows/
│   ├── ci.yml             # PR gate: Hadolint + image matrix build + size checks
│   └── deploy.yml         # Merge to main: ECR push + SSH deploy to VM
├── docs/evidence/
│   ├── phase1-tests.md    # 10 network isolation tests output
│   └── phase2.md          # VM verification, ECR tags, and pipeline runs
├── .env.example
├── .gitignore
└── README.md
```

---

## 🎯 Image Size Budgets

| Image Name | Max Allowed Budget | Base Strategy |
|------------|-------------------|---------------|
| `shop-frontend` | 60 MB | Multi-stage build $\rightarrow$ `nginx:alpine` |
| `shop-catalog` | 200 MB | Multi-stage build $\rightarrow$ `node:alpine` |
| `shop-inventory` | 30 MB | Multi-stage build $\rightarrow$ `scratch` or `alpine` |
| `shop-orders` | 300 MB | Multi-stage build $\rightarrow$ `eclipse-temurin:21-jre-alpine` |

---

## 📌 Jira Project & Board

* **Project:** ShipIt Team Alpha (`ALP`)
* **Board:** ALP board (`Board ID: 3`)
* **Epic:** `ALP-28: ShopLite: Multi-Service App with Docker, AWS ECR & GitHub Actions`
