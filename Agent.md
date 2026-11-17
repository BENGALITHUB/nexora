# NEXORA — Development Working Guidelines

> **Purpose:** These rules define how developers and AI coding agents must work in this repository. They are intentionally focused on safe, minimal, controlled development. They are not a project brief or a replacement for the approved requirements.
>
> **Main principle:** Complete the requested task with the smallest safe change. Do not expand scope, redesign unrelated parts, or make decisions on behalf of the project owner.

---

## 1. Follow the task exactly

1. Work only on the task that was requested.
2. Do not add extra features, enhancements, UI changes, refactors, packages, or configuration changes unless they are necessary for the task or explicitly approved.
3. Do not reinterpret or change an existing business rule to make implementation easier.
4. If a requirement is unclear and the decision could affect user flows, data, security, cost, or architecture, ask the project owner before proceeding.
5. Do not silently remove, skip, or weaken an existing feature or validation.
6. Treat the approved project requirements and the latest instruction from the project owner as the source of truth.

## 2. Inspect before changing anything

Before editing code:

1. Read this file and the relevant task context.
2. Inspect the existing implementation, including related components, routes, API calls, services, models, middleware, and tests.
3. Find the actual cause of the issue; do not assume based only on the visible symptom.
4. Identify the smallest set of files that need to change.
5. Check whether the proposed change could affect another role, page, API, database record, or workflow.

Do not replace existing code with a new implementation until you understand why the current implementation is failing or why it cannot support the requested change.

## 3. Make the smallest safe change

1. Prefer a focused patch over rewriting a file, module, page, or feature.
2. Preserve existing behavior unless the task explicitly requires changing it.
3. Do not refactor unrelated code while fixing a bug.
4. Do not rename, move, delete, or reorganize files unless required for the task and approved where the impact is significant.
5. Reuse existing components, utilities, API patterns, validation, and styles before creating new ones.
6. Avoid duplicate logic and unnecessary abstractions, but do not introduce a large abstraction for a small task.
7. Do not change API contracts, database schemas, authentication behavior, permissions, or shared state structures as a side effect of a UI or bug fix.
8. If a wider change is genuinely necessary, explain why, identify the impact, and get approval before proceeding.

## 4. Bug-fixing procedure

When a bug is reported:

1. Reproduce the bug or identify a reliable failing condition.
2. Trace it to the root cause.
3. Fix only the responsible code path wherever possible.
4. Add or update a focused regression test.
5. Check the affected workflow and nearby functionality for regressions.
6. Report the root cause, files changed, fix applied, and tests/checks performed.

**Never** hide a bug by removing validation, suppressing errors, disabling tests, hardcoding a temporary result, or adding arbitrary delays/retries. Do not change unrelated UI or business logic to make the symptom disappear.

## 5. Preserve working functionality and user experience

1. Do not remove or rename existing routes, buttons, fields, navigation items, or working interactions unless specifically requested.
2. For UI tasks, change only the requested screen or component and the shared styles/components strictly needed for consistency.
3. Keep the established design system consistent: colours, typography, spacing, buttons, forms, cards, tables, icons, and responsive behavior.
4. Do not introduce placeholder data into real user flows. Clearly identify mock data used only in development or previews.
5. Every interactive control must have a real, working action or be clearly presented as unavailable. Do not create decorative buttons that appear functional.
6. Maintain responsive layouts and include appropriate loading, empty, success, and error states where relevant.
7. Do not make visual changes that break accessibility, keyboard use, readable contrast, or form labels.

## 6. Code quality and consistency

1. Follow the patterns already established in the relevant part of the codebase.
2. Use clear, descriptive names. Avoid cryptic variables, oversized functions, deeply nested conditionals, and unnecessary comments.
3. Keep components focused. Keep HTTP controllers thin and place reusable business logic in the appropriate service/module.
4. Validate untrusted input at system boundaries. Handle errors explicitly; do not silently swallow exceptions.
5. Keep secrets, credentials, tokens, private keys, and production data out of source code and logs.
6. Do not add a dependency for something the existing stack can handle reasonably well.
7. Do not change formatting across unrelated files. Run formatters only on files touched by the task unless a broader formatting pass is approved.
8. Do not use `any`, disable lint rules, or weaken TypeScript settings merely to get code compiling. If an exception is unavoidable, keep it narrow and explain it.

## 7. Data, security, and business-rule protection

