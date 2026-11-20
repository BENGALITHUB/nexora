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

## 13. Website legal, privacy, and consent requirements

Before launch, inspect the actual website, data flows, enabled integrations, payment flows, and business rules. Implement or review the relevant policy pages and consent experiences. Do not copy generic legal text or make legal-compliance claims without evidence.

### 13.1 Privacy Policy

- Provide a clearly accessible Privacy Policy before or at the point where personal information is collected, and link it from the footer and relevant forms.
- Describe the data the application actually collects, why it is collected, how it is used, where it is stored, who can access it, and which service providers or third parties receive it.
- Cover relevant NEXORA data such as account and contact details, service requests, location data, uploaded photographs or videos, provider verification/KYC documents, booking history, payment records, reviews, support conversations, and technical logs, only where those data are actually collected.
- Explain applicable retention, deletion, account closure, user rights, and contact or grievance channels based on confirmed business processes and applicable requirements.
- Do not claim that data is encrypted, anonymised, never shared, stored in a particular country, or deleted within a particular period unless the implementation and approved policy support that statement.
- Keep the published policy consistent with real backend behaviour, database fields, storage providers, access controls, and third-party integrations.

### 13.2 Terms and Conditions

- Provide a clearly accessible Terms and Conditions page and link it from the footer and relevant registration or booking flows.
- Ensure the terms accurately describe the roles and responsibilities of customers, providers, and NEXORA; account rules; provider verification limitations; booking and service processes; payments; cancellations; refunds; complaints; reviews; prohibited conduct; suspension; liability; dispute handling; and applicable governing terms.
- Do not invent guarantees about provider identity, service quality, availability, response time, insurance, warranties, or outcomes.
- Ensure terms match the actual product behaviour and approved business rules. Flag unclear or missing rules for the project owner rather than deciding them independently.
- Where acceptance is required, use a clear affirmative action and retain the accepted terms version and timestamp where appropriate. Do not use a pre-ticked checkbox.

### 13.3 Refund, Cancellation, and Consent

- Publish a Refund and Cancellation Policy that matches the actual cash and online payment flows, booking lifecycle, cancellation rules, refund processing capability, and admin settlement process.
- Explain the confirmed eligibility conditions, exclusions, request process, and any approved timelines. Do not invent refund windows, fees, guarantees, or automatic refund behaviour.
- Keep payment status, refund status, cancellation status, and settlement status distinct in both the UI and backend.
- Provide consent notices/forms where a specific activity requires notice or consent, such as collection/use of location, uploaded media, identity/KYC documents, or optional communications, as applicable.
- State the purpose of each consent clearly. Separate optional consent (for example, marketing) from consent or acknowledgement required to provide a requested service.
- Do not bundle unrelated purposes into one consent checkbox, preselect consent, or make optional consent a condition of using an unrelated core feature.
- Record consent purpose, wording or policy version, timestamp, and relevant account/reference where appropriate. Support withdrawal or preference changes where applicable.
- Ask the project owner to confirm any unclear legal terms, refund rules, fees, consent purposes, and escalation contacts before publication.

### 13.4 Cookie Policy and Cookie Controls

- Audit cookies, local storage, session storage, pixels, SDKs, and similar browser technologies used by the site.
- Publish a Cookie Policy that describes the technologies actually used, their purposes, categories, relevant providers, and how users can manage preferences.
- Distinguish strictly necessary technologies from analytics, advertising, personalisation, or other non-essential technologies.
- Do not add non-essential tracking or analytics without project-owner approval and any required user choice/consent.
- Where a consent banner or preference centre is required, make choices clear, provide an appropriate way to reject or manage non-essential categories, and honour the saved preference on subsequent visits.
- Do not describe a cookie or tracker as disabled if it still loads before or after consent settings are applied.

### 13.5 Legal review and policy ownership

- Treat policy text as a draft until the project owner has reviewed and approved it and obtained qualified legal advice where appropriate.
- Confirm the operating legal entity, contact details, service geography, governing terms, grievance/support contact, data practices, and effective dates before publishing.
- Display a last-updated or effective date and maintain a version history for material policy changes.
- Do not represent the application or policy as legally certified or fully compliant unless that has been independently verified.

