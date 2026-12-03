# ShopLite

A tiny online shop split into five containers. The application is deliberately
minimal; the real work in this project is the Docker / AWS / CI side.

| Service   | Folder               | Stack                  | Port | Table      | Endpoints                                                     |
|-----------|----------------------|------------------------|------|------------|---------------------------------------------------------------|
| frontend  | `frontend/`          | React (Vite)           | 80   | –          | UI; calls `/api/<service>/...`                                |
| catalog   | `catalog-service/`   | Node.js + Express      | 3000 | `products` | `GET /health`, `GET /products`, `GET /products/:id`, `POST /products` |
| inventory | `inventory-service/` | Go, `net/http`         | 8081 | `stock`    | `GET /health`, `GET /stock/:productId`, `POST /stock/reserve` |
| orders    | `order-service/`     | Java 21, Spring Boot   | 8082 | `orders`   | `GET /health`, `GET /orders`, `POST /orders`                  |
| postgres  | –                    | `postgres:17-alpine`   | 5432 | all three  | –                                                             |

`POST /orders {"productId":1,"quantity":2}` → orders asks catalog for the price
(unknown product → `400`), asks inventory to reserve stock (not enough → `409`),
then saves the order with `total = price × quantity` and returns `201`.

## Configuration

Every value comes from the environment; see [`.env.example`](.env.example).
Copy it to `.env` (git-ignored) and set real values.

## Running without Docker (for app development only)

Needs Postgres, Node 22+, Go 1.26, Java 21 + Maven.

```bash
# 1. database
createdb shopdb && psql -d shopdb -f db/init.sql

# 2. backends (each in its own terminal, with DB_* exported)
cd catalog-service && npm install && npm start            # :3000
cd inventory-service && go run .                           # :8081
cd order-service && mvn spring-boot:run                    # :8082

# 3. frontend: Vite proxies /api/* to the backends like nginx will
cd frontend && npm install && npm run dev                  # :5173
```

The inventory binary also supports `inventory-service -healthcheck`, which
calls its own `/health` and exits 0/1, for use in a distroless `HEALTHCHECK`.

## TODO (the actual project)

- [ ] Dockerfiles + `.dockerignore` for each service
- [ ] `frontend/nginx.conf` (template with `SERVER_NAME`, `/api/*` proxying, default `444` server)
- [ ] `scripts/up.sh`, `scripts/down.sh`
- [ ] `scripts/push.sh`, `scripts/deploy.sh`
- [ ] `.github/workflows/ci.yml`, `deploy.yml`
- [ ] `docs/evidence/`

## Kubernetes Deployment (`k8s/`)

Repository: https://github.com/DoctorJunaid/k8-shoplite

ShopLite runs in the `shoplite` namespace with 9 Pods: `postgres-0` (`StatefulSet` + `1Gi` PVC), 2 replicas each for `catalog`, `inventory`, `orders`, and `frontend`, and `NetworkPolicy` isolation enforced by Calico.

### 1. Prepare the Cluster

```bash
minikube start -p shoplite --driver=docker --cni=calico --nodes=3 --kubernetes-version=v1.37.0
export FRONTEND="$(minikube ip -p shoplite):30080"
```

### 2. Create the Namespace & Secrets

Never commit real Secrets to Git (see [`docs/secrets.example.yaml`](docs/secrets.example.yaml) for the dummy shape):

```bash
kubectl apply -f k8s/00-namespace.yaml

# Database credentials
kubectl create secret generic shoplite-db \
  --namespace=shoplite \
  --from-literal=POSTGRES_USER=shop \
  --from-literal=POSTGRES_PASSWORD=<your-password> \
  --from-literal=POSTGRES_DB=shopdb \
  --from-literal=DB_USER=shop \
  --from-literal=DB_PASSWORD=<your-password>

# ECR image pull secret (expires every 12 hours; re-run to refresh)
kubectl create secret docker-registry ecr-pull \
  --namespace=shoplite \
  --docker-server=<AWS_ACCOUNT_ID>.dkr.ecr.<AWS_REGION>.amazonaws.com \
  --docker-username=AWS \
  --docker-password="$(aws ecr get-login-password --region <AWS_REGION>)"
```

*(If running locally without ECR, load the local images with `minikube -p shoplite image load <image>`.)*

### 3. Deploy & Open the Shop

