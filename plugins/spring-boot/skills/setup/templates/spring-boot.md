---
paths:
{{PATHS}}
---

# Spring Boot 개발 규칙

> 작성 기준: 2026-11, Spring Boot 4.x / Spring Framework 7 / Java 25 LTS(최소 17). 프로젝트의 `build.gradle(.kts)`·`pom.xml`에 고정된 버전이 우선이다. 공식 문서와 다르면 공식 문서를 따르고 PM에게 알린다.
> 공통 원칙은 `.claude/rules/harness.md` 7절. 이 문서는 Spring Boot에서 그것을 어떻게 적용하는지 정한다.

## 1. 패키지 구조 (컨텍스트 + 헥사고날/클린 아키텍처)

```
src/main/java/<base>/
├── <context>/                              # 바운디드 컨텍스트 (project.md 7절), 소문자
│   ├── domain/
│   │   ├── model/                          # 엔터티, 값 객체(record), 애그리거트
│   │   ├── service/  event/  exception/
│   │   └── repository/                     # 리포지토리 인터페이스(아웃바운드 포트)
│   ├── application/
│   │   ├── port/in/                        # 유스케이스 인터페이스 (선택: 유스케이스가 많을 때)
│   │   ├── port/out/                       # 외부 의존 포트(메일, 결제, 조회 쿼리)
│   │   ├── service/                        # 유스케이스 구현, 트랜잭션 경계
│   │   └── dto/                            # Command / Query / Result record
│   ├── adapter/
│   │   ├── in/web/                         # @RestController, 요청·응답 record, 웹 매퍼
│   │   └── out/persistence/                # JPA 엔터티, Spring Data 리포지토리, 포트 구현 어댑터, 매퍼
│   │       out/external/                   # 외부 API 클라이언트
│   └── config/<Context>Config.java         # Composition Root (필요한 수동 빈 등록)
├── shared/{domain,application,adapter,config}/
└── <App>Application.java
src/main/resources/db/migration/            # Flyway
src/test/java/<base>/<context>/...          # 같은 패키지 구조
src/test/java/<base>/architecture/ArchitectureTest.java
```

- 각 패키지에 `package-info.java`로 `@NullMarked`(JSpecify)를 선언한다.
- 의존 규칙은 `.claude/harness.json`의 `layers`와 ArchUnit 테스트가 강제한다.

## 2. 계층 규칙

| 계층 | 허용 | 금지 |
|---|---|---|
| domain | 순수 Java, JSpecify | Spring, JPA(`jakarta.persistence`), Jackson, application/adapter |
| application | domain, `org.springframework.stereotype`, `org.springframework.transaction` | web/http/data, JPA, servlet, adapter |
| adapter.in | application(포트·DTO), Spring Web | adapter.out |
| adapter.out | domain, application 포트, Spring Data, JPA | adapter.in |

- **도메인 모델과 JPA 엔터티를 분리한다.** JPA 엔터티(`adapter/out/persistence/*JpaEntity`)는 영속성 전용이고 어댑터가 매퍼로 도메인 모델과 변환한다.
- **읽기 조회**는 `application/port/out/<Name>Query`와 persistence 어댑터의 구현으로 분리해 DTO를 반환할 수 있다.
- **트랜잭션**은 application 서비스 메서드의 `@Transactional`. 읽기는 `readOnly = true`.
- **도메인 오류**는 domain 예외로 던지고 `adapter/in/web`의 `@RestControllerAdvice`가 `ProblemDetail`(RFC 9457)로 변환한다. 오류 코드는 설계서 API 계약을 따른다.

## 3. 최신 Spring 규칙

- 생성자 주입만 사용한다(`@Autowired` 필드 주입 금지). 클래스는 `final` 필드, 가능하면 package-private 가시성.
- DTO, Command, 값 객체는 `record`. 설정은 `@ConfigurationProperties` record.
- Spring Boot 4는 스타터가 기술별로 모듈화되어 있다(`spring-boot-starter-webmvc` 등). 새 기술을 쓰면 해당 스타터를 추가하고, 설치 버전 문서로 이름을 확인한다.
- JSON은 Boot 4 기본 Jackson 3(`tools.jackson`)를 따른다. Jackson 2 API를 새로 쓰지 않는다.
- HTTP 클라이언트: `RestClient` 또는 HTTP 인터페이스(`@HttpExchange`). `RestTemplate`을 새로 쓰지 않는다.
- 입력 검증: 요청 record에 Bean Validation(`@NotBlank`, `@Size` …) + `@Valid`. 도메인 불변식은 도메인에서 다시 검증한다. 규칙에 BR ID 주석.
- API: `/api/v1` 경로 버전(또는 Framework 7 API 버전 기능을 프로젝트가 채택한 경우 그 방식), 페이지네이션은 `page`/`size`/`sort` 파라미터와 페이지 응답 record.
- 보안: Spring Security `SecurityFilterChain` 빈, 메서드 보안(`@PreAuthorize`)으로 설계서 권한 표 구현.
- 가상 스레드: `spring.threads.virtual.enabled=true`(프로젝트가 정한 경우).
- 관측성: Actuator health/metrics, 로그는 구조화(JSON) 설정을 따른다.
- OpenAPI: springdoc을 쓰는 프로젝트면 컨트롤러에 문서 어노테이션을 단다.
- 포맷: Spotless(+ google-java-format/palantir) 설정이 있으면 따른다.