## 14. Third-party embeds, integrations, and data connections

Before launch, identify every third-party script, embed, SDK, API, font, widget, and external data connection used by the website.

### 14.1 Third-party inventory

- Inspect integrations such as maps, video embeds, social media widgets, analytics, advertising pixels, CAPTCHA, chat widgets, payment gateways, SMS/OTP providers, external fonts, CDNs, and file-storage services.
- For each integration, record its purpose, pages where it loads, data it receives or can access, cookies/storage it creates, configuration owner, and whether it is essential.
- Check whether a third-party embed makes network requests before the user interacts with it or before the relevant preference/consent is obtained.
- Use privacy-conscious loading, lazy loading, click-to-load placeholders, or consent gating where appropriate.
- Remove unused, duplicate, unapproved, or unnecessary third-party scripts and embeds.
- Review provider documentation, permissions, security settings, and privacy implications before connecting an integration.

### 14.2 Connect only necessary data and services

- List the external services and data sources the current feature genuinely requires, such as maps/location, OTP/SMS delivery, private file storage, payment processing, and approved analytics or search-console tools.
- Connect only services approved by the project owner. Do not create accounts, accept paid plans, change billing, grant broad account permissions, or connect production data without approval.
- Use environment variables or the approved secrets manager for API keys and credentials. Never commit secrets or expose private server-side keys in frontend bundles.
- Use least-privilege service accounts and restrict keys by application, domain, API, and environment wherever the provider supports it.
- Do not send personal, KYC, financial, or other sensitive data to analytics or unrelated third-party services.
- Document required environment variables, setup steps, permissions, costs, and any data transferred to each provider.
- If an integration is not configured, show a clear unavailable/error state. Do not simulate successful OTP delivery, payment, map lookup, upload, or analytics collection.
- Do not add third-party push-notification services to NEXORA's MVP; the approved MVP notification approach is persistent in-app notifications with MongoDB and Socket.IO.

## 15. Calls to action, navigation, and forms

### 15.1 Clear calls to action

- Give each important page a clear primary action that matches the user's intent, such as finding a professional, browsing services, posting a manpower requirement, registering as a provider, signing in, or contacting support.
- Use specific action labels. Avoid vague labels such as "Click here", "Submit" where a more descriptive label is possible, or buttons whose purpose is unclear.
- Make primary and secondary actions visually distinguishable while preserving the approved design system.
- Ensure every CTA leads to the correct working page, route, form, or action. Do not leave placeholder links such as `#` or buttons that do nothing.
- Do not create competing CTAs that confuse the main task on a page.

### 15.2 Form testing

Test every user-facing and admin form, including registration/login, service search where applicable, service requests, manpower requirements, provider onboarding, KYC upload, contact/support, reviews, and admin management forms.

For each form, verify:

- Correct labels, hints, required/optional fields, and input types.
- Client-side feedback and authoritative backend validation.
- Valid, invalid, boundary, missing, and malformed inputs.
- Phone, email, date, amount, location, and file validation where relevant.
- File type and size limits, upload failure, and secure file handling.
- Duplicate submission prevention and safe retry behaviour.
- Loading, success, validation-error, server-error, and network-failure states.
- Correct database persistence and confirmation messages.
- Consent is collected only where appropriate and is recorded accurately.
- Sensitive values are not leaked in URLs, logs, analytics, or error messages.

Never mark a form as tested merely because it renders. Submit it through the complete frontend-to-backend flow using suitable test data, and verify the result.

### 15.3 Button and link labels

- Use concise, descriptive labels that explain the action, such as "Find professionals", "Post a requirement", "Approve provider", or "Request refund".
- Give icon-only controls accessible names and tooltips where useful.
- Use the correct element: buttons for actions and links for navigation.
- Ensure disabled, loading, destructive, and confirmation states are clear.
- Do not use ambiguous labels for financial, account, KYC, or irreversible admin actions.

## 16. Accessibility and mobile quality

