# ShopLite Kubernetes Verification Tests

- **Repository:** https://github.com/DoctorJunaid/k8-shoplite
- **Date:** 2026-12-01T06:53:45+05:00
- **Cluster context:** `shoplite`
- **Frontend:** `http://192.168.49.2:30080`
- **Calico CNI detected:** `true`

## Test 1: Everything is up
**Expected:** 9 Pods ready; frontend is NodePort 80:30080, others ClusterIP; PVC Bound

```bash
$ kubectl get pods,svc,pvc,networkpolicy -n shoplite
NAME                             READY   STATUS    RESTARTS       AGE
pod/catalog-7fd56b4dc4-f49t4     1/1     Running   2 (39s ago)    7h56m
pod/catalog-7fd56b4dc4-qmfmv     1/1     Running   1 (111s ago)   7h56m
pod/frontend-6f7df4df7c-98f8w    1/1     Running   3 (100s ago)   7h56m
pod/frontend-6f7df4df7c-q4cts    1/1     Running   3 (100s ago)   7h56m
pod/inventory-5f964ff9dc-clwc7   1/1     Running   0              7h56m
pod/inventory-5f964ff9dc-k9rj5   1/1     Running   0              7h56m
pod/orders-6f96677b4c-h8c4v      1/1     Running   1 (51s ago)    7h56m
pod/orders-6f96677b4c-qhcbq      1/1     Running   1 (51s ago)    7h56m
pod/postgres-0                   1/1     Running   0              7h56m

NAME                TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)        AGE
service/catalog     ClusterIP   10.109.206.3     <none>        3000/TCP       7h56m
service/frontend    NodePort    10.110.126.231   <none>        80:30080/TCP   7h56m
service/inventory   ClusterIP   10.97.144.132    <none>        8081/TCP       7h56m
service/orders      ClusterIP   10.100.212.163   <none>        8082/TCP       7h56m
service/postgres    ClusterIP   10.96.161.75     <none>        5432/TCP       7h56m

NAME                                    STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/data-postgres-0   Bound    pvc-b82de8ba-669a-49bf-ab7d-e3b8a07e1ec0   1Gi        RWO            standard       <unset>                 7h56m

NAME                                                   POD-SELECTOR    AGE
networkpolicy.networking.k8s.io/allow-catalog          app=catalog     7h56m
networkpolicy.networking.k8s.io/allow-frontend         app=frontend    7h56m
networkpolicy.networking.k8s.io/allow-inventory        app=inventory   7h56m
networkpolicy.networking.k8s.io/allow-orders           app=orders      7h56m
networkpolicy.networking.k8s.io/default-deny-ingress   <none>          7h56m
networkpolicy.networking.k8s.io/postgres-policy        app=postgres    7h56m
```
**Exit code:** `0`

## Test 2: The app loads on the node port
**Expected:** HTTP 200 OK

```bash
$ curl -sI http://192.168.49.2:30080
HTTP/1.1 200 OK
Server: nginx/1.27.2
Date: Tue, 01 Dec 2026 01:53:46 GMT
Content-Type: text/html
Content-Length: 747
Last-Modified: Mon, 30 Nov 2026 06:50:49 GMT
Connection: keep-alive
ETag: "6b0d1cc9-2eb"
Accept-Ranges: bytes

```
**Exit code:** `0`

## Test 3: APIs work through the frontend
**Expected:** JSON list of 3 products

```bash
$ curl -s http://192.168.49.2:30080/api/catalog/products
[{"id":1,"name":"Keyboard","price":4500},{"id":2,"name":"Mouse","price":1800},{"id":3,"name":"Monitor","price":32000}]
```
**Exit code:** `0`

## Test 4: An order works end to end
**Expected:** 201 Created; stock for product 1 drops by 2

```bash
$ curl -is -X POST http://192.168.49.2:30080/api/orders/orders -H 'Content-Type: application/json' -d '{"productId":1,"quantity":2}' && echo '' && curl -s http://192.168.49.2:30080/api/inventory/stock/1
HTTP/1.1 201 
Server: nginx/1.27.2
Date: Tue, 01 Dec 2026 01:53:50 GMT
Content-Type: application/json
Transfer-Encoding: chunked
Connection: keep-alive

{"id":1,"productId":1,"quantity":2,"total":9000.00,"createdAt":"2026-12-01T01:53:49.976958"}
{"productId":1,"quantity":18}
```
**Exit code:** `0`

