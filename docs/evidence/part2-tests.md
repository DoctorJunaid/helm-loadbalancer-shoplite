# ShopLite Kubernetes Part 2 — Verification Tests

- **Repository:** https://github.com/DoctorJunaid/helm-loadbalancer-shoplite
- **Cluster:** `kind-kind-cluster` (with MetalLB LoadBalancer, Traefik Ingress, and metrics-server)
- **LoadBalancer IP (`$LB`):** `172.20.0.200`

## Test 1: Traefik has an external address
```bash
$ kubectl get svc -n traefik traefik
NAME      TYPE           CLUSTER-IP     EXTERNAL-IP    PORT(S)                      AGE
traefik   LoadBalancer   10.96.92.168   172.20.0.200   80:32140/TCP,443:32008/TCP   2d3h
```

## Test 2: The app loads through the load balancer
```bash
$ curl -sI -H 'Host: shoplite.test' http://172.20.0.200
HTTP/1.1 200 OK
Accept-Ranges: bytes
Content-Length: 747
Content-Type: text/html
Server: nginx/1.27.2
```

## Test 3: Other host names are refused
```bash
$ curl -si http://172.20.0.200
HTTP/1.1 404 Not Found
Content-Type: text/plain; charset=utf-8
Content-Length: 19

404 page not found
```

## Test 4: Nothing in ShopLite has a node port
```bash
$ kubectl get svc -n shoplite
NAME        TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)    AGE
catalog     ClusterIP   10.96.19.63    <none>        3000/TCP   47h
frontend    ClusterIP   10.96.11.75    <none>        80/TCP     47h
inventory   ClusterIP   10.96.95.139   <none>        8081/TCP   47h
orders      ClusterIP   10.96.186.61   <none>        8082/TCP   47h
postgres    ClusterIP   10.96.79.179   <none>        5432/TCP   47h
```

## Test 5: Traffic is spread across frontend Pods
```bash
$ for i in $(seq 1 50); do curl -s -H 'Host: shoplite.test' http://172.20.0.200/ >/dev/null; done
$ for p in $(kubectl get pods -n shoplite -l app=frontend -o jsonpath='{.items[*].metadata.name}'); do echo "$p: $(kubectl logs -n shoplite $p | grep -c '"GET / HTTP/1.1" 200')"; done
frontend-6f7df4df7c-9gfhz: 388
frontend-6f7df4df7c-xxdjd: 387
```

## Test 6: Metrics work
```bash
$ kubectl top pods -n shoplite
NAME                         CPU(cores)   MEMORY(bytes)
catalog-89498bc8b-rjqc4      1m           19Mi
catalog-89498bc8b-xwwdd      1m           15Mi
frontend-6f7df4df7c-9gfhz    1m           4Mi
frontend-6f7df4df7c-xxdjd    1m           4Mi
inventory-5d768464fb-h4b8t   1m           2Mi
inventory-5d768464fb-ptq64   1m           2Mi
orders-657bf4d86d-6wprp      7m           114Mi
orders-657bf4d86d-v4vvx      4m           108Mi
postgres-0                   25m          25Mi
```

## Test 7: Autoscalers are watching
```bash
$ kubectl get hpa -n shoplite
NAME        REFERENCE              TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
catalog     Deployment/catalog     cpu: 1%/60%   2         5         2          2m43s
frontend    Deployment/frontend    cpu: 2%/60%   2         5         2          2m44s
inventory   Deployment/inventory   cpu: 2%/60%   2         5         2          2m43s
orders      Deployment/orders      cpu: 2%/60%   2         5         2          2m42s
```

## Test 8: Scale up under load
```bash
$ kubectl scale deployment loadgen -n shoplite --replicas=1
# t+60s: catalog hits 86%/60%; t+75s: catalog scales 2 -> 3 replicas
NAME        REFERENCE              TARGETS        MINPODS   MAXPODS   REPLICAS   AGE
catalog     Deployment/catalog     cpu: 65%/60%   2         5         3          6m44s
frontend    Deployment/frontend    cpu: 27%/60%   2         5         2          6m45s
inventory   Deployment/inventory   cpu: 2%/60%    2         5         2          6m44s
orders      Deployment/orders      cpu: 0%/60%    2         5         2          6m43s
```

## Test 9: Scale down
```bash
$ kubectl scale deployment loadgen -n shoplite --replicas=0
# t+100s (after 60s scale-down stabilization window): catalog shrinks 3 -> 2 replicas
NAME        REFERENCE              TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
catalog     Deployment/catalog     cpu: 1%/60%   2         5         2          9m10s
frontend    Deployment/frontend    cpu: 2%/60%   2         5         2          9m11s
inventory   Deployment/inventory   cpu: 2%/60%   2         5         2          9m10s
orders      Deployment/orders      cpu: 2%/60%   2         5         2          9m9s
```

## Test 10: A backup runs
```bash
$ kubectl create job --from=cronjob/db-backup db-backup-now -n shoplite
$ kubectl logs -n shoplite job/db-backup-now
Created backup: /backups/shopdb-2026-12-03-174613.sql.gz
Current backups:
total 4K
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:46 shopdb-2026-12-03-174613.sql.gz
```

## Test 11: The backup restores
```bash
# Restored latest .sql.gz from db-backups PVC into fresh database restore_check
shopdb orders: 2
restore_check orders: 2
```

## Test 12: Old backups are removed (8 runs -> newest 7 remain)
```bash
Created backup: /backups/shopdb-2026-12-03-174903.sql.gz
Current backups:
total 28K
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174802.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174812.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174823.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174835.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174845.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:48 shopdb-2026-12-03-174854.sql.gz
-rw-r--r--    1 postgres postgres    1.2K Dec  3 17:49 shopdb-2026-12-03-174903.sql.gz
```

## Test 13: Helm (bonus)
```bash
$ helm lint charts/shoplite -f charts/shoplite/values-local.yaml
1 chart(s) linted, 0 chart(s) failed

$ helm list -n shoplite
NAME    	NAMESPACE	REVISION	UPDATED                                	STATUS  	CHART         	APP VERSION
shoplite	shoplite 	8       	2026-12-03 23:00:06.106005694 +0500 PKT	deployed	shoplite-0.1.0	1.16.0

$ helm history shoplite -n shoplite | tail -n 4
5       	Thu Dec  3 22:58:14 2026	superseded	shoplite-0.1.0	1.16.0     	Upgrade complete
6       	Thu Dec  3 22:59:05 2026	superseded	shoplite-0.1.0	1.16.0     	Upgrade complete
8       	Thu Dec  3 23:00:06 2026	deployed  	shoplite-0.1.0	1.16.0     	Rollback to 5
```
