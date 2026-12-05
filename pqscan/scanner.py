"""Post-quantum readiness scanner for mshshuvo.com.

Given a domain, it finds the domain's public web, mail and SSH services and sends each a small set of
standard client handshakes:

* TLS: one ClientHello offering a hybrid post-quantum key share (X25519MLKEM768) alongside classical
  X25519, recording which group the server selects; one ClientHello each for TLS 1.0 and 1.1 to see
  whether they are still accepted; one normal connection to read the certificate.
* SMTP: the same TLS probe after STARTTLS on the domain's mail servers.
* SSH: reads the key-exchange algorithms the server lists in its KEXINIT message.
* DNS: DNSSEC validation, CAA records, MX hosts and the key sizes of common DKIM selectors.

No logins, no exploits, no brute force, no load. Handshakes are abandoned as soon as the server's
first reply is read. Only public (globally routable) addresses on ports 443, 25 and 22 are contacted.
"""
from __future__ import annotations

import concurrent.futures as cf
import ipaddress
import re
import secrets
import socket
import ssl
import struct
import time

import dns.exception
import dns.flags
import dns.message
import dns.query
import dns.rdatatype
import dns.resolver
from cryptography import x509
from cryptography.hazmat.primitives.asymmetric import dsa, ec, ed448, ed25519, rsa
from cryptography.hazmat.primitives.serialization import load_der_public_key

TIMEOUT = 5.0          # per connection step
SCAN_BUDGET = 40.0     # whole scan, seconds
MAX_HTTPS = 8
MAX_SSH = 3
MAX_MX = 2
RESOLVER = "1.1.1.1"
SSH_ID = b"SSH-2.0-mshshuvo_pqcheck_1.0\r\n"