## Test 5: Only the frontend is exposed
**Expected:** One line: shoplite frontend ... 80:30080/TCP

```bash
$ kubectl get svc -A | grep NodePort
shoplite      frontend     NodePort    10.110.126.231   <none>        80:30080/TCP             7h56m
```
**Exit code:** `0`

## Test 6: A stray Pod can't reach a backend
**Expected:** download timed out (exit code != 0)

```bash
$ kubectl run tmp -n shoplite --rm -i --restart=Never --image=busybox:1.37 -- wget -T 3 -qO- http://catalog:3000/health
wget: download timed out
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/tmp, falling back to streaming logs: unable to upgrade connection: container tmp not found in pod tmp_shoplite
wget: download timed out
pod "tmp" deleted from shoplite namespace
pod shoplite/tmp terminated (Error)
```
**Exit code:** `1`

## Test 7: The frontend can reach a backend
**Expected:** {"status":"ok"}

```bash
$ kubectl exec -n shoplite deploy/frontend -- wget -qO- http://catalog:3000/health
{"status":"ok"}
```
**Exit code:** `0`

## Test 8: The frontend can't reach Postgres
**Expected:** download timed out (exit code != 0)

```bash
$ kubectl exec -n shoplite deploy/frontend -- wget -T 3 -qO- http://postgres:5432
wget: download timed out
command terminated with exit code 1
```
**Exit code:** `1`

## Test 9: Postgres has no internet
**Expected:** Fails / times out (exit code != 0)

```bash
$ kubectl exec -n shoplite postgres-0 -- wget -T 5 -qO- https://example.com
wget: bad address 'example.com'
command terminated with exit code 1
```
**Exit code:** `1`

## Test 10: Pods heal themselves
**Expected:** New catalog Pods appear and API keeps working

```bash
$ kubectl delete pod -n shoplite -l app=catalog && kubectl wait --for=condition=Ready pod -l app=catalog -n shoplite --timeout=90s && curl -s http://192.168.49.2:30080/api/catalog/products
pod "catalog-7fd56b4dc4-f49t4" deleted from shoplite namespace
pod "catalog-7fd56b4dc4-qmfmv" deleted from shoplite namespace
pod/catalog-7fd56b4dc4-5vkz6 condition met
pod/catalog-7fd56b4dc4-v8b5h condition met
[{"id":1,"name":"Keyboard","price":4500},{"id":2,"name":"Mouse","price":1800},{"id":3,"name":"Monitor","price":32000}]
```
**Exit code:** `0`

## Test 11: Data survives a Pod restart
**Expected:** Order from Test 4 is still present after postgres-0 restart

```bash
$ kubectl delete pod -n shoplite postgres-0 && kubectl wait --for=condition=Ready pod/postgres-0 -n shoplite --timeout=90s && curl -s http://192.168.49.2:30080/api/orders/orders
pod "postgres-0" deleted from shoplite namespace
pod/postgres-0 condition met
[{"id":1,"productId":1,"quantity":2,"total":9000.00,"createdAt":"2026-12-01T01:53:49.976958"}]
```
**Exit code:** `0`

## Test 12: Rollout and rollback
**Expected:** rollout status succeeds both times; previous revision restored

```bash
$ kubectl rollout restart deploy/frontend -n shoplite && kubectl rollout status deploy/frontend -n shoplite && kubectl rollout undo deploy/frontend -n shoplite && kubectl rollout status deploy/frontend -n shoplite
deployment.apps/frontend restarted
Waiting for deployment spec update to be observed...
Waiting for deployment "frontend" rollout to finish: 0 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
deployment "frontend" successfully rolled out
Warning: resource deployments/frontend was previously managed with 'kubectl apply'. Rolling back will not update the kubectl.kubernetes.io/last-applied-configuration annotation, which may cause unexpected behavior on future 'kubectl apply' operations. Consider using 'kubectl apply' with your previous configuration file instead.
deployment.apps/frontend rolled back
Waiting for deployment spec update to be observed...
Waiting for deployment "frontend" rollout to finish: 0 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "frontend" rollout to finish: 1 old replicas are pending termination...
deployment "frontend" successfully rolled out
```
**Exit code:** `0`
