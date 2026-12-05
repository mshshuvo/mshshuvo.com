# Post-quantum readiness scanner (free container host). Standard library HTTP server, two pinned
# dependencies, runs as an unprivileged user.
FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && useradd --system --uid 10001 --no-create-home scanner
COPY scanner.py server.py ./
USER 10001
EXPOSE 10000
HEALTHCHECK --interval=60s --timeout=5s CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:10000/health',timeout=3)"
CMD ["python", "server.py"]