### 16.1 Accessibility

- Build semantic page structure with meaningful headings, landmarks, labels, buttons, and links.
- Ensure the site can be navigated and operated using a keyboard; provide visible focus indicators and logical focus order.
- Associate form labels and validation messages with their inputs. Do not communicate errors using colour alone.
- Provide appropriate alternative text for meaningful images and empty alternative text for purely decorative images.
- Maintain readable text, sufficient contrast, scalable text, and usable layouts at browser zoom.
- Use ARIA only when native HTML semantics are insufficient; do not add misleading or redundant ARIA attributes.
- Ensure dialogs, menus, navigation, tables, notifications, and dynamic updates are usable with assistive technology.
- Respect reduced-motion preferences and avoid flashes or animations that can create accessibility problems.
- Run automated accessibility checks and perform manual keyboard and screen-reader spot checks on key journeys. Automated tools alone do not prove accessibility.

### 16.2 Mobile and responsive checks

- Test the site on narrow and wide mobile viewports as well as tablet and desktop sizes.
- Check every important page, navigation menu, modal, table, dropdown, map, form, and CTA on touch devices or an equivalent browser emulation.
- Confirm there is no unintended horizontal overflow, clipped content, overlapping text, inaccessible controls, or broken sticky/fixed elements.
- Check touch target size and spacing, readable text, mobile keyboard behaviour, and form usability.
- Test mobile navigation open/close behaviour and ensure important actions remain reachable.
- Test realistic slower network conditions and loading/error states where practical.
- Do not claim mobile support based only on resizing the desktop browser once.

## 17. SEO, indexing, and page metadata

### 17.1 Page titles and descriptions

- Provide a unique, useful title and meta description for each public, indexable page.
- Make metadata accurate to the page content and user intent; do not keyword-stuff or make unsupported claims.
- Add appropriate social sharing metadata where it is useful and supported by the content.
- Ensure private pages, admin pages, authentication pages, internal search results, and other pages that should not appear in search results are appropriately marked `noindex` and are not exposed through the sitemap.

### 17.2 Canonical URLs

- Set an absolute canonical URL for each public, indexable page.
- Ensure canonical URLs use the preferred HTTPS host and consistent trailing-slash/query-string conventions.
- Avoid conflicting canonicals, duplicate page variants, and canonical URLs pointing to unrelated pages.
- Do not add canonical tags to make private or protected pages public or indexable.

### 17.3 robots.txt and sitemap.xml

- Create and verify a valid `robots.txt` at the site root.
- Create and maintain an accurate `sitemap.xml` containing only canonical, public, indexable URLs that should be discovered by search engines.
- Exclude admin, login, private, duplicate, error, and non-indexable routes from the sitemap.
- Reference the sitemap in `robots.txt` where appropriate.
- Remember that `robots.txt` is a crawl directive, not access control. Protect private pages through authentication and authorisation, and use `noindex` where appropriate.
- Regenerate or update the sitemap when public routes change.

### 17.4 Custom 404 page and favicon

- Implement a designed 404 page consistent with the generated NEXORA UI.
- Provide a clear explanation and working navigation back to the home page or relevant section.
- Ensure unknown routes return an actual not-found response where the hosting setup permits; do not display the homepage as a fake success page for every unknown URL.
- Add the approved NEXORA favicon in suitable formats and sizes, and verify it loads correctly across browsers.
- Do not use unlicensed logos, icons, or images as the favicon.

### 17.5 SEO validation

- Check for missing or duplicate titles, descriptions, headings, canonical URLs, broken internal links, redirect chains, and accidental `noindex`/indexing conflicts.
- Use descriptive URLs and meaningful link text.
- Ensure public pages have useful, crawlable content and are not unintentionally hidden behind client-only interactions.
- Connect approved search-performance tools only with owner permission; document ownership and access.
- Do not promise rankings, traffic, or search-engine indexing outcomes.

## 18. Images, content rights, and review authenticity

