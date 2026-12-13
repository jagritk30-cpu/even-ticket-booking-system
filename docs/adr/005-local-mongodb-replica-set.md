# ADR-005: Local & CI MongoDB Replica-Set Setup

## Context

1. The assessment forbids using an in-memory database as the application database.
2. ADR-004 relies on MongoDB multi-document transactions, which MongoDB only supports on replica sets (not standalone `mongod`).

## Decision

Run a **persistent single-node MongoDB replica set (`rs0`)** via `docker-compose.yml` for local development and integration testing, and configure a matching single-node replica set service in GitHub Actions CI.

- `docker-compose.yml` starts `mongo:7` with `--replSet rs0 --bind_ip_all` backed by a named persistent volume (`mongo_data`).
- A healthcheck automatically initiates `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "localhost:27017" }] })` when uninitialized.
- `.env.example` provides `MONGODB_URI=mongodb://localhost:27017/event_booking?replicaSet=rs0`.

## Justification

- Mirrors production MongoDB Atlas behavior (where replica sets are always active).
- Guarantees integration tests exercise real persistent storage and real multi-document transactions without mocking the database engine.
