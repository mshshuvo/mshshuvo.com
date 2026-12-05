"""Tests for the post-quantum scanner against local servers (no internet needed).

The TLS tests run a real Python ssl server. With OpenSSL 3.5 or later the server supports
X25519MLKEM768, so the scanner must see it selected; a server limited to classical curves must not.
"""
import socket
import ssl
import struct
import subprocess
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

import scanner

HAS_MLKEM = ssl.OPENSSL_VERSION_INFO >= (3, 5)


def make_cert(tmp: Path) -> tuple[str, str]:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID
    import datetime as dt
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "test.example"), x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Test CA")])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(1).not_valid_before(now - dt.timedelta(days=1)).not_valid_after(now + dt.timedelta(days=30))
            .add_extension(x509.SubjectAlternativeName([x509.DNSName("test.example")]), False).sign(key, hashes.SHA256()))
    c, k = tmp / "c.pem", tmp / "k.pem"
    c.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    k.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    return str(c), str(k)


class TLSServer:
    """Accepts connections and completes (or fails) TLS handshakes in a background thread."""

    def __init__(self, certfile: str, keyfile: str, *, groups: str | None = None, min_version=ssl.TLSVersion.TLSv1_2):
        self.ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        self.ctx.load_cert_chain(certfile, keyfile)
        self.ctx.minimum_version = min_version
        if groups:
            self.ctx.set_ecdh_curve(groups)
        self.sock = socket.socket()
        self.sock.bind(("127.0.0.1", 0))
        self.sock.listen(8)
        self.port = self.sock.getsockname()[1]
        threading.Thread(target=self._serve, daemon=True).start()

    def _serve(self):
        while True:
            try:
                c, _ = self.sock.accept()
            except OSError:
                return
            threading.Thread(target=self._one, args=(c,), daemon=True).start()

    def _one(self, c):
        try:
            with self.ctx.wrap_socket(c, server_side=True) as t:
                t.recv(1)
        except Exception:
            pass

    def close(self):
        self.sock.close()


def probe(port, **kw):
    """tls_probe against localhost, with the public-address guard and port allow-list relaxed."""
    real = socket.socket.connect
    with mock.patch.object(scanner, "is_public", return_value=True), \
         mock.patch.object(socket.socket, "connect", lambda self, addr: real(self, (addr[0], port))):
        return scanner.tls_probe("test.example", "127.0.0.1", 443, time.monotonic() + 5, **kw)


class ClientHelloTests(unittest.TestCase):
    def test_mlkem_key_is_well_formed(self):
        ek = scanner.mlkem768_encapsulation_key()
        self.assertEqual(len(ek), 1184)
        coeffs = []
        for i in range(0, 1152, 3):
            b0, b1, b2 = ek[i:i + 3]
            coeffs += [b0 | ((b1 & 0x0F) << 8), (b1 >> 4) | (b2 << 4)]
        self.assertEqual(len(coeffs), 768)
        self.assertTrue(all(c < 3329 for c in coeffs))

    def test_hello_structure(self):
        hello = scanner.client_hello("example.com")
        self.assertEqual(hello[0], 0x16)
        self.assertEqual(struct.unpack("!H", hello[3:5])[0], len(hello) - 5)
        self.assertEqual(hello[5], 0x01)
        self.assertIn(b"example.com", hello)
        self.assertIn(struct.pack("!H", 0x11EC), hello)
        self.assertGreater(len(hello), 1300)
        legacy = scanner.client_hello("example.com", legacy=0x0301)
        self.assertNotIn(struct.pack("!HH", 0x11EC, 1216), legacy)


@unittest.skipUnless(HAS_MLKEM, "needs OpenSSL 3.5+ in Python's ssl module")
class LiveTLSTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.cert, cls.key = make_cert(Path(cls.tmp.name))

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_pq_server_selects_hybrid(self):
        srv = TLSServer(self.cert, self.key)
        try:
            r = probe(srv.port)
        finally:
            srv.close()
        self.assertEqual(r["version"], "TLS 1.3")
        self.assertEqual(r["group"], "X25519MLKEM768")
        self.assertTrue(r["pq"])

    def test_classical_server_selects_x25519(self):
        srv = TLSServer(self.cert, self.key, groups="X25519")
        try:
            r = probe(srv.port)
        finally:
            srv.close()
        self.assertEqual(r["group"], "x25519")
        self.assertFalse(r["pq"])

    def test_hello_retry_when_only_p256(self):
        srv = TLSServer(self.cert, self.key, groups="prime256v1")
        try:
            r = probe(srv.port)
        finally:
            srv.close()
        self.assertTrue(r["hrr"])
        self.assertEqual(r["group"], "secp256r1")
        self.assertFalse(r["pq"])

    def test_legacy_tls_refused_by_modern_server(self):
        srv = TLSServer(self.cert, self.key)
        try:
            r = probe(srv.port, legacy=0x0301)
        except Exception:
            r = {"alert": "closed"}
        finally:
            srv.close()
        self.assertNotEqual(r.get("version"), "TLS 1.0")


