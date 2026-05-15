<!--
Sync Impact Report
===================
Version change: N/A → 1.0.0 (initial adoption)
Modified principles: N/A (first ratification)
Added sections:
  - Core Principles (5): Security-First, Performance, Dependency Safety,
    Test-First, Specification Compliance
  - Security & Dependency Requirements
  - Quality Gates & Verification Workflow
  - Governance
Removed sections: N/A
Templates requiring updates:
  - .specify/templates/plan-template.md — ✅ compatible (Constitution Check
    section already present; gates will be derived from these principles)
  - .specify/templates/spec-template.md — ✅ compatible (User Scenarios &
    Testing section enforces testability; Success Criteria enforces
    measurable verification)
  - .specify/templates/tasks-template.md — ✅ compatible (test tasks,
    security hardening, and polish phases align with principles)
Follow-up TODOs: None
-->

# Duolingo Constitution

## Core Principles

### I. Security-First (NON-NEGOTIABLE)

All code MUST be written with security as a primary concern from the
outset, not as an afterthought.

- Every input boundary (user input, API payloads, file uploads,
  URL parameters) MUST be validated and sanitized before processing.
- OWASP Top 10 vulnerabilities (injection, XSS, CSRF, broken
  authentication, security misconfiguration, etc.) MUST be actively
  prevented in every feature.
- Secrets, credentials, and API keys MUST NOT be committed to version
  control. Environment variables or a secrets manager MUST be used.
- Authentication and authorization checks MUST be enforced on every
  protected endpoint or operation.
- All data in transit MUST use TLS/HTTPS. Sensitive data at rest
  MUST be encrypted.
- Security reviews MUST be performed before any feature is considered
  complete.

### II. Performance

Code MUST be optimized for efficiency and responsiveness. Performance
is a feature, not an optimization pass.

- Algorithms and data structures MUST be chosen with time and space
  complexity in mind. O(n²) or worse MUST be justified in writing.
- Database queries MUST avoid N+1 patterns. Indexes MUST be defined
  for columns used in WHERE, JOIN, and ORDER BY clauses.
- Resource-intensive operations (large data sets, file processing,
  network calls) MUST be handled asynchronously or with streaming
  where applicable.
- Memory allocations MUST be bounded. Unbounded caches, unbounded
  queues, and unbounded result sets are prohibited without explicit
  limits.
- Performance budgets MUST be defined in the specification and
  validated during testing (e.g., response time p95, throughput,
  memory ceiling).

### III. Dependency Safety (NON-NEGOTIABLE)

No vulnerable, unmaintained, or unnecessary packages MUST be
introduced into the project.

- Every direct dependency MUST be evaluated for known CVEs before
  adoption. Tools such as `npm audit`, `cargo audit`, `pip-audit`,
  or equivalent MUST be run as part of the CI pipeline.
- Dependencies MUST be pinned to exact versions (lockfiles MUST be
  committed). Floating version ranges are prohibited in production
  dependencies.
- Transitive dependency trees MUST be audited. A clean audit (zero
  critical/high vulnerabilities) is a release gate.
- Packages that are abandoned (no commits or releases in 12+ months,
  no response to critical CVEs) MUST NOT be adopted. Existing
  dependencies that become abandoned MUST be replaced.
- Minimal dependency principle: prefer standard library or small,
  well-audited packages over large frameworks when functionality
  requirements are narrow.

### IV. Test-First (NON-NEGOTIABLE)

Every feature MUST have automated tests. Tests MUST be written before
or alongside implementation — never deferred.

- Tests MUST cover the golden path, error paths, and edge cases
  defined in the specification's acceptance scenarios.
- Test-Driven Development (TDD) is the required workflow:
  write tests → verify they fail → implement → verify they pass →
  refactor.
- Unit tests MUST cover individual functions and modules in isolation.
- Integration tests MUST verify interactions between components,
  services, and external systems.
- Contract tests MUST validate API boundaries and data schemas.
- Test suites MUST run in CI on every push. A failing test MUST block
  merges.
- Code coverage is not a vanity metric — tests MUST exercise
  meaningful behavior, not chase percentage targets.

### V. Specification Compliance

The application MUST be verified against the user's specification at
every milestone. The specification is the source of truth.

- Every user story's acceptance scenarios MUST be directly traceable
  to one or more automated tests.
- After each user story is implemented, a manual or automated
  verification pass MUST confirm the feature behaves exactly as
  specified.
- Deviations from the specification MUST be documented and approved
  before implementation proceeds.
- The quickstart guide (when produced) MUST be executable end-to-end
  as a smoke test for the delivered feature.
- Final delivery MUST include a compliance matrix mapping each
  functional requirement (FR-XXX) and success criterion (SC-XXX) to
  its verification evidence (test name, manual check, or metric).

## Security & Dependency Requirements

- A dependency audit MUST pass with zero critical and zero high
  severity findings before any release.
- Static Application Security Testing (SAST) MUST be integrated into
  the CI pipeline. Findings rated high or critical MUST block the
  build.
- Secrets scanning MUST be enabled in the repository (e.g.,
  git-secrets, gitleaks, or equivalent).
- Third-party packages MUST be sourced from official registries only
  (npm, PyPI, crates.io, etc.). Private or mirror registries MUST
  be explicitly approved.
- All HTTP endpoints MUST enforce rate limiting and input size limits
  to mitigate denial-of-service vectors.

## Quality Gates & Verification Workflow

Every feature MUST pass through these gates in order:

1. **Specification Gate**: Spec reviewed and acceptance scenarios
   defined before implementation starts.
2. **Test Gate**: All acceptance-scenario tests written and confirmed
   failing before implementation.
3. **Implementation Gate**: All tests pass, linter clean, no type
   errors.
4. **Security Gate**: SAST clean, dependency audit clean, secrets
   scan clean, manual security review completed.
5. **Performance Gate**: Performance budgets validated (benchmarks,
   load tests, or profiling as appropriate).
6. **Compliance Gate**: Every FR-XXX and SC-XXX mapped to passing
   verification evidence.

A feature MUST NOT be considered complete until all six gates pass.

## Governance

This constitution is the highest-authority document for the Duolingo
project. All development practices, code reviews, and architectural
decisions MUST comply with its principles.

- **Precedence**: This constitution supersedes all other process
  documents. Conflicts MUST be resolved in favor of the constitution.
- **Amendments**: Any change to this constitution MUST be documented
  with a rationale, reviewed, and approved. Amendments MUST include
  a migration plan for in-flight work affected by the change.
- **Versioning**: The constitution follows semantic versioning.
  MAJOR = principle removal or redefinition. MINOR = new principle or
  material expansion. PATCH = clarification or wording fix.
- **Compliance Reviews**: Every pull request and code review MUST
  verify adherence to all applicable principles. Reviewers MUST
  explicitly confirm compliance before approving.
- **Complexity Justification**: Any deviation from simplicity (extra
  dependencies, complex architectures, additional abstractions) MUST
  be justified against these principles in the plan document.
- **Guidance**: Use the project's CLAUDE.md and plan documents for
  runtime development guidance.

**Version**: 1.0.0 | **Ratified**: 2026-05-15 | **Last Amended**: 2026-05-15
