#!/usr/bin/env bash
set -uo pipefail

# Runs the 12 ShopLite Kubernetes verification tests (PDF section 5.3)
# and saves commands + output to docs/evidence/k8s-tests.md.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_FILE="${REPO_ROOT}/docs/evidence/k8s-tests.md"
mkdir -p "$(dirname "$OUT_FILE")"

# Auto-detect FRONTEND (<node-ip>:30080) if not already exported.
if [[ -z "${FRONTEND:-}" ]]; then
  if command -v minikube >/dev/null 2>&1 && minikube ip -p shoplite >/dev/null 2>&1; then
    FRONTEND="$(minikube ip -p shoplite):30080"
  else
    NODE_IP="$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')"
    FRONTEND="${NODE_IP}:30080"
  fi
fi

HAS_CALICO=false
if kubectl get pods -n kube-system 2>/dev/null | grep -qi calico; then
  HAS_CALICO=true
fi

log() { echo "$*" | tee -a "$OUT_FILE"; }

run_test() {
  local num="$1" title="$2" expected="$3" cmd="$4"
  log ""
  log "## Test ${num}: ${title}"
  log "**Expected:** ${expected}"
  log ""
  log '```bash'
  log "\$ ${cmd}"
  local out rc
  out="$(eval "$cmd" 2>&1)"
  rc=$?
  log "${out}"
  log '```'
  log "**Exit code:** \`${rc}\`"
}

cat > "$OUT_FILE" <<EOF
# ShopLite Kubernetes Verification Tests

- **Date:** $(date -Iseconds)
- **Cluster context:** \`$(kubectl config current-context)\`
- **Frontend:** \`http://${FRONTEND}\`
- **Calico CNI detected:** \`${HAS_CALICO}\`
EOF

# Test 1: Everything is up
run_test 1 "Everything is up" \
  "9 Pods ready; frontend is NodePort 80:30080, others ClusterIP; PVC Bound" \
  "kubectl get pods,svc,pvc,networkpolicy -n shoplite"

# Test 2: The app loads on the node port
run_test 2 "The app loads on the node port" \
  "HTTP 200 OK" \
  "curl -sI http://${FRONTEND}"

# Test 3: APIs work through the frontend
run_test 3 "APIs work through the frontend" \
  "JSON list of 3 products" \
  "curl -s http://${FRONTEND}/api/catalog/products"

# Test 4: An order works end to end
run_test 4 "An order works end to end" \
  "201 Created; stock for product 1 drops by 2" \
  "curl -is -X POST http://${FRONTEND}/api/orders/orders -H 'Content-Type: application/json' -d '{\"productId\":1,\"quantity\":2}' && echo '' && curl -s http://${FRONTEND}/api/inventory/stock/1"

# Test 5: Only the frontend is exposed
run_test 5 "Only the frontend is exposed" \
  "One line: shoplite frontend ... 80:30080/TCP" \
  "kubectl get svc -A | grep NodePort"

# Test 6: A stray Pod can't reach a backend (requires Calico)
if [[ "$HAS_CALICO" == "true" ]]; then
  run_test 6 "A stray Pod can't reach a backend" \
    "download timed out (exit code != 0)" \
    "kubectl run tmp -n shoplite --rm -i --restart=Never --image=busybox:1.37 -- wget -T 3 -qO- http://catalog:3000/health"
else
  log ""
  log "## Test 6: A stray Pod can't reach a backend"
  log "> **SKIPPED on kind:** \`kindnet\` ignores NetworkPolicies. Re-run this script on Minikube (\`--cni=calico\`)."
fi

# Test 7: The frontend can reach a backend
run_test 7 "The frontend can reach a backend" \
  '{"status":"ok"}' \
  "kubectl exec -n shoplite deploy/frontend -- wget -qO- http://catalog:3000/health"

# Test 8: The frontend can't reach Postgres (requires Calico)
if [[ "$HAS_CALICO" == "true" ]]; then
  run_test 8 "The frontend can't reach Postgres" \
    "download timed out (exit code != 0)" \
    "kubectl exec -n shoplite deploy/frontend -- wget -T 3 -qO- http://postgres:5432"
else
  log ""
  log "## Test 8: The frontend can't reach Postgres"
  log "> **SKIPPED on kind:** \`kindnet\` ignores NetworkPolicies. Re-run this script on Minikube (\`--cni=calico\`)."
fi

# Test 9: Postgres has no internet (requires Calico)
if [[ "$HAS_CALICO" == "true" ]]; then
  run_test 9 "Postgres has no internet" \
    "Fails / times out (exit code != 0)" \
    "kubectl exec -n shoplite postgres-0 -- wget -T 5 -qO- https://example.com"
else
  log ""
  log "## Test 9: Postgres has no internet"
  log "> **SKIPPED on kind:** \`kindnet\` ignores NetworkPolicies. Re-run this script on Minikube (\`--cni=calico\`)."
fi

# Test 10: Pods heal themselves
run_test 10 "Pods heal themselves" \
  "New catalog Pods appear and API keeps working" \
  "kubectl delete pod -n shoplite -l app=catalog && kubectl wait --for=condition=Ready pod -l app=catalog -n shoplite --timeout=90s && curl -s http://${FRONTEND}/api/catalog/products"

# Test 11: Data survives a Pod restart
run_test 11 "Data survives a Pod restart" \
  "Order from Test 4 is still present after postgres-0 restart" \
  "kubectl delete pod -n shoplite postgres-0 && kubectl wait --for=condition=Ready pod/postgres-0 -n shoplite --timeout=90s && curl -s http://${FRONTEND}/api/orders/orders"

# Test 12: Rollout and rollback
run_test 12 "Rollout and rollback" \
  "rollout status succeeds both times; previous revision restored" \
  "kubectl rollout restart deploy/frontend -n shoplite && kubectl rollout status deploy/frontend -n shoplite && kubectl rollout undo deploy/frontend -n shoplite && kubectl rollout status deploy/frontend -n shoplite"

echo ""
echo "Done! Evidence saved to: ${OUT_FILE}"
