<!-- Written by Euron Code after each task. It is rewritten automatically: put your own rules in
     another file in .euron/rules/. -->

# Learned in this project

- Tests: `cd /Users/bipin/Desktop/Projects/shopping-2025-main && cat package.json | grep -A 3 '"scripts"' 2>/dev/null; echo "---"…` works here (passed 1x, last 2026-12-02). Use it to verify changes.
- Tests: `cd /Users/bipin/Desktop/Projects/shopping-2025-main && for f in backend/*/package.json; do echo "=== $f ==="; grep '"je…` works here (passed 1x, last 2026-12-02). Use it to verify changes.
- Lint / type check: `cd /Users/bipin/Desktop/Projects/shopping-2025-main/frontend/web && npx eslint src/pages/Checkout.js 2>&1 | grep -E "(e…` works here (passed 1x, last 2026-12-02). Use it to verify changes.
- Lint / type check: `cd /Users/bipin/Desktop/Projects/shopping-2025-main/frontend/web && npx eslint src/pages/Checkout.js 2>&1 | tail -20` works here (passed 1x, last 2026-12-02). Use it to verify changes.
- Build: `cd /Users/bipin/Desktop/Projects/shopping-2025-main/admin_portal && npm run build 2>&1 | tail -40` works here (passed 1x, last 2026-12-02). Use it to verify changes.

## Security (from .euron/security/assessment.md)
- This code base has had: hard-coded password or secret (SEC004). Move the value to an environment variable or secret manager; never commit real credentials. Do not add more; fix the existing ones when you touch those files.
- This code base has had: cors open to every origin (SEC042). List the allowed origins instead of '*', especially with credentials. Do not add more; fix the existing ones when you touch those files.
