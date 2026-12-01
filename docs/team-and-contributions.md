# Sindhi Voice — Team & Contributions

## Hackathon Origin

This prototype was built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)**.

---

## Core Team (3 Contributors)

| Role | Name | GitHub | Email | Branch | Workstream |
|------|------|--------|-------|--------|------------|
| **Full Stack / Project Owner** | Ghouse Moinuddin | [@GhouseMoinuddin](https://github.com/GhouseMoinuddin) | ghousemoinuddin118@gmail.com | `fullstack` | Frontend (React + TypeScript + Vite + Tailwind), Backend (FastAPI + WebSocket), API integration, room management, overall integration |
| **ML Engineer** | Shaizeen | [@Shaizeen20](https://github.com/Shaizeen20) | sshaizeen206@gmail.com | `ml` | ML pipeline (ASR → Translation → TTS), Groq Whisper-large-v3, GPT-OSS-120B, Edge-TTS, dialect system prompts, benchmark evaluation |
| **Deployment Engineer** | Shaik Majid Ali | [@majidali84362](https://github.com/majidali84362) | shaikmajidalii@gmail.com | `deploy` | Docker, infrastructure, CI/CD, Nginx reverse proxy, container orchestration |

---

## Branch Ownership

| Branch | Owner | Description |
|--------|-------|-------------|
| `main` | Ghouse Moinuddin | Stable releases only. Protected. Receives merges from `fullstack` after full integration verification. |
| `fullstack` | Ghouse Moinuddin | Primary integration branch. Frontend + Backend + ML integration. Receives PRs from `ml` and feature branches. |
| `ml` | Shaizeen | ML pipeline development. All `ml/src/`, `ml/tests/`, `ml/requirements.txt`, dialect prompts, model configs. |
| `deploy` | Shaik Majid Ali | Infrastructure only. Dockerfiles, docker-compose.yml, Nginx configs, GitHub Actions workflows. No application code. |

---

## Integration Workflow

### ML → Full Stack (Pipeline Integration)

```bash
# On ml branch (Shaizeen)
git checkout ml
git pull origin ml
# Develop ML features
git add .
git commit -m "feat(ml): add Telangana Telugu dialect prompt"
git push origin ml

# Open PR: ml → fullstack
# Requirements: All 22 ML mock tests pass (pytest tests/test_pipeline_mock.py -v)
# After review & CI: merge to fullstack
```

### Full Stack → Main (Release)

```bash
# On fullstack branch (Ghouse Moinuddin)
git checkout fullstack
git pull origin fullstack
# Develop frontend/backend features or merge ml PR
git add .
git commit -m "feat(frontend): add dialect selector to remote workspace"
git push origin fullstack

# Run full test suite locally
cd backend && .venv/bin/python -m unittest discover -s tests -v
cd ../ml && .venv/bin/python -m pytest tests/test_pipeline_mock.py -v
cd ../frontend && npm run typecheck && npm run lint && npm run build

# Open PR: fullstack → main (for release tag)
# Requirements: All backend (15), ML mock (22), frontend typecheck/lint/build pass
```

### Deploy Branch (Infrastructure)

```bash
# On deploy branch (Shaik Majid Ali)
git checkout deploy
git pull origin deploy
# Docker, Nginx, CI/CD configs
git push origin deploy
```

---

## Contribution Guidelines

### For Team Members

1. **Work on your assigned branch** — `ml`, `fullstack`, or `deploy`
2. **Create feature branches** from your base branch for discrete work
3. **Follow commit conventions** — `type(scope): description`
4. **Run relevant tests** before pushing
5. **Open PRs** against the correct target branch
6. **Update documentation** if contracts, configs, or endpoints change

### Commit Message Convention

```
type(scope): short description

Longer description if needed.

Types: feat, fix, docs, style, refactor, test, chore, perf
Scopes: frontend, backend, ml, deploy, docs, ci
```

Examples:
```
feat(frontend): add dialect selector to remote workspace
fix(backend): handle empty audio upload in voice translate
feat(ml): add Telangana Telugu dialect prompt for translator
docs: update development setup with uv instructions
refactor(ml): extract dialect prompt builder from translator
deploy: add Nginx reverse proxy config for HTTPS
```

### Pull Request Requirements

#### ML → Full Stack (Shaizeen → Ghouse Moinuddin)
- All 22 ML mock tests pass
- `test_pipeline_mock.py` covers new behavior
- No secrets in diffs (`.env` files are gitignored)
- Documentation updated if model configs, dialects, or pipeline contract changes

#### Full Stack → Main (Ghouse Moinuddin)
- All backend unittest (15) pass
- All ML mock tests (22) pass
- Frontend: `npm run typecheck && npm run lint && npm run build` all pass
- Frontend integration verified manually if API contracts changed
- No secrets in diffs
- Documentation updated if endpoints, configs, or contracts change

---

## Code Review Checklist

### ML Pipeline Changes
- [ ] Mock tests added/updated for new behavior
- [ ] Dialect prompts follow existing structure (system prompt + context)
- [ ] Voice mapping updated in `NEURAL_VOICE_MAP` if new language
- [ ] `SUPPORTED_LANGUAGES` updated if new language
- [ ] No hardcoded API keys or secrets
- [ ] Error handling follows fail-fast pattern

### Backend Changes
- [ ] Endpoint validation (422 for invalid input, 400 for empty, 413 for large)
- [ ] Error responses follow `{error: string, details?: object}` format
- [ ] Mock mode works without API keys
- [ ] WebSocket events follow existing schema (`room_joined`, `partner_connected`, `turn_sent`, etc.)
- [ ] Room store thread-safety considered (in-memory dict)

### Frontend Changes
- [ ] TypeScript strict mode passes (`npm run typecheck`)
- [ ] ESLint passes (`npm run lint`)
- [ ] Prettier format passes (`npm run format:check`)
- [ ] Production build succeeds (`npm run build`)
- [ ] No `any` types introduced without justification
- [ ] Accessibility basics (labels, ARIA where needed)

### Deploy Changes
- [ ] Dockerfile builds successfully
- [ ] Docker Compose services start and health-check pass
- [ ] Nginx config syntax valid (`nginx -t`)
- [ ] No secrets in configs (use env vars)
- [ ] HTTPS/WSS termination configured for production

---

## Communication

- **Primary**: GitHub PRs and Issues
- **Discord/Slack**: For real-time coordination during hackathon
- **Email**: majidali84362@gmail.com (Shaik Majid Ali)

---

## Attribution

When referencing this project, please credit:

> **Sindhi Voice** — Prototype built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)** by:
> - Ghouse Moinuddin (@GhouseMoinuddin) — Full Stack / Project Owner
> - Shaizeen (@Shaizeen20) — ML Engineer
> - Shaik Majid Ali (@majidali84362, majidali84362@gmail.com) — Deployment Engineer

---

## License

MIT License — see repository root for details.
