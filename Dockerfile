# Crate for a NAS: the web app plus the server that keeps the shared database.
FROM python:3.13-alpine
WORKDIR /app
COPY server/crate_server.py server/run.py server/
COPY web web
ENV CRATE_DATA=/data PYTHONUNBUFFERED=1
VOLUME /data
EXPOSE 8765
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8765/api/info || exit 1
CMD ["python", "server/run.py"]
