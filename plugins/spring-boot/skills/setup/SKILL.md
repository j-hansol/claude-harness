---
name: setup
description: Spring Boot 앱에 하네스 플랫폼 설정을 설치한다. Spring Boot 개발 규칙(.claude/rules/spring-boot.md), harness.json의 에이전트·명령·계층 규칙, 헥사고날 클린 아키텍처 골격과 ArchUnit 테스트를 설치한다. /core:init 이 Spring Boot 앱마다 호출하거나 사용자가 /spring-boot:setup <app id> 로 실행할 때 사용.
argument-hint: "<app id>"
---

# Spring Boot 플랫폼 설정

대상 app id: $ARGUMENTS

이 스킬의 기본 디렉터리(Base directory)의 `templates/`를 `<templates>`라 한다. 이미 있는 파일은 덮어쓰지 않는다. 내용이 다르면 차이를 보여주고 묻는다.

## 1. 대상 확인

1. `.claude/harness.json`을 읽고 `apps`에서 app id를 찾는다. harness.json이 없으면 `/core:init`을 먼저 실행하라고 안내하고 멈춘다. app id가 없거나 목록에 없으면 경로를 묻고 `platform: "spring-boot"`로 추가한다.
2. 빌드 파일이 없으면(새 프로젝트) 생성 여부와 그룹·아티팩트·기본 패키지·Java 버전·빌드 도구(기본 Gradle Kotlin DSL)·DBMS를 묻는다. 동의하면 Spring Initializr(`https://start.spring.io/starter.zip`)로 최신 안정 버전 프로젝트를 받아 앱 경로에 푼다. 의존성: web(MVC), validation, data-jpa, flyway, DB 드라이버, actuator, security(필요 시), testcontainers.
3. 빌드 파일에서 Spring Boot·Java 버전, 빌드 도구, 기본 패키지(`@SpringBootApplication` 위치), JPA·Flyway·Testcontainers·ArchUnit·Spotless 여부를 확인한다.

## 2. 개발 규칙

`<templates>/spring-boot.md` → `.claude/rules/spring-boot.md`

- `{{PATHS}}`를 이 앱 경로의 YAML 목록으로 바꾼다: `  - "<경로>/**"`
- 파일이 이미 있으면 본문은 두고 `paths`에 이 앱 경로만 추가한다.

## 3. harness.json

이 앱 항목에 다음을 채운다(기존 값이 있으면 유지).

Gradle:
```json
"agents": { "db": "spring-boot:db-designer", "impl": "spring-boot:implementer" },
"commands": { "test": "./gradlew test", "lint": "./gradlew spotlessCheck", "typecheck": "./gradlew compileJava compileTestJava", "dev": "./gradlew bootRun" },
"layers": <templates/layers.json 내용>
```

- Maven이면 `./mvnw test`, `./mvnw spotless:check`, `./mvnw test-compile`, `./mvnw spring-boot:run`.
- Windows에서 실행되는 프로젝트면 `gradlew.bat`/`mvnw.cmd`를 쓴다(셸 환경 확인).
- Spotless가 없으면 `lint`는 `null`. Kotlin이면 `compileKotlin`.

## 4. 클린 아키텍처 골격

기본 패키지를 `<base>`라 한다. 없는 것만 만든다.

1. `<base>/shared/domain/DomainException.java` — 추상 도메인 예외(`errorCode()`), 프레임워크 무관
2. `<base>/shared/adapter/in/web/GlobalExceptionHandler.java` — `@RestControllerAdvice`, `DomainException` → `ProblemDetail`(type, title, status, detail, `code` 속성), 검증 오류 → 400 Problem Details
3. `<base>/shared/**/package-info.java` — `@NullMarked` (JSpecify 의존성이 없으면 추가 여부를 묻는다)
4. `src/main/resources/db/migration/` 폴더, `application.yml`에 `spring.jpa.hibernate.ddl-auto: validate`, `spring.jpa.open-in-view: false`
5. `<templates>/ArchitectureTest.java` → `src/test/java/<base>/architecture/ArchitectureTest.java` (`{{BASE_PACKAGE}}` 치환)

## 5. 개발 도구 (사용자 확인 후)

없으면 추가를 제안한다. 동의한 것만 빌드 파일에 추가한다.
- ArchUnit(`com.tngtech.archunit:archunit-junit5`) — Arch 테스트에 필수
- Testcontainers + `spring-boot-testcontainers` — 통합 테스트
- Spotless — 포맷 검사
- JSpecify — 널 안전성

## 6. 검증

앱 경로에서 `commands.typecheck`와 `ArchitectureTest`(`./gradlew test --tests '*ArchitectureTest'`)를 실행해 결과를 보고한다. 실패해도 고치지 말고 결과만 알린다.