1. Enforce authentication, role permissions, and resource ownership on the backend. Hiding a frontend button is not authorization.
2. Never expose private KYC documents, identity numbers, bank details, OTPs, secrets, or sensitive personal data through public APIs, notifications, or logs.
3. Do not delete or overwrite important booking, payment, commission, or audit history to correct a mistake. Use the approved adjustment or reversal approach.
4. Do not change booking status rules, provider eligibility, matching rules, commission calculations, cancellation rules, or notification behavior without checking the approved requirements.
5. Treat financial and administrative actions as sensitive. Preserve traceability and audit information.
6. Do not run destructive database commands, migrations, bulk updates, or production-data scripts without explicit approval and a verified backup/rollback plan.

## 8. Testing and quality gates

Testing must be part of development, not something postponed until the end.

### While implementing each task

- Add or update unit tests for the logic being changed.
- Test validation, error cases, permissions, and important edge cases.
- Run the relevant tests, lint checks, and type checks before declaring the task complete.

### At approximately 70% project implementation

Pause adding new features and perform a dedicated quality checkpoint:

- Complete unit-test coverage for implemented business logic as appropriate.
- Add/run integration tests for APIs, database interactions, authentication, and permissions.
- Run regression tests across completed Customer, Provider, and Admin workflows.
- Check responsive layouts and major browser behavior.
- Fix high-priority bugs before continuing with the remaining feature work.
- Review security, error handling, logs, data integrity, and performance bottlenecks.

### Before release

- Run the full test suite and end-to-end tests for critical journeys.
- Verify booking transitions, provider matching and simultaneous acceptance, payment/commission calculations, KYC access restrictions, and notifications.
- Test loading, empty, error, and weak-connectivity states.
- Confirm that no secrets, debug code, test credentials, or unintended files are included.
- Do not claim a test passed unless it was actually run and passed.

## 9. Git and approval rules

1. Never push code to any remote repository without explicit permission from the project owner.
2. Never commit, create a pull request, merge, deploy, publish, or release without explicit permission unless the owner has specifically authorized that action for the current task.
3. Do not force-push, rewrite shared Git history, delete branches, or run destructive Git commands without explicit permission.
4. Do not overwrite or discard the owner's uncommitted changes. Inspect `git status` and diffs before making changes that could affect existing work.
5. Keep changes task-focused. Do not include unrelated formatting, generated files, secrets, local configuration, or temporary debugging changes.
6. Before any approved commit or push, summarize the files and changes and confirm the target branch/remote when not already clear.

**Default permission level:** You may inspect the repository, edit code for the requested task, and run safe local checks. All remote or irreversible actions require approval.

## 10. Dependency, configuration, and infrastructure changes

1. Do not install, remove, or upgrade packages unless needed for the task.
2. Do not modify build tooling, environment variables, deployment configuration, database indexes, or infrastructure as unrelated cleanup.
3. Before a dependency or configuration change, explain why it is needed and what it may affect.
4. Never edit `.env` files with real credentials into tracked files. Update `.env.example` with placeholder names only when necessary.
5. Do not deploy, restart production services, alter DNS, rotate credentials, or change paid third-party settings without explicit approval.

## 11. Work with AI coding agents

Every AI agent must:

1. Read this file before making changes and follow it throughout the task.
2. Understand the existing code before generating replacements.
3. State a brief plan for multi-file or high-impact work before editing.
4. Make the minimum required changes and avoid speculative improvements.
5. Never invent requirements, APIs, environment variables, database fields, or test results.
6. Ask before making a high-impact decision that is not covered by the requirements.
7. Preserve existing user work and explain any files it creates, changes, or removes.
8. Stop and report blockers instead of repeatedly making broad guesses.
9. Never push, commit, merge, deploy, or perform destructive actions without permission.
10. Provide a clear completion summary with verification results and any known limitations.

If an AI-generated change causes a new issue, revert or correct only the faulty change. Do not respond to one unintended change by making another broad rewrite.

## 12. Definition of Done

A task is complete only when:

- [ ] The requested behavior is implemented and no unrelated scope was added.
- [ ] Existing functionality affected by the change still works.
- [ ] Relevant unit/integration tests were added or updated.
- [ ] Relevant tests, lint, and type checks were run; results are reported honestly.
- [ ] No secrets, sensitive data, or unnecessary files were introduced.
- [ ] The final response lists what changed, which files changed, what was tested, and any remaining issue.
- [ ] No commit, push, merge, deployment, or other approval-required action was performed without permission.

---

## Final rule

**Do the requested work, not extra work. Understand before editing. Fix the root cause with the smallest safe change. Test what changed. Preserve everything else. Never take an approval-required action without the project owner's permission.**