- Verify that every image, icon, font, video, illustration, logo, and other asset is owned by the project, created for the project, or used under a licence that permits the intended commercial use.
- Record the asset source and licence when required. Follow attribution, modification, and redistribution conditions.
- Do not assume that an image found through a search engine is free to use.
- Replace or remove unlicensed, watermarked, misleading, irrelevant, or low-quality assets.
- Use meaningful alt text for informative images and avoid unnecessary alt text for decorative images.
- Remove fake, fabricated, AI-generated, purchased, or unverified customer reviews, testimonials, ratings, provider counts, trust badges, and performance claims from production pages.
- Display reviews only when they come from genuine, authorised records and are presented accurately. Do not alter ratings or imply that a review is verified unless the verification process supports that claim.
- Clearly label demonstration content in development environments and ensure it cannot be mistaken for real production activity.
- Do not invent customer logos, partner logos, certifications, awards, guarantees, or regulatory approvals.

## 19. Additional website launch risk review

Before release, inspect and report any risks found, including but not limited to:

- Missing, inaccurate, inconsistent, unapproved, or legally unreviewed policy content.
- Data collection or third-party transfers that are not disclosed or not necessary.
- Exposed API keys, secrets, private files, personal data, or administrative routes.
- Broken forms, dead links, incorrect CTAs, missing error states, or incomplete user journeys.
- Fake reviews, unsupported claims, unlicensed assets, or misleading provider verification statements.
- Missing metadata, broken canonical URLs, indexing of private routes, or incorrect sitemap/robots rules.
- Accessibility barriers, mobile layout failures, browser compatibility issues, and performance problems.
- Mixed-content requests, insecure redirects, weak security headers, unsafe file uploads, or insufficient rate limits.
- Third-party service outages, usage limits, unexpected costs, excessive permissions, or missing fallback behaviour.
- Payment, refund, cancellation, commission, and consent flows that do not match the approved business rules.
- Inadequate monitoring, backup, recovery, logging, or incident-response arrangements.

For every risk, report its severity, affected page or feature, evidence, recommended action, and whether project-owner approval or specialist review is required. Do not silently make high-impact legal, financial, security, DNS, analytics, or paid-service decisions.

## 20. Website launch-readiness checklist

Before calling website customisation or launch-readiness work complete, verify the applicable items below and report anything that is not applicable or remains blocked:

- [ ] Privacy Policy is present, accurate, linked, and owner-approved.
- [ ] Terms and Conditions are present, accurate, linked, and owner-approved.
- [ ] Refund and Cancellation Policy matches actual payment and booking behaviour.
- [ ] Required consent notices and records are implemented; optional consent is separate.
- [ ] Cookie Policy reflects actual cookies, storage, scripts, and third-party providers.
- [ ] Third-party embeds, scripts, SDKs, and external connections have been inventoried and reviewed.
- [ ] Only necessary and owner-approved data/services are connected.
- [ ] Primary calls to action are clear and work correctly.
- [ ] FAQs are included only where they answer genuine user questions and do not duplicate or contradict policy content.
- [ ] `robots.txt` is valid and does not expose private information or unintentionally block public pages.
- [ ] `sitemap.xml` contains the correct public canonical URLs only.
- [ ] Public pages have appropriate, unique meta titles and descriptions.
- [ ] Canonical URLs are correct and consistent.
- [ ] A branded custom 404 page works.
- [ ] A valid NEXORA favicon is configured.
- [ ] Accessibility checks and manual keyboard checks have been performed.
- [ ] All important forms have been tested end to end.
- [ ] Buttons and links have clear, accurate labels and working actions.
- [ ] Key pages and workflows have been checked on mobile devices and responsive viewports.
- [ ] Image, font, icon, and other asset usage rights have been checked.
- [ ] Fake reviews, fabricated statistics, and unsupported claims have been removed.
- [ ] Remaining legal, privacy, security, SEO, accessibility, content, performance, and integration risks have been reported.

Do not treat this checklist as permission to expand the scope of an unrelated task. Apply the relevant items when building, reviewing, or preparing the website for release. If an item depends on missing business information, a paid service, legal advice, credentials, or owner approval, document the blocker rather than inventing an answer or proceeding without authorisation.
