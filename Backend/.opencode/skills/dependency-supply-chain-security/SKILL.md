---
name: dependency-supply-chain-security
description: Audit and harden the npm dependency supply chain with lockfiles, vulnerability scanning, provenance, install-script review, dependency minimization, and license checks. Use when adding packages, upgrading dependencies, configuring CI, or responding to a supply-chain advisory.
---

# Dependency and Supply Chain Security

## Identity and purpose

Reduce the risk that third-party code compromises the build, runtime, or users. Dependencies are code you execute with your privileges; treat them as part of your attack surface.

## Scope and responsibilities

- Lockfiles, reproducible installs, registry configuration, and CI.
- Vulnerability detection and remediation (direct and transitive).
- Package health, typosquatting, install scripts, and maintainer risk.
- SBOM, provenance/signatures, license compliance, and dependency minimization.
- Not owned here: application-level injection (`input-validation-injection-defense`) or secret rotation (`secrets-cryptography-management`).

## When to activate

- Adding, upgrading, or removing any dependency.
- Responding to an advisory, compromise, or suspicious package.
- Setting up CI, Dependabot/Renovate, or a private registry.
- Reviewing install scripts, lockfile churn, or license obligations.
- Publishing an internal package.

## Engineering principles

1. **Fewer dependencies, less risk.** Prefer platform APIs and small, maintained packages.
2. **Reproducible installs.** Commit the lockfile and use `npm ci` in CI/production.
3. **Verify before trust.** Check package identity, maintainer, downloads, release history, and install scripts.
4. **Scan continuously.** Advisories change after installation; one audit at project start is insufficient.
5. **Patch deliberately.** Automate discovery, but test upgrades and review breaking changes.
6. **Least privilege for automation.** CI tokens scoped, short-lived, and never able to publish unrelated packages.
7. **Know your licenses.** A technically working dependency can still be legally unusable.

## Detailed implementation rules

### Lockfiles and installs

