# DocView Security & Privacy Architecture

Security and data isolation are core principles of the DocView infrastructure.

---

## 1. Zero-Retention Document Principle
> **"DocView owns the document-viewing experience, not the documents themselves."**

1. **No Unnecessary Storage**: DocView does not upload or persist customer documents into databases or permanent storage buckets.
2. **Ephemeral Conversions**: Converted Office documents (DOCX/PPTX/XLSX) are saved to a temporary directory with an automated 15-minute file unlinking scheduler.
3. **No Contents in Logs**: Server logs never print binary payloads, base64 data, or authorization tokens.

---

## 2. Server-Side Request Forgery (SSRF) Prevention

The DocView API provides a proxy service for remote documents. To prevent attackers from turning DocView into an internal port scanner or cloud metadata proxy, all outbound URLs pass through `validateSafeUrl`:

1. **Protocol Restrictions**: Only `http:` and `https:` schemes are permitted. Schemes like `file://`, `gopher://`, and `ftp://` are rejected.
2. **DNS Pre-Resolution**: Hostnames are resolved to IPv4 and IPv6 addresses before connecting.
3. **CIDR Blocklists**:
   - Loopback: `127.0.0.0/8`, `::1`
   - RFC 1918 Private IPv4: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`
   - Unique Local IPv6: `fc00::/7`
   - Link-Local: `169.254.0.0/16`, `fe80::/10`
   - Cloud Provider Metadata: `169.254.169.254`, `169.254.170.2`
4. **Redirect Revalidation**: HTTP 301/302/307 redirects are followed only after independently re-running the full SSRF validation against the `Location` header target.

---

## 3. Session Isolation & Token Expiration

1. Cryptographically secure 128-bit random tokens: `dv_sec_<32-hex-chars>`.
2. Automatic TTL eviction via MongoDB TTL indexes (`expireAfterSeconds: 0`).
3. Domain origin binding: Sessions can be restricted to specific allowed embedding origins (`allowedOrigins: ["https://mycrm.com"]`).
4. Explicit revocation API: Applications can instantly terminate active sessions via `DELETE /api/v1/sessions/:sessionId`.

---

## 4. Sandboxed Office Conversion Container

1. LibreOffice execution runs under an unprivileged Linux user (`docview`, non-root).
2. Hard process execution timeouts (default 60 seconds) with `SIGKILL` cleanup to prevent resource exhaustion from crafted malicious documents.
3. Worker concurrency limits (default 3 concurrent conversions per container) protect against CPU starvation.

---

## 5. Limitations Notice

> [!IMPORTANT]
> Disabling download or print controls (`allowDownload: false`, `allowPrint: false`) in the viewer chrome provides a clean UI barrier against casual saving. However, because document bytes must be sent to the browser canvas to be rendered, technically sophisticated users with developer tools can inspect network responses. True DRM is not possible within standard Web standards without proprietary hardware-enforced DRM plugins.