## 4. 데이터베이스

- 스키마는 Flyway 마이그레이션으로만 바꾼다(`spring.jpa.hibernate.ddl-auto=validate` 또는 `none`). 파일: `V<yyyyMMddHHmm>__<설명>.sql`(동시 작업 충돌 방지를 위해 타임스탬프 버전).
- 이미 적용된 마이그레이션은 수정하지 않는다. 변경은 새 버전으로 추가한다.
- JPA 엔터티: `adapter/out/persistence/`, 지연 로딩 기본, 연관관계 최소화, `equals/hashCode`는 식별자 기반, N+1은 fetch join·`@EntityGraph`로 해결.
- 개발용 시드는 `db/migration` 이 아닌 별도 위치(`db/seed`, 프로파일 `local` 전용 Flyway location 또는 `CommandLineRunner`)에 둔다.

## 5. 테스트

| 수준 | 도구 | 규칙 |
|---|---|---|
| unit | JUnit Jupiter, AssertJ, Mockito | domain, application 서비스. 포트는 가짜 구현 또는 mock |
| web | `@WebMvcTest` + `MockMvcTester`(또는 `RestTestClient`), `@MockitoBean` | 컨트롤러, 검증, 오류 응답 |
| integration | `@SpringBootTest` + Testcontainers(`@ServiceConnection`) | 실제 DBMS로 persistence 어댑터·마이그레이션 |
| arch | ArchUnit | `architecture/ArchitectureTest` |

- `@MockBean`(제거됨) 대신 `@MockitoBean`.
- 테스트 이름에 TC ID: `@DisplayName("F-012-TC4 검색어가 2자 미만이면 400")`
- 명령: Gradle `./gradlew test`(Windows `gradlew.bat test`), Maven `./mvnw test`. Docker가 없으면 Testcontainers 테스트는 실패한다 — tester가 `blocked`로 보고한다.

## 6. 보안

- 비밀값은 환경 변수·외부 설정. `application.yml`에는 플레이스홀더만.
- SQL은 파라미터 바인딩(JPQL/Criteria/`JdbcClient` 파라미터). 문자열 연결 금지.
- CORS, CSRF 정책은 앱 역할(API/화면)에 맞게 `SecurityFilterChain`에서 명시한다.

## 7. 멱등성

쓰기 FN은 `spec.md` 6절 `멱등성` 열의 방식대로 구현한다(방식 정의는 `.claude/rules/harness.md` 7절).

- **`key`**: 처음 필요한 기능에서 공통 코드를 만들고 이후 기능은 재사용한다.
  - `shared/application/port/out/IdempotencyStore` — `run(scope, key, requestHash, Supplier<T>)`, `forget`, `purgeExpired`
  - `shared/adapter/out/persistence` — `idempotency_keys` 테이블(Flyway, `(scope, key)` 고유, `request_hash`, `status`, `response`, `expires_at`). `processing` 행을 먼저 insert(고유 제약 위반이면 재생 또는 409)하고 완료 후 응답을 저장한다. 작업이 예외로 끝나면 행을 지운다.
  - `shared/adapter/in/web` — `Idempotency-Key` 헤더를 읽어 포트를 호출하는 필터(`OncePerRequestFilter` + `ContentCachingRequestWrapper`/`ContentCachingResponseWrapper`)를 `key` 방식 경로에만 등록한다. 키 없음 400, 처리 중 409, 본문 불일치 422(Problem Details). 2xx가 아닌 응답은 저장하지 않는다.
- **`unique`**: 고유 제약 + `DataIntegrityViolationException`을 adapter.out에서 도메인 예외로 변환한다. 설계서가 200이면 기존 리소스를 반환한다.
- **`natural`**: 상태 전이는 JPA `@Version` 낙관적 락 또는 조건부 `UPDATE ... WHERE status = :from`의 영향 행 수로 확인한다.
- **부작용**: 이벤트·메일은 `@TransactionalEventListener(phase = AFTER_COMMIT)`에서 한 번만, 메시지 소비자는 처리 이력으로 중복을 거른다.
- **테스트**: 쓰기 FN마다 같은 요청 2회 → 행 1개·같은 응답 테스트(MockMvc/`WebTestClient`).
