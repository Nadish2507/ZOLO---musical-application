# ZOLO Backend (Spring Boot + MySQL 8 + Flyway)

Backend API service for the ZOLO music streaming application, built with **Java 21**, **Spring Boot 3.4.3**, **Spring Security + JWT**, **Spring Data JPA / Hibernate**, **MySQL 8**, and **Flyway** database migrations.

---

## 1. Prerequisites

- **JDK 21** (e.g., Eclipse Temurin / Oracle JDK 21)
- **Apache Maven 3.9+**
- **Docker Desktop** (or Docker Engine with Docker Compose v2) for local MySQL 8

Verify Java and Maven before running commands:

```powershell
java -version
mvn -version
docker --version
docker compose version
```

---

## 2. Environment Setup

Credentials and secrets are loaded via environment variables and are **never hardcoded or committed**.

1. **Root Docker Compose environment (`/.env`)** — from the repository root:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and replace the placeholder values with strong local passwords:
   - `ZOLO_DB_PORT=3307`
   - `ZOLO_DB_NAME=zolo_db`
   - `ZOLO_DB_USERNAME=zolo_user`
   - `ZOLO_DB_PASSWORD=<strong-local-password>`
   - `ZOLO_DB_ROOT_PASSWORD=<strong-root-password>`

2. **Backend runtime environment (`backend/.env`)** — reference [backend/.env.example](.env.example):

   Ensure `ZOLO_DB_URL`, `ZOLO_DB_USERNAME`, `ZOLO_DB_PASSWORD`, and `ZOLO_JWT_SECRET` (at least 32 random bytes) are exported in your shell or loaded from your local ignored `.env` before starting Spring Boot against MySQL.

---

## 3. Starting MySQL 8 with Docker Compose

From the repository root (`D:\Zolo music application`):

```powershell
docker compose up -d
```

Verify container startup and health status (`zolo-mysql` must report `healthy`):

```powershell
docker compose ps
docker inspect --format "{{.State.Health.Status}}" zolo-mysql
```

Optional MySQL shell check:

```powershell
docker exec -it zolo-mysql mysqladmin ping -h 127.0.0.1 -u zolo_user -p
```

---

## 4. Flyway Migrations & Hibernate Validation

Hibernate schema auto-generation is disabled (`spring.jpa.hibernate.ddl-auto=validate`). Flyway owns all DDL changes under `backend/src/main/resources/db/migration/`:

- `V1__init_auth_and_users.sql` — `roles`, `users`, `user_roles`, `refresh_tokens`, default `ROLE_USER` / `ROLE_ADMIN` seed rows.
- `V2__init_music_catalogue.sql` — `artists`, `genres`, `albums`, `songs`, `song_artists` (ordered multi-artist primary/featured credits), `song_genres`, and catalog/lifecycle indexes.
- `V3__init_playlists_and_library.sql` — `playlists`, `playlist_songs`, `liked_songs`, `followed_artists`, `listening_history`.
- `V4__init_discovery_and_release_workflow.sql` — `music_sources`, `catalog_import_jobs`, `external_releases`, `release_submissions`.

Flyway automatically runs pending migrations on application startup and records checksums in `flyway_schema_history`.

---

## 5. Running the Backend Locally

1. Ensure MySQL (`zolo-mysql`) is running and healthy.
2. Export the required environment variables in PowerShell (using the same DB credentials as root `.env`):

   ```powershell
   $env:SPRING_PROFILES_ACTIVE = "dev"
   $env:ZOLO_DB_URL = "jdbc:mysql://localhost:3307/zolo_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&connectionTimeZone=UTC"
   $env:ZOLO_DB_USERNAME = "zolo_user"
   $env:ZOLO_DB_PASSWORD = "<same-password-as-root-env>"
   $env:ZOLO_JWT_SECRET = "<at-least-32-byte-secret>"
   ```

3. Start Spring Boot from `backend/`:

   ```powershell
   mvn spring-boot:run
   ```

4. Check health endpoint:

   - `GET http://localhost:8080/api/health`

---

## 6. Running Automated Tests

The `test` profile uses H2 configured in MySQL compatibility mode (`MODE=MySQL;DATABASE_TO_LOWER=TRUE`) with **Flyway enabled** and `spring.jpa.hibernate.ddl-auto=validate`:

```powershell
cd backend
mvn clean test package
```

---

## 7. Stopping & Resetting Safely

- **Stop container while preserving database data** (keeps named volume `zolo_mysql_data`):

  ```powershell
  docker compose down
  ```

- **Restart later without losing data:**

  ```powershell
  docker compose up -d
  ```

- **Wipe all local MySQL data (destructive!):**

  ```powershell
  docker compose down -v
  ```

---

## 8. Troubleshooting

- **Docker pipe error (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`):**
  Docker Desktop is not running. Launch **Docker Desktop**, wait until the Engine status says running, then retry `docker compose up -d`.
- **Port `3306` already in use:**
  Either stop any local Windows MySQL service using port `3306`, or change `ZOLO_DB_PORT` in root `.env` (and update `ZOLO_DB_URL` accordingly).
- **Flyway validation / Hibernate `ddl-auto=validate` error:**
  Never edit an already-applied migration SQL file after running it locally; create a new versioned migration (`V5__...sql`), or in local dev recreate the fresh database volume with `docker compose down -v`.
- **JWT secret startup failure:**
  Ensure `ZOLO_JWT_SECRET` is at least 32 characters/bytes when running `dev` or production profiles.
