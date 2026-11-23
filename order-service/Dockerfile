# syntax=docker/dockerfile:1
# Multi-stage build for Java 21 Spring Boot order-service (Budget < 300 MB)
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder

WORKDIR /app

# Download dependencies first for layer caching
COPY pom.xml ./
RUN mvn dependency:go-offline -B

# Copy source and build executable fat JAR
COPY src/ ./src/
RUN mvn clean package -DskipTests

# Build a minimal custom JRE with jlink to guarantee < 300 MB budget
RUN "$JAVA_HOME/bin/jlink" \
    --add-modules java.base,java.logging,java.naming,java.desktop,java.management,java.security.jgss,java.instrument,java.sql,jdk.unsupported \
    --strip-debug \
    --no-man-pages \
    --no-header-files \
    --compress=2 \
    --output /javaruntime

# Final minimal Alpine runner
FROM alpine:3.20

ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="${JAVA_HOME}/bin:${PATH}"

# Copy custom slim runtime from builder
COPY --from=builder /javaruntime /opt/java/openjdk

# Non-root user
RUN adduser -D -u 1000 appuser

WORKDIR /app
COPY --from=builder --chown=appuser:appuser /app/target/order-service.jar /app/order-service.jar

USER appuser

EXPOSE 8082

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:8082/health || exit 1

# Exec-form CMD
CMD ["java", "-jar", "/app/order-service.jar"]
