# Security — Threat Model & Mitigations

## 1. Principles

1. **Never trust client input** — validate and sanitise at the boundary, re-validate at the schema.
2. **Least privilege** — IAM user limited to 3 actions on 1 bucket prefix; DB user scoped to one database; JWT payload carries only `sub`.
3. **Defence in depth** — every attack surface has at least two independent controls.
4. **Fail closed & leak nothing** — unknown errors become a generic 500; stacks stay in server logs.

## 2. Controls by attack surface

### Authentication & sessions
| Threat | Mitigation |
|---|---|
| Brute force / credential stuffing | `authLimiter`: 20 failed attempts / 15 min / IP (success doesn't count) |
| Password database leak | bcrypt, 12 rounds, salted per-hash; hash `select:false` so it never leaves the DB by accident |
| Email enumeration | Identical `401 "Invalid email or password"` for unknown email vs wrong password |
| Token forgery | HS256 signature over a server-only secret; expiry enforced (`7d`) |
| Stale/ghost accounts | User re-fetched from DB on every request — deleted account ⇒ instant 401 |
| Weak passwords | Policy enforced server-side (8+, upper, lower, digit) and mirrored in the UI |

### Injection
| Threat | Mitigation |
|---|---|
| NoSQL injection (`{"$gt":""}`) | express-validator type-checks every field (an object fails `isString`/`isEmail`/`isFloat`); repositories build filters from typed values only; Mongoose casts to schema types |
| XSS | React escapes all interpolated output; no `dangerouslySetInnerHTML` anywhere; Helmet CSP + `X-Content-Type-Options` |
| CSV formula injection | Export cells starting with `= + - @` are prefixed with `'` before download |

### File upload
| Threat | Mitigation |
|---|---|
| Malware/executable upload | MIME allow-list (JPEG/PNG/WebP/PDF) enforced by Multer *before* S3 |
| Oversized upload (DoS) | 5 MB Multer limit + 1 MB JSON body limit |
| Path traversal via filename | S3 key is server-generated (`receipts/<userId>/<uuid>.<ext>`); the user's filename is stored only as display metadata |
| Public exposure of receipts | Bucket Block-Public-Access ON; objects AES-256 encrypted; access only via presigned URLs that expire in 1 h |
| Anonymous upload abuse | `auth` middleware runs before Multer — unauthenticated multipart bodies are rejected before parsing |

### Access control
| Threat | Mitigation |
|---|---|
| IDOR (reading another user's expense) | Every repository method filters by `{ _id, user: currentUser }`; a foreign ID returns 404, indistinguishable from "doesn't exist" |
| Cross-tenant aggregate leaks | All aggregation pipelines `$match` on the user id first |

### Transport & headers
| Threat | Mitigation |
|---|---|
| MITM | HTTPS end-to-end (Vercel, Render, Atlas TLS, S3 TLS) |
| Clickjacking / MIME sniffing / etc. | Helmet defaults (~14 headers incl. HSTS, frameguard, nosniff) |
| Cross-origin abuse | CORS allow-list of exact frontend origins; credentials mode explicit |
| API flooding | Global limiter 300 req / 15 min / IP (`trust proxy` set so real client IPs are limited, not Render's proxy) |

### Secrets
| Threat | Mitigation |
|---|---|
| Committed secrets | `.env` gitignored; `.env.example` has placeholders only; no secret string appears in source |
| Misconfigured production | `env.assertRequired()` refuses to boot without required vars or with the dev JWT secret |

## 3. Known trade-offs (honest assessment)

| Decision | Risk | Why accepted / future fix |
|---|---|---|
| JWT in localStorage | Readable by successful XSS | Two-domain deployment makes cookies painful (SameSite/CSRF); XSS surface minimised. Fix: httpOnly-cookie refresh token + short-lived access token |
| No token revocation list | A stolen token is valid until expiry | Stateless simplicity; fix: Redis denylist or token versioning on the user document |
| Atlas open network (0.0.0.0/0) | Larger network surface | Render has dynamic IPs on free tier; auth+TLS still required. Fix: VPC peering / static egress |
| In-memory rate limiting | Resets on restart; per-instance | Single instance today. Fix: Redis store |
| MIME trusted from client header | Spoofable content type | Extension derived from validated MIME; images never executed server-side; fix: magic-byte sniffing (`file-type`) |

## 4. OWASP Top 10 mapping

| OWASP 2021 | Coverage |
|---|---|
| A01 Broken Access Control | User-scoped repositories, protected routes, ownership checks |
| A02 Cryptographic Failures | bcrypt, TLS everywhere, SSE-AES256 at rest |
| A03 Injection | Layered validation, typed filters, React escaping |
| A04 Insecure Design | Layered architecture, fail-fast config, threat model (this doc) |
| A05 Security Misconfiguration | Helmet, private bucket defaults, env assertion |
| A06 Vulnerable Components | Pinned semver ranges; `npm audit` in the dev loop |
| A07 Auth Failures | Rate limits, strong hashing, generic errors, expiry |
| A08 Data Integrity | Versioned deps, immutable Vercel deploys |
| A09 Logging Failures | Morgan access logs + activity audit trail + error logs |
| A10 SSRF | No user-supplied URLs are ever fetched server-side |

## 5. Security checklist for deployment

- [ ] `JWT_SECRET` is long, random, and unique to production
- [ ] `NODE_ENV=production` (hides stack traces, enforces env assertion)
- [ ] S3 Block Public Access: all four ON
- [ ] IAM policy scoped to `receipts/*` on the one bucket
- [ ] CORS_ORIGINS lists only real frontend origins
- [ ] Atlas user is not an admin account
- [ ] `npm audit` shows no high/critical findings