```bash
kubectl apply -f k8s/
kubectl get pods -n shoplite -w
```

Wait until all 9 Pods show `Running` and `READY 1/1`, then access the shop:

```bash
# On a remote VM, forward port 8080 from your laptop:
ssh -N -L 8080:$(minikube ip -p shoplite):30080 YOU@VM_IP
# Then open http://localhost:8080 (or http://$FRONTEND locally)
```

### 4. Verify & Tear Down

```bash
# Run all 12 verification tests and save output to docs/evidence/k8s-tests.md
./scripts/k8s-test.sh

# Tear down the entire ShopLite deployment
kubectl delete namespace shoplite
```

![ShopLite on Kubernetes](docs/evidence/screenshots/k8s-shop.jpg)

## Helm + MetalLB + Traefik Ingress (`charts/shoplite/`)

Repository: https://github.com/DoctorJunaid/helm-loadbalancer-shoplite

### Architecture & Routing
* **MetalLB (`metallb-system`):** Assigns `LoadBalancer` IP `172.20.0.200` from `first-pool` (`172.20.0.200-172.20.0.250`) to Traefik.
* **Traefik (`traefik`):** Routes HTTP traffic to internal `ClusterIP` Services:
  * **Domain-based:** `shop.local` $\rightarrow$ `frontend:80` | `api.shop.local` $\rightarrow$ backend services
  * **Path-based (`api.shop.local`):** `/products` $\rightarrow$ `catalog:3000`, `/stock` $\rightarrow$ `inventory:8081`, `/orders` $\rightarrow$ `orders:8082`
* **Helm (`charts/shoplite/`):** Packages `01-config.yaml` through `50-network-policies.yaml` with configurable `values.yaml` (`replicas`, `images`, `frontendService.type`, `ingress`).

### Deploy, Upgrade & Rollback with Helm
```bash
helm lint charts/shoplite
helm upgrade --install shoplite ./charts/shoplite --namespace shoplite --create-namespace
helm upgrade shoplite ./charts/shoplite -n shoplite --set replicas.catalog=3
helm history shoplite -n shoplite
helm rollback shoplite 1 -n shoplite
```

![ShopLite via Traefik Ingress](docs/evidence/screenshots/helm-ingress-shop.png)

## Part 2: Load Balancing, Autoscaling & Nightly Backups

### 1. Traefik (`LoadBalancer`) + `metrics-server` Setup
```bash
# MetalLB IP pool (k8s/metallb/address-pool.yaml) + Traefik (LoadBalancer)
kubectl apply -f k8s/metallb/
helm install traefik traefik/traefik --namespace traefik --create-namespace
export LB=$(kubectl get svc -n traefik traefik -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
echo "$LB shoplite.test" | sudo tee -a /etc/hosts

# metrics-server (on kind/local clusters, add --kubelet-insecure-tls)
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
```

### 2. Deploy & Run Load Test (`HPA`)
```bash
kubectl apply -f k8s/
kubectl get hpa -n shoplite

# Start loadgen (1 Pod) and watch HPAs scale 2 -> 5 replicas
kubectl scale deployment loadgen -n shoplite --replicas=1
kubectl get hpa -n shoplite -w

# Stop loadgen and watch HPAs shrink back to 2 (60s stabilization window)
kubectl scale deployment loadgen -n shoplite --replicas=0
```

> **Why no HPA for Postgres?** Adding more Pods to a single-primary Postgres database does not scale writes — two Postgres Pods writing to the same `ReadWriteOnce` volume corrupt data, and independent Pods without replication diverge.

### 3. Trigger & Restore a Backup (`CronJob`)
```bash
# Trigger manual backup now (scheduled nightly at 02:00 Asia/Karachi; keeps newest 7)
kubectl create job --from=cronjob/db-backup db-backup-now -n shoplite
kubectl logs -n shoplite job/db-backup-now

# Restore latest dump from db-backups PVC into a fresh database (restore_check)
gunzip -c /backups/shopdb-<timestamp>.sql.gz | psql -h postgres -U shop -d restore_check
```

### 4. Helm Chart (`charts/shoplite/`)
```bash
helm lint charts/shoplite -f charts/shoplite/values-local.yaml
helm upgrade --install shoplite ./charts/shoplite -f ./charts/shoplite/values-local.yaml -n shoplite
```
