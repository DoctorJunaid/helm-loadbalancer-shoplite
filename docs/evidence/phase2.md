# Phase 2: CI/CD, AWS ECR & Live Production Deployment Evidence

**Project:** ShopLite (DevOps Bootcamp)  
**Team:** Team Alpha  
**Lead:** Muhammad Junaid  
**Live URL:** https://shoplite.muhammadjunaid.dev  
**EC2 VM:** `16.192.186.124` (`eu-north-1`)  
**Date:** November 23, 2026  

---

## 1. CI Pipeline (`ci.yml`) — Hadolint & Multi-Image Size Budgets

**Workflow Run:** https://github.com/DoctorJunaid/shoplite/actions/runs/45151543982 (PR #5, `1m 4s`)  
All 4 `hadolint` checks and all 4 Docker image builds + size budget checks passed:
- `hadolint frontend/Dockerfile`, `catalog-service/Dockerfile`, `inventory-service/Dockerfile`, `order-service/Dockerfile`
- `build frontend` (`28s`), `build catalog` (`11s`), `build inventory` (`46s`), `build orders` (`1m 2s`)

![CI Workflow Passed](screenshots/ci-workflow-pass.png)

---

## 2. CD / Deploy Pipeline (`deploy.yml`) — OIDC, ECR Push & SSH Rolling Deploy

**Workflow Run:** https://github.com/DoctorJunaid/shoplite/actions/runs/45156072367 (Run #15 on `main` @ `064d5c4`, `2m 11s`)  
Authenticated to AWS via GitHub OIDC (`GitHubActions-ShopLite-ECR` in `eu-north-1`), built and pushed all 4 `linux/amd64` images to private ECR repositories, copied deploy scripts over SSH, ran `/opt/shoplite/deploy.sh`, and passed the smoke test:
- `prepare` (`2s`)
- `push catalog` (`20s`), `push frontend` (`28s`), `push inventory` (`58s`), `push orders` (`1m 9s`)
- `deploy` (`51s`)

![Deploy Workflow Passed](screenshots/deploy-workflow-pass.jpg)

---

## 3. Selective Image Build & Fast ECR Re-Tagging

**Workflow Run:** https://github.com/DoctorJunaid/shoplite/actions/runs/45235769544 (Run #17 on `main` @ `d2f2333`)  
When changes only affect documentation or specific services, unchanged services are not rebuilt. Instead, they are detected and safely re-tagged in AWS ECR in just **5 seconds**, keeping the single-tag contract for deployment:
```text
Run set -euo pipefail
orders unchanged since 99ca03f -> skipping build
Re-tagged shoplite/orders:99ca03f as d2f2333
```

![Selective Build and ECR Re-Tag Passed](screenshots/selective-build-retag-pass.jpg)

---

## 4. Live Production App with HTTPS (`https://shoplite.muhammadjunaid.dev`)

Verified live in browser over HTTPS (Let's Encrypt SSL certificate valid, monthly renewal cronjob configured):
- All 3 backend health badges green: `catalog`, `inventory`, `orders`
- Seeded products loaded (`Keyboard`, `Mouse`, `Monitor`) and live orders placed & persisted in PostgreSQL (`Orders` IDs 1–4)

![Live ShopLite HTTPS](screenshots/live-https-shoplite.png)

---

## 5. Live EC2 Production VM State & Verification Evidence

Executed live on EC2 VM (`16.192.186.124`):

### 5.1 Running Containers & Health Checks (`docker ps`)
All 5 containers are running, healthy, and isolated:
```text
NAMES       IMAGE                                                                      STATUS                   PORTS
frontend    193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/frontend:d2f2333    Up 2 minutes (healthy)   0.0.0.0:80->80/tcp, 0.0.0.0:443->443/tcp
orders      193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/orders:d2f2333      Up 3 minutes (healthy)   8082/tcp
inventory   193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/inventory:d2f2333   Up 3 minutes (healthy)   8081/tcp
catalog     193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/catalog:d2f2333     Up 3 minutes (healthy)   3000/tcp
postgres    postgres:17-alpine                                                         Up 9 hours (healthy)     5432/tcp
```
*Notice: Only ports 80 and 443 are published to the host VM. Postgres and internal service ports are completely isolated within internal Docker networks.*

### 5.2 Production Image Size Compliance on VM (`docker images`)
```text
REPOSITORY                                                         TAG         SIZE
193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/orders      d2f2333     155MB
193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/frontend    d2f2333     27.4MB
193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/inventory   d2f2333     28MB
193411190763.dkr.ecr.eu-north-1.amazonaws.com/shoplite/catalog     d2f2333     196MB
```
All image sizes strictly comply with size budget constraints:
- `frontend`: 27.4 MB (< 60 MB budget)
- `inventory`: 28 MB (< 30 MB budget)
- `orders`: 155 MB (< 300 MB budget)
- `catalog`: 196 MB (< 200 MB budget)

### 5.3 Host Header Enforcement & Bare-IP Rejection
Direct requests to the EC2 bare IP address without the approved hostname `shoplite.muhammadjunaid.dev` are dropped immediately (HTTP 444):
```bash
$ curl -i http://16.192.186.124
curl: (52) Empty reply from server
```

### 5.4 Live API Health Over HTTPS
```bash
$ curl -sS https://shoplite.muhammadjunaid.dev/api/catalog/health
{"status":"ok"}
```

### 5.5 Let's Encrypt SSL Certificate Status
```text
Certificate Name: shoplite.muhammadjunaid.dev
  Domains: shoplite.muhammadjunaid.dev
  Expiry Date: 2027-02-21 08:16:21+00:00 (VALID: 89 days)
  Certificate Path: /etc/letsencrypt/live/shoplite.muhammadjunaid.dev/fullchain.pem
```

---

## 6. GitHub Branch Protection & Governance

**Repository:** `DoctorJunaid/shoplite`  
Branch protection ruleset (`Protect main`) is configured and **Active** on the default branch:
- **Restrict deletions:** Enabled
- **Block force pushes:** Enabled (`git push --force` blocked)
- **Require pull request before merging:** Enabled (requires 1 review approval, dismisses stale approvals on new commits)

![Branch Ruleset Active](screenshots/github-branch-ruleset-active.png)

---

## 7. AWS ECR Repositories Configuration

Configured in AWS Region `eu-north-1`:
- Private Repositories:
  - `shoplite/frontend`
  - `shoplite/catalog`
  - `shoplite/inventory`
  - `shoplite/orders`
- **Tag Immutability:** Enabled (tags cannot be overwritten; new SHA tags are deployed per commit)
- **Image Scanning:** Scan on push enabled
- **Lifecycle Policy:** Retains the 10 most recent images to optimize storage