DOMAIN_RE = re.compile(r"^(?=.{4,253}$)(?!-)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
WEB_NAMES = ["", "www", "mail", "webmail", "portal", "api", "login", "sso", "vpn", "remote", "autodiscover"]
SSH_NAMES = ["", "ssh", "git", "sftp"]
DKIM_SELECTORS = ["default", "google", "selector1", "selector2", "k1", "s1", "s2", "mail", "dkim", "smtp", "mx", "zoho", "protonmail"]

# TLS named groups (IANA).
GROUPS = {
    0x0017: "secp256r1", 0x0018: "secp384r1", 0x0019: "secp521r1", 0x001D: "x25519", 0x001E: "x448",
    0x11EB: "SecP256r1MLKEM768", 0x11EC: "X25519MLKEM768", 0x11ED: "SecP384r1MLKEM1024",
    0x0200: "MLKEM512", 0x0201: "MLKEM768", 0x0202: "MLKEM1024", 0x6399: "X25519Kyber768Draft00",
}
PQ_GROUPS = {0x11EB, 0x11EC, 0x11ED, 0x0200, 0x0201, 0x0202, 0x6399}
SSH_PQ_KEX = {"mlkem768x25519-sha256", "sntrup761x25519-sha512", "sntrup761x25519-sha512@openssh.com"}
CIPHERS = {0x1301: "TLS_AES_128_GCM_SHA256", 0x1302: "TLS_AES_256_GCM_SHA384", 0x1303: "TLS_CHACHA20_POLY1305_SHA256",
           0xC02B: "ECDHE-ECDSA-AES128-GCM-SHA256", 0xC02F: "ECDHE-RSA-AES128-GCM-SHA256", 0xC02C: "ECDHE-ECDSA-AES256-GCM-SHA384",
           0xC030: "ECDHE-RSA-AES256-GCM-SHA384", 0xCCA8: "ECDHE-RSA-CHACHA20-POLY1305", 0xCCA9: "ECDHE-ECDSA-CHACHA20-POLY1305",
           0xC013: "ECDHE-RSA-AES128-SHA", 0xC014: "ECDHE-RSA-AES256-SHA", 0xC009: "ECDHE-ECDSA-AES128-SHA",
           0xC00A: "ECDHE-ECDSA-AES256-SHA", 0x002F: "AES128-SHA", 0x0035: "AES256-SHA", 0x000A: "DES-CBC3-SHA"}
VERSIONS = {0x0301: "TLS 1.0", 0x0302: "TLS 1.1", 0x0303: "TLS 1.2", 0x0304: "TLS 1.3"}
HRR_RANDOM = bytes.fromhex("CF21AD74E59A6111BE1D8C021E65B891C2A211167ABB8C5E079E09E2C8A8339C")
ALERTS = {40: "handshake_failure", 47: "illegal_parameter", 50: "decode_error", 70: "protocol_version", 71: "insufficient_security",
          80: "internal_error", 86: "inappropriate_fallback", 112: "unrecognized_name"}

# Cloudflare's published edge ranges (https://www.cloudflare.com/ips/). Used only to label results
# as "CDN edge" so a CDN's support isn't mistaken for the origin server's.
CLOUDFLARE_NETS = [ipaddress.ip_network(n) for n in (
    "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18",
    "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
    "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22", "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32",
    "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32")]
CDN_CNAMES = {"cloudfront.net": "Amazon CloudFront", "akamaiedge.net": "Akamai", "edgekey.net": "Akamai", "edgesuite.net": "Akamai",
              "fastly.net": "Fastly", "fastlylb.net": "Fastly", "azurefd.net": "Azure Front Door", "azureedge.net": "Azure CDN",
              "cdn.cloudflare.net": "Cloudflare", "b-cdn.net": "Bunny CDN", "vercel-dns.com": "Vercel", "netlify.app": "Netlify"}


class ScanError(Exception):
    pass


def valid_domain(domain: str) -> str:
    d = (domain or "").strip().lower().rstrip(".")
    d = re.sub(r"^https?://", "", d).split("/")[0].split(":")[0]
    if not DOMAIN_RE.match(d):
        raise ScanError("Enter a domain name like example.com.")
    return d


def is_public(ip: str) -> bool:
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return a.is_global and not a.is_multicast


def cdn_for(ip: str, cnames: list[str]) -> str:
    for c in cnames:
        for suffix, name in CDN_CNAMES.items():
            if c.rstrip(".").endswith(suffix):
                return name
    try:
        a = ipaddress.ip_address(ip)
        if any(a in n for n in CLOUDFLARE_NETS):
            return "Cloudflare"
    except ValueError:
        pass
    return ""


# ------------------------------------------------------------------ TLS ClientHello construction
def _u8(b: bytes) -> bytes: return struct.pack("!B", len(b)) + b
def _u16(b: bytes) -> bytes: return struct.pack("!H", len(b)) + b
def _u24(b: bytes) -> bytes: return struct.pack("!I", len(b))[1:] + b
def _ext(t: int, body: bytes) -> bytes: return struct.pack("!H", t) + _u16(body)


def mlkem768_encapsulation_key() -> bytes:
    """A well-formed ML-KEM-768 encapsulation key: 3 polynomials of 256 coefficients, each < q = 3329,
    packed 12 bits each (FIPS 203 ByteEncode12), followed by a 32-byte seed. Servers check the
    coefficients are in range, so random bytes would be rejected; we never decapsulate anything."""
    out = bytearray()
    for _ in range(3 * 256 // 2):
        c0, c1 = secrets.randbelow(3329), secrets.randbelow(3329)
        out += bytes((c0 & 0xFF, (c0 >> 8) | ((c1 & 0x0F) << 4), c1 >> 4))
    return bytes(out) + secrets.token_bytes(32)


def client_hello(host: str, *, pq: bool = True, legacy: int | None = None) -> bytes:
    """legacy=None: a modern TLS 1.3/1.2 hello; legacy=0x0301/0x0302: a TLS 1.0/1.1-only hello."""
    sni = host.encode("ascii")
    exts = _ext(0x0000, _u16(b"\x00" + _u16(sni)))                       # server_name
    exts += _ext(0x000B, _u8(b"\x00"))                                   # ec_point_formats: uncompressed
    exts += _ext(0xFF01, b"\x00")                                        # renegotiation_info
    if legacy:
        ciphers = [0xC013, 0xC014, 0xC009, 0xC00A, 0x002F, 0x0035, 0x000A]
        groups = [0x001D, 0x0017, 0x0018]
        exts += _ext(0x000A, _u16(b"".join(struct.pack("!H", g) for g in groups)))
        body_version = legacy
    else:
        ciphers = [0x1301, 0x1302, 0x1303, 0xC02B, 0xC02F, 0xC02C, 0xC030, 0xCCA9, 0xCCA8, 0xC013, 0xC014, 0x002F, 0x0035]
        groups = ([0x11EC] if pq else []) + [0x001D, 0x0017, 0x0018]
        sigalgs = [0x0403, 0x0804, 0x0401, 0x0503, 0x0805, 0x0501, 0x0806, 0x0601, 0x0807, 0x0201]
        x25519 = secrets.token_bytes(32)
        shares = b""
        if pq:
            shares += struct.pack("!H", 0x11EC) + _u16(mlkem768_encapsulation_key() + x25519)
        shares += struct.pack("!H", 0x001D) + _u16(secrets.token_bytes(32))
        exts += _ext(0x000A, _u16(b"".join(struct.pack("!H", g) for g in groups)))   # supported_groups
        exts += _ext(0x000D, _u16(b"".join(struct.pack("!H", s) for s in sigalgs)))  # signature_algorithms
        exts += _ext(0x0010, _u16(_u8(b"h2") + _u8(b"http/1.1")))                     # ALPN
        exts += _ext(0x0017, b"")                                                     # extended_master_secret
        exts += _ext(0x002B, _u8(b"\x03\x04\x03\x03"))                               # supported_versions
        exts += _ext(0x002D, _u8(b"\x01"))                                           # psk_key_exchange_modes
        exts += _ext(0x0033, _u16(shares))                                           # key_share
        body_version = 0x0303
    body = struct.pack("!H", body_version) + secrets.token_bytes(32) + _u8(secrets.token_bytes(32))
    body += _u16(b"".join(struct.pack("!H", c) for c in ciphers)) + _u8(b"\x00") + _u16(exts)
    handshake = b"\x01" + _u24(body)
    return b"\x16" + struct.pack("!H", 0x0301) + _u16(handshake)


def _recv_exact(sock: socket.socket, n: int, deadline: float) -> bytes:
    buf = b""
    while len(buf) < n:
        sock.settimeout(max(0.1, min(TIMEOUT, deadline - time.monotonic())))
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("connection closed")
        buf += chunk
    return buf


def read_server_hello(sock: socket.socket, deadline: float) -> dict:
    """Read records until the ServerHello (or an alert) arrives, and decode what matters."""
    data = b""
    while True:
        head = _recv_exact(sock, 5, deadline)
        ctype, _ver, length = head[0], head[1:3], struct.unpack("!H", head[3:5])[0]
        if length > 18432:
            raise ValueError("record too large")
        frag = _recv_exact(sock, length, deadline)
        if ctype == 21:
            return {"alert": ALERTS.get(frag[1] if len(frag) > 1 else 0, f"alert {frag[1] if len(frag) > 1 else '?'}")}
        if ctype != 22:
            raise ValueError("unexpected record")
        data += frag
        if len(data) >= 4:
            hlen = struct.unpack("!I", b"\x00" + data[1:4])[0]
            if len(data) >= 4 + hlen:
                break
    if data[0] != 2:
        raise ValueError("not a ServerHello")
    p = 4
    legacy_version = struct.unpack("!H", data[p:p + 2])[0]; p += 2
    random = data[p:p + 32]; p += 32
    sid_len = data[p]; p += 1 + sid_len
    cipher = struct.unpack("!H", data[p:p + 2])[0]; p += 2
    p += 1  # compression
    version, group, hrr = legacy_version, None, random == HRR_RANDOM
    if p + 2 <= 4 + struct.unpack("!I", b"\x00" + data[1:4])[0]:
        ext_len = struct.unpack("!H", data[p:p + 2])[0]; p += 2
        end = p + ext_len
        while p + 4 <= end:
            et, el = struct.unpack("!HH", data[p:p + 4]); p += 4
            ev = data[p:p + el]; p += el
            if et == 0x002B and len(ev) >= 2:
                version = struct.unpack("!H", ev[:2])[0]
            elif et == 0x0033 and len(ev) >= 2:
                group = struct.unpack("!H", ev[:2])[0]
    return {"version": VERSIONS.get(version, hex(version)), "cipher": CIPHERS.get(cipher, hex(cipher)),
            "group": GROUPS.get(group, hex(group)) if group is not None else None,
            "pq": group in PQ_GROUPS, "hrr": hrr}


def _connect(ip: str, port: int, deadline: float) -> socket.socket:
    if not is_public(ip):
        raise ScanError("refusing non-public address")
    if port not in (443, 25, 22):
        raise ScanError("refusing port")
    fam = socket.AF_INET6 if ":" in ip else socket.AF_INET
    s = socket.socket(fam, socket.SOCK_STREAM)
    s.settimeout(max(0.1, min(TIMEOUT, deadline - time.monotonic())))
    s.connect((ip, port))
    return s


def _smtp_starttls(s: socket.socket, deadline: float) -> None:
    def read_reply() -> bytes:
        out = b""
        while True:
            line = b""
            while not line.endswith(b"\n"):
                line += _recv_exact(s, 1, deadline)
                if len(line) > 1024:
                    raise ValueError("SMTP line too long")
            out += line
            if len(line) < 4 or line[3:4] != b"-":
                return out
    if not read_reply().startswith(b"220"):
        raise ValueError("no SMTP greeting")
    s.sendall(b"EHLO pqcheck.mshshuvo.com\r\n")
    ehlo = read_reply()
    if b"STARTTLS" not in ehlo.upper():
        raise ScanError("no STARTTLS")
    s.sendall(b"STARTTLS\r\n")
    if not read_reply().startswith(b"220"):
        raise ValueError("STARTTLS refused")


def tls_probe(host: str, ip: str, port: int, deadline: float, *, legacy: int | None = None) -> dict:
    s = _connect(ip, port, deadline)
    try:
        if port == 25:
            _smtp_starttls(s, deadline)
        s.sendall(client_hello(host, legacy=legacy))
        return read_server_hello(s, deadline)
    finally:
        s.close()


def cert_info(host: str, ip: str, deadline: float) -> dict:
    s = _connect(ip, 443, deadline)
    ctx = ssl.create_default_context()
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE   # we only read the certificate; trust is checked separately below
    try:
        with ctx.wrap_socket(s, server_hostname=host) as t:
            der = t.getpeercert(binary_form=True)
    finally:
        s.close()
    cert = x509.load_der_x509_certificate(der)
    key = cert.public_key()
    if isinstance(key, rsa.RSAPublicKey): kind, bits = "RSA", key.key_size
    elif isinstance(key, ec.EllipticCurvePublicKey): kind, bits = f"ECDSA {key.curve.name}", key.key_size
    elif isinstance(key, ed25519.Ed25519PublicKey): kind, bits = "Ed25519", 256
    elif isinstance(key, ed448.Ed448PublicKey): kind, bits = "Ed448", 456
    elif isinstance(key, dsa.DSAPublicKey): kind, bits = "DSA", key.key_size
    else: kind, bits = type(key).__name__, 0
    try:
        issuer = cert.issuer.get_attributes_for_oid(x509.NameOID.ORGANIZATION_NAME)[0].value
    except IndexError:
        issuer = cert.issuer.rfc4514_string()[:120]
    sig = cert.signature_hash_algorithm.name if cert.signature_hash_algorithm else "none"
    trusted = True
    try:
        s2 = _connect(ip, 443, deadline)
        verify = ssl.create_default_context()
        verify.minimum_version = ssl.TLSVersion.TLSv1_2
        with verify.wrap_socket(s2, server_hostname=host):
            pass
    except ssl.SSLCertVerificationError:
        trusted = False
    except OSError:
        pass
    return {"key": kind, "bits": bits, "sig": sig, "issuer": str(issuer)[:120],
            "expires": cert.not_valid_after_utc.date().isoformat(), "trusted": trusted}


def ssh_probe(host: str, ip: str, deadline: float) -> dict:
    s = _connect(ip, 22, deadline)
    try:
        banner = b""
        for _ in range(20):                       # servers may send lines before the identification string
            line = b""
            while not line.endswith(b"\n"):
                line += _recv_exact(s, 1, deadline)
                if len(line) > 255:
                    raise ValueError("banner too long")
            if line.startswith(b"SSH-"):
                banner = line.strip()
                break
        if not banner:
            raise ValueError("no SSH banner")
        s.sendall(SSH_ID)
        plen = struct.unpack("!I", _recv_exact(s, 4, deadline))[0]
        if plen > 35000:
            raise ValueError("packet too large")
        pkt = _recv_exact(s, plen, deadline)
        payload = pkt[1:plen - pkt[0]]
        if payload[:1] != b"\x14":
            raise ValueError("not KEXINIT")
        p = 17
        lists = []
        for _ in range(2):
            n = struct.unpack("!I", payload[p:p + 4])[0]; p += 4
            lists.append(payload[p:p + n].decode("ascii", "replace").split(",")); p += n
    finally:
        s.close()
    kex, hostkeys = lists
    return {"banner": banner.decode("ascii", "replace")[:80], "kex": kex[:30], "hostkeys": hostkeys[:20],
            "pq": any(k in SSH_PQ_KEX for k in kex)}


# ------------------------------------------------------------------ DNS
def _resolver() -> dns.resolver.Resolver:
    r = dns.resolver.Resolver(configure=False)
    r.nameservers = [RESOLVER]
    r.timeout = r.lifetime = 4.0
    return r


def resolve(name: str) -> tuple[list[str], list[str]]:
    """Public A/AAAA addresses and the CNAME chain for a name."""
    r = _resolver()
    ips, cnames = [], []
    for rtype in ("A", "AAAA"):
        ans = _quiet(lambda: r.resolve(name, rtype))  # absent records are normal
        if ans is None:
            continue
        ips += [a.to_text() for a in ans]
        if ans.canonical_name.to_text().rstrip(".") != name:
            cnames.append(ans.canonical_name.to_text())
    return [ip for ip in dict.fromkeys(ips) if is_public(ip)][:2], cnames


def dns_checks(domain: str) -> dict:
    r = _resolver()
    out: dict = {"dnssec": False, "caa": [], "mx": [], "dkim": []}
    try:
        q = dns.message.make_query(domain, dns.rdatatype.SOA, want_dnssec=True)
        resp = dns.query.udp(q, RESOLVER, timeout=4.0)
        out["dnssec"] = bool(resp.flags & dns.flags.AD)
    except Exception:  # noqa: BLE001
        out["dnssec"] = None
    out["caa"] = [a.to_text()[:120] for a in (_quiet(lambda: r.resolve(domain, "CAA")) or [])][:6]
    mx = sorted(_quiet(lambda: r.resolve(domain, "MX")) or [], key=lambda a: a.preference)
    out["mx"] = [a.exchange.to_text().rstrip(".") for a in mx][:4]
    for sel in DKIM_SELECTORS:
        records = _quiet(lambda: r.resolve(f"{sel}._domainkey.{domain}", "TXT"))
        if records is None:
            continue
        txt = "".join(b.decode("ascii", "replace") for a in records for b in a.strings)
        tags = dict(t.strip().split("=", 1) for t in txt.split(";") if "=" in t)
        k, p = tags.get("k", "rsa").strip().lower(), re.sub(r"\s+", "", tags.get("p", ""))
        bits = 0
        if p and k == "rsa":
            try:
                import base64
                key = load_der_public_key(base64.b64decode(p))
                bits = key.key_size if isinstance(key, rsa.RSAPublicKey) else 0
            except Exception:  # noqa: BLE001
                bits = 0
        elif p and k == "ed25519":
            bits = 256
        out["dkim"].append({"selector": sel, "type": k, "bits": bits, "revoked": not p})
    return out


# ------------------------------------------------------------------ scan
def scan(domain: str) -> dict:
    domain = valid_domain(domain)
    start = time.monotonic()
    deadline = start + SCAN_BUDGET
    result: dict = {"domain": domain, "scanned_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "method": "1.0",
                    "web": [], "mail": [], "ssh": [], "dns": {}, "notes": []}

    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        dns_future = pool.submit(dns_checks, domain)
        names = {n: pool.submit(resolve, f"{n}.{domain}" if n else domain) for n in dict.fromkeys(WEB_NAMES + SSH_NAMES)}
        result["dns"] = dns_future.result()
        resolved = {n: f.result() for n, f in names.items()}

        # One address per host name, de-duplicated by address so a shared front door is probed once.
        seen: set[str] = set()
        web_targets, ssh_targets = [], []
        for n in WEB_NAMES:
            ips, cnames = resolved[n]
            host = f"{n}.{domain}" if n else domain
            if ips and ips[0] not in seen and len(web_targets) < MAX_HTTPS:
                seen.add(ips[0])
                web_targets.append((host, ips[0], cdn_for(ips[0], cnames)))
        ssh_seen: set[str] = set()
        for n in SSH_NAMES:
            ips, _ = resolved[n]
            host = f"{n}.{domain}" if n else domain
            if ips and ips[0] not in ssh_seen and len(ssh_targets) < MAX_SSH:
                ssh_seen.add(ips[0])
                ssh_targets.append((host, ips[0]))
        mx_targets = []
        for mx in result["dns"]["mx"][:MAX_MX]:
            ips, _ = resolve(mx)
            if ips:
                mx_targets.append((mx, ips[0]))

        def web_job(host: str, ip: str, cdn: str) -> dict:
            row: dict = {"host": host, "ip": ip, "cdn": cdn}
            try:
                row["hello"] = tls_probe(host, ip, 443, deadline)
            except Exception as e:  # noqa: BLE001
                row["error"] = _why(e)
                return row
            legacy = []
            for v in (0x0301, 0x0302):
                h = _quiet(lambda v=v: tls_probe(host, ip, 443, deadline, legacy=v))  # refusal is the good outcome
                if h and h.get("version") == VERSIONS[v]:
                    legacy.append(VERSIONS[v])
            row["legacy"] = legacy
            try:
                row["cert"] = cert_info(host, ip, deadline)
            except Exception as e:  # noqa: BLE001
                row["cert_error"] = _why(e)
            return row

        def mail_job(host: str, ip: str) -> dict:
            row: dict = {"host": host, "ip": ip}
            try:
                row["hello"] = tls_probe(host, ip, 25, deadline)
            except ScanError as e:
                row["error"] = str(e)
            except Exception as e:  # noqa: BLE001
                row["error"] = _why(e)
            return row

        def ssh_job(host: str, ip: str) -> dict:
            row: dict = {"host": host, "ip": ip}
            try:
                row.update(ssh_probe(host, ip, deadline))
            except Exception as e:  # noqa: BLE001
                row["error"] = _why(e)
            return row

        jobs = [("web", pool.submit(web_job, *t)) for t in web_targets]
        jobs += [("mail", pool.submit(mail_job, *t)) for t in mx_targets]
        jobs += [("ssh", pool.submit(ssh_job, *t)) for t in ssh_targets]
        for kind, f in jobs:
            try:
                result[kind].append(f.result(timeout=max(1.0, deadline - time.monotonic() + 2)))
            except cf.TimeoutError:
                result["notes"].append(f"A {kind} check ran out of time.")
    # SSH rows that only failed to connect are dropped: most hosts don't expose SSH.
    result["ssh"] = [r for r in result["ssh"] if r.get("error") not in ("connection refused", "timed out", "not reachable")]
    if not result["web"]:
        result["notes"].append("No web servers were found for this domain.")
    result["seconds"] = round(time.monotonic() - start, 1)
    return result


def _quiet(fn):
    """Run a probe or lookup whose failure is an expected, reportable outcome (no record, refused)."""
    try:
        return fn()
    except (dns.exception.DNSException, OSError, ValueError, IndexError, struct.error, ScanError):
        return None


def _why(e: Exception) -> str:
    if isinstance(e, socket.timeout | TimeoutError):
        return "timed out"
    if isinstance(e, ConnectionRefusedError):
        return "connection refused"
    if isinstance(e, ConnectionError):
        return "connection closed"
    if isinstance(e, ScanError):
        return str(e)
    if isinstance(e, OSError):
        return "not reachable"
    return "unexpected reply"


if __name__ == "__main__":  # manual check: python scanner.py example.com
    import json
    import sys
    print(json.dumps(scan(sys.argv[1] if len(sys.argv) > 1 else "example.com"), indent=2))