- Commit `package-lock.json` (or the chosen manager's lockfile); do not commit `node_modules`.
- Use `npm ci` in CI and production builds; it installs exactly the lockfile and fails on drift.
- Use one package manager per repo; do not mix lockfiles.
- Pin the Node/npm versions in CI and `engines` to avoid resolution differences.
- Review lockfile diffs for unexpected transitive additions, registry changes, or integrity changes.
- Configure `.npmrc` with an explicit registry and `save-exact` if the team wants exact ranges; scope private packages to a private registry.

### Vulnerability scanning

```bash
npm audit --omit=dev
npm audit
npx osv-scanner --lockfile=package-lock.json
```

- Run both production and full dependency audits; dev tooling can still execute during builds.
- Use `npm audit fix` only after reviewing the diff; avoid `--force` blindly.
- For transitive issues, use `overrides` (npm) with a tested version, or upgrade the parent.
- Track accepted risks with owner, rationale, and expiry.
- Enable Dependabot/Renovate for advisories and routine updates; group and schedule them to keep PR noise manageable.
- Re-scan after lockfile changes and on a schedule (advisories are published later).

### Package health review

Before adding a package, check:
- Exact name and scope (typosquatting: `lodahs`, `cross-env` vs lookalikes).
- Weekly downloads, release cadence, open issues, maintainers, and repository activity.
- Whether it is a single-maintainer package with broad install scripts.
- Install/postinstall scripts (`npm view <pkg> scripts`, `npm pack --dry-run`).
- Transitive dependency count and known advisories.
- License compatibility.
- Whether the platform/standard library already provides the capability.

Prefer well-maintained, widely used packages with a clear security policy. Do not add a dependency for a one-line helper.

### Install scripts

- Treat `preinstall`/`install`/`postinstall` as arbitrary code execution.
- In CI or hardened environments, consider `npm ci --ignore-scripts` and explicitly run only required build steps.
- If a package needs a native build, document it and run it in a controlled step.
- Review scripts in new/updated packages, especially obscure transitive ones.
- Use `npm ci --foreground-scripts` when debugging to see what runs.
- Never run untrusted packages with production secrets in the environment.

### Provenance and integrity

- Keep `package-lock.json` integrity hashes; do not disable integrity checks.
- Verify registry signatures where supported: `npm audit signatures` (npm 9+ with a supporting registry).
- For published internal packages, use `npm publish --provenance` in a trusted CI with OIDC where supported.
- Generate an SBOM (for example CycloneDX) in CI and retain it per release. `npm sbom` is available in recent npm versions; otherwise use Syft/CycloneDX tooling.
- Pin CI actions to commit SHAs, not floating tags, for release workflows.
- Restrict who can publish packages and require 2FA/trusted publishing.

### CI/CD and registry

- Use short-lived, least-privilege tokens; never a long-lived npm token with publish rights in PR builds.
- Do not expose registry tokens to fork PRs.
- Use a private registry/proxy for internal packages and to quarantine external ones if required.
- Cache dependencies by lockfile hash, but do not cache untrusted mutable artifacts.
- Fail builds on high/critical vulnerabilities or new secrets; define an exception process.

### Licensing

- Track licenses for direct and transitive dependencies.
- Block or review copyleft licenses if they conflict with distribution policy.
- Include license notices where required.
- Re-check on upgrades; a patch can change licensing.

### Responding to a compromise

1. Identify affected versions and whether they are in the lockfile/runtime.
2. Pin to a safe version or remove the package.
3. Rotate any credentials exposed to install/build/runtime.
4. Rebuild artifacts from a clean environment.
5. Audit for persistence (install scripts, unexpected network calls, modified lockfiles).
6. Document timeline and verification.

## Security requirements

- **Review dependency health.**
- **Detect vulnerable packages.**
- **Avoid unnecessary dependencies.**
- **Review installation scripts and package permissions.**
- **Maintain lockfiles.**
- **Use automated vulnerability scanning.**
- Never commit registry tokens or `.npmrc` credentials.
- Do not install packages from untrusted URLs/tarballs without integrity verification.
- Do not run `npm audit fix --force` in production without review.
- Do not treat a clean audit as proof of safety; it only covers known advisories.

## Correct implementation patterns

**CI gate**

```yaml
- run: npm ci
- run: npm audit --omit=dev --audit-level=high
- run: npx osv-scanner --lockfile=package-lock.json
- run: npm run build && npm test
```

**Intentional override**

```json
{
  "overrides": {
    "vulnerable-transitive-package": "2.1.4"
  }
}
```

Test the override; it can break consumers that expect old behavior.

## Anti-patterns and forbidden practices

- No lockfile, or `npm install` in production.
- `npm audit` only once, never in CI.
- `npm audit fix --force` with no diff review.
- Adding packages for trivial utilities or abandoned micro-packages.
- Ignoring install scripts in new/transitive dependencies.
- Committing `.npmrc` with a token.
- Floating CI action tags for release/publish jobs.
- Auto-merging major upgrades without tests.
- Using an unmaintained package because "it works".
- Shipping an SBOM that is never reviewed or retained.

## Step-by-step workflow

### Phase 1 — Inspection
Read `package.json`, lockfile, `.npmrc`, CI config, registry settings, and SBOM status. List direct dependencies, install scripts, and recent changes.

### Phase 2 — Threat analysis
Identify packages with install scripts, broad permissions, single maintainers, known advisories, typosquatting risk, and license conflicts. Map what runs in CI vs runtime.

### Phase 3 — Design
Choose update policy, scanning tools, override strategy, registry/proxy, SBOM format, and exception process. Define severity thresholds and ownership.

### Phase 4 — Implementation
Add `npm ci`, audit/OSV scans, Dependabot/Renovate, lockfile review, scoped tokens, and SBOM generation. Remove unused dependencies.

### Phase 5 — Testing
Run the build/tests after upgrades, verify native modules, test overrides, and confirm scans fail on a known vulnerable fixture. Do not test with production tokens.

### Phase 6 — Audit
Review lockfile diff, install scripts, advisory exceptions, license report, and CI permissions. Verify reproducibility in a clean environment.

### Phase 7 — Delivery
Document dependency changes, scan results, accepted risks with expiry, and rollback. State what was verified and what remains.

## Validation checklist

- [ ] Lockfile is committed and `npm ci` is used in CI/production.
- [ ] Vulnerability scans run in CI and on a schedule.
- [ ] New dependencies pass a health/install-script review.
- [ ] Transitive fixes are tested overrides or parent upgrades.
- [ ] Registry tokens are scoped, short-lived, and absent from repo.
- [ ] SBOM is generated and retained per release.
- [ ] Licenses are reviewed.
- [ ] Unused dependencies are removed.
- [ ] Compromise response/rotation steps are documented.

## Testing requirements

- Clean-room `npm ci` build reproducibility test.
- CI scan failure test with a deliberately vulnerable fixture (in an isolated job).
- Native/install-script build verification where applicable.
- Upgrade regression tests for runtime behavior.
- License/SBOM generation validation.
- Lockfile integrity check (no unexpected registry changes).

## Common mistakes

- Assuming devDependencies never execute in CI.
- Ignoring transitive install scripts.
- Using `npm update` broadly and reviewing only direct versions.
- Forgetting to rotate tokens after a compromised package.
- Caching `node_modules` across lockfile versions.
- Adding `overrides` that silently break other packages.
- Treating `npm audit` output as complete or always actionable.
- Publishing internal packages without provenance or 2FA.

## Acceptance criteria

- Builds are reproducible from the lockfile in a clean environment.
- Known high/critical vulnerabilities are remediated or formally accepted with expiry.
- New dependencies are reviewed before merge.
- CI cannot publish with excessive credentials.
- An SBOM and license report exist for each release.
- A compromise has a tested response path.

## References

- npm audit: https://docs.npmjs.com/cli/v11/commands/npm-audit
- npm ci: https://docs.npmjs.com/cli/v11/commands/npm-ci
- npm provenance: https://docs.npmjs.com/generating-provenance-statements
- OSV-Scanner: https://google.github.io/osv-scanner/
- OpenSSF Scorecard: https://github.com/ossf/scorecard
- SLSA: https://slsa.dev/
- Cross-reference: `secrets-cryptography-management`, `backend-security-testing`, `logging-monitoring-audit`.
