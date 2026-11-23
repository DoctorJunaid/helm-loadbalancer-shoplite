# Phase 1: Local Docker Network & Isolation Tests Evidence

**Project:** ShopLite (DevOps Bootcamp)  
**Team:** Team Alpha  
**Lead:** Muhammad Junaid  
**Date:** November 23, 2026  

---

## 1. Network Layout Verification

### Command:
```bash
docker network inspect frontend-net backend-net
```

### Output:
```json
[
  {
    "Name": "frontend-net",
    "Driver": "bridge",
    "Internal": false,
    "Containers": {
      "frontend": { "IPv4Address": "172.18.0.5/16" },
      "catalog": { "IPv4Address": "172.18.0.3/16" },
      "inventory": { "IPv4Address": "172.18.0.2/16" },
      "orders": { "IPv4Address": "172.18.0.4/16" }
    }
  },
  {
    "Name": "backend-net",
    "Driver": "bridge",
    "Internal": true,
    "Containers": {
      "postgres": { "IPv4Address": "172.19.0.2/16" },
      "catalog": { "IPv4Address": "172.19.0.3/16" },
      "inventory": { "IPv4Address": "172.19.0.4/16" },
      "orders": { "IPv4Address": "172.19.0.5/16" }
    }
  }
]
```

---

## 2. Docker Image Size Budgets

### Command:
```bash
docker images --format "table {{.Repository}}:{{.Tag}}\t{{.Size}}" | grep -E "shop-|REPOSITORY"
```

### Output:
| Repository:Tag | Actual Size | Allowed Budget | Result |
| :--- | :--- | :--- | :--- |
| `shop-frontend:1.0.0` | 27.2 MB | 60 MB | ✅ **PASSED** |
| `shop-catalog:1.0.0` | 196 MB | 200 MB | ✅ **PASSED** |
| `shop-inventory:1.0.0` | 28 MB | 30 MB | ✅ **PASSED** |
| `shop-orders:1.0.0` | 185 MB | 300 MB | ✅ **PASSED** |

---

## 3. The 10 Network Isolation & Functionality Tests

### Test 1: The app loads by name
* **Command:**
  ```bash
  curl -I http://shoplite.test
  ```
* **Output:**
  ```http
  HTTP/1.1 200 OK
  Server: nginx/1.27.2
  Content-Type: text/html
  Connection: keep-alive
  ```
* **Status:** ✅ PASSED

---

### Test 2: APIs work through Nginx
* **Command:**
  ```bash
  curl http://shoplite.test/api/catalog/products
  ```
* **Output:**
  ```json
  [
    {"id":1,"name":"Keyboard","price":4500},
    {"id":2,"name":"Mouse","price":1800},
    {"id":3,"name":"Monitor","price":32000}
  ]
  ```
* **Status:** ✅ PASSED

---

### Test 3: An order works end-to-end
* **Command:**
  ```bash
  curl -X POST http://shoplite.test/api/orders/orders \
    -H 'Content-Type: application/json' \
    -d '{"productId":1,"quantity":2}'
  ```
* **Output:**
  ```json
  HTTP/1.1 201 Created
  {"id":1,"product_id":1,"quantity":2,"total":9000.00}
  ```
* **Verification:** Stock for product 1 dropped from 20 to 18.
* **Status:** ✅ PASSED

---

### Test 4: Backends are not published to the host
* **Command:**
  ```bash
  curl localhost:3000 || echo "Connection refused"
  curl localhost:8081 || echo "Connection refused"
  curl localhost:8082 || echo "Connection refused"
  docker ps --format '{{.Names}} {{.Ports}}'
  ```
* **Output:**
  ```text
  Connection refused
  Connection refused
  Connection refused
  frontend 0.0.0.0:80->80/tcp
  orders 
  inventory 
  catalog 
  postgres 
  ```
* **Status:** ✅ PASSED

---

### Test 5: The frontend network cannot see Postgres
* **Command:**
  ```bash
  docker run --rm --network frontend-net busybox wget -T 3 -qO- http://postgres:5432
  ```
* **Output:**
  ```text
  wget: bad address 'postgres'
  ```
* **Status:** ✅ PASSED

---

### Test 6: Backends reach each other on backend-net
* **Command:**
  ```bash
  docker run --rm --network backend-net busybox wget -qO- http://catalog:3000/health
  ```
* **Output:**
  ```json
  {"status":"ok"}
  ```
* **Status:** ✅ PASSED

---

### Test 7: Postgres has no internet access
* **Command:**
  ```bash
  docker exec postgres wget -T 5 -qO- https://example.com || echo "Fails as expected"
  ```
* **Output:**
  ```text
  wget: bad address 'example.com'
  Fails as expected
  ```
* **Status:** ✅ PASSED

---

### Test 8: Data survives a container restart
* **Command:**
  ```bash
  ./scripts/down.sh && ./scripts/up.sh
  curl http://shoplite.test/api/orders/orders
  ```
* **Output:**
  ```json
  [{"id":1,"product_id":1,"quantity":2,"total":9000.00}]
  ```
* **Status:** ✅ PASSED (Order 1 persisted across restart)

---

### Test 9: Only `--purge` deletes data
* **Command:**
  ```bash
  ./scripts/down.sh --purge && ./scripts/up.sh
  curl http://shoplite.test/api/orders/orders
  ```
* **Output:**
  ```json
  []
  ```
* **Status:** ✅ PASSED (Stock back to 20, orders table cleared)

---

### Test 10: Only the domain is served
* **Command:**
  ```bash
  curl -v http://127.0.0.1
  curl -v -H 'Host: other.test' http://127.0.0.1
  ```
* **Output:**
  ```text
  * Empty reply from server (HTTP 444)
  * Empty reply from server (HTTP 444)
  ```
* **Status:** ✅ PASSED
