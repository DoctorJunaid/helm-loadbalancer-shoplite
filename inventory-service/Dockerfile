# syntax=docker/dockerfile:1
# Multi-stage build for Go inventory-service (Budget < 30 MB)
FROM golang:alpine AS builder

WORKDIR /app

# Download dependencies first for layer caching
COPY go.mod go.sum ./
RUN go mod download

# Copy source and build minimal statically linked binary
COPY main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-w -s" -o /app/inventory-service .

# Final minimal runner stage
FROM alpine:3.20

# Create unprivileged non-root user
RUN adduser -D -u 1000 appuser

WORKDIR /app
COPY --from=builder --chown=appuser:appuser /app/inventory-service /app/inventory-service

USER appuser

EXPOSE 8081

# Uses built-in -healthcheck flag (Page 6 compliance)
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD /app/inventory-service -healthcheck || exit 1

# Exec-form ENTRYPOINT/CMD
CMD ["/app/inventory-service"]
