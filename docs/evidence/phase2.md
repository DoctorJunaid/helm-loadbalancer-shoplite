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

## 3. Live Production App with HTTPS (`https://shoplite.muhammadjunaid.dev`)

Verified live in browser over HTTPS (Let's Encrypt SSL certificate valid, monthly renewal cronjob configured):
- All 3 backend health badges green: `catalog`, `inventory`, `orders`
- Seeded products loaded (`Keyboard`, `Mouse`, `Monitor`) and live orders placed & persisted in PostgreSQL (`Orders` IDs 1–4)

![Live ShopLite HTTPS](screenshots/live-https-shoplite.png)

---

## 4. Remaining Evidence *(To Be Added Tomorrow)*

- [ ] **AWS ECR Repositories & Scan Results:** Screenshot/output showing all 4 private repos (`shoplite/frontend`, `shoplite/catalog`, `shoplite/inventory`, `shoplite/orders`) with immutable tags, scan-on-push enabled, and 10-image lifecycle policy.
- [ ] **EC2 VM Runtime & Network Checks:** Output of `docker ps`, `docker images`, `curl -I http://16.192.186.124` (bare IP dropped with 444), and SSL certificate expiry check.
- [ ] **Rollback Walkthrough:** Command + output showing rollback to a previous commit tag (`IMAGE_TAG=<prev-sha> /opt/shoplite/deploy.sh`) and verification.
- [ ] **Selective Image Rebuild Verification (PR #6):** Screenshot of `deploy.yml` run after modifying a single service, showing the other 3 services skipping build and re-tagging in ECR.