class SSHTests(unittest.TestCase):
    def test_kexinit_parsing(self):
        kex = b"mlkem768x25519-sha256,curve25519-sha256,ext-info-s"
        hk = b"ssh-ed25519,rsa-sha2-512"
        payload = b"\x14" + b"\x00" * 16
        for lst in (kex, hk) + (b"aes128-ctr",) * 8:
            payload += struct.pack("!I", len(lst)) + lst
        payload += b"\x00" + b"\x00" * 4
        pad = 8 - ((len(payload) + 5) % 8) + 4
        packet = struct.pack("!IB", len(payload) + pad + 1, pad) + payload + b"\x00" * pad

        srv = socket.socket(); srv.bind(("127.0.0.1", 0)); srv.listen(1)
        port = srv.getsockname()[1]

        def serve():
            c, _ = srv.accept()
            c.sendall(b"SSH-2.0-OpenSSH_10.0\r\n")
            c.recv(100)
            c.sendall(packet)
            time.sleep(0.2)
            c.close()
        threading.Thread(target=serve, daemon=True).start()
        real = socket.socket.connect
        with mock.patch.object(scanner, "is_public", return_value=True), \
             mock.patch.object(socket.socket, "connect", lambda self, addr: real(self, (addr[0], port))):
            r = scanner.ssh_probe("h", "127.0.0.1", time.monotonic() + 5)
        srv.close()
        self.assertTrue(r["pq"])
        self.assertEqual(r["kex"][0], "mlkem768x25519-sha256")
        self.assertIn("ssh-ed25519", r["hostkeys"])


class SafetyTests(unittest.TestCase):
    def test_domain_validation(self):
        self.assertEqual(scanner.valid_domain("https://Example.COM/path"), "example.com")
        for bad in ["", "localhost", "127.0.0.1", "exa mple.com", "-bad.com", "a" * 300 + ".com", "example", "[::1]"]:
            with self.assertRaises(scanner.ScanError, msg=bad):
                scanner.valid_domain(bad)

    def test_private_addresses_refused(self):
        for ip in ["127.0.0.1", "10.0.0.1", "192.168.1.1", "169.254.169.254", "::1", "fc00::1", "100.64.0.1"]:
            self.assertFalse(scanner.is_public(ip), ip)
            with self.assertRaises(scanner.ScanError):
                scanner._connect(ip, 443, time.monotonic() + 1)
        self.assertTrue(scanner.is_public("8.8.8.8"))

    def test_only_allowed_ports(self):
        with self.assertRaises(scanner.ScanError):
            scanner._connect("8.8.8.8", 3389, time.monotonic() + 1)

    def test_cdn_labels(self):
        self.assertEqual(scanner.cdn_for("104.16.1.1", []), "Cloudflare")
        self.assertEqual(scanner.cdn_for("8.8.8.8", ["d1.cloudfront.net."]), "Amazon CloudFront")
        self.assertEqual(scanner.cdn_for("8.8.8.8", []), "")


class ServerTests(unittest.TestCase):
    def test_requires_token(self):
        port = 18765
        import os, sys
        env = {**os.environ, "PQSCAN_TOKEN": "x" * 40, "PORT": str(port)}
        p = subprocess.Popen([sys.executable, "server.py"], cwd=Path(__file__).parent, env=env)
        try:
            import urllib.request, urllib.error, json
            for _ in range(50):
                try:
                    urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=1); break
                except Exception:
                    time.sleep(0.1)
            req = urllib.request.Request(f"http://127.0.0.1:{port}/scan", data=b'{"domain":"example.com"}', method="POST")
            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(req, timeout=3)
            self.assertEqual(cm.exception.code, 401)
            req = urllib.request.Request(f"http://127.0.0.1:{port}/scan", data=b'{"domain":"localhost"}', method="POST",
                                         headers={"Authorization": "Bearer " + "x" * 40})
            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(req, timeout=3)
            self.assertEqual(cm.exception.code, 400)
            self.assertIn("domain", json.loads(cm.exception.read())["error"])
        finally:
            p.terminate(); p.wait()


if __name__ == "__main__":
    unittest.main()
