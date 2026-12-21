FROM node:24-alpine AS ui
WORKDIR /build
COPY src/ src/
COPY bundle.cjs ./
COPY tests/app.test.cjs tests/
RUN node bundle.cjs && node --test tests/app.test.cjs

FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 SG_DB=/app/data/runtime.sqlite3
COPY requirements-server.txt ./
RUN pip install --no-cache-dir -r requirements-server.txt && useradd --uid 10001 --create-home analyst && mkdir /app/data && chown analyst /app/data
COPY agent.py server.py ./
COPY --from=ui /build/dist/index.html dist/index.html
USER analyst
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD python -c "import urllib.request,os;urllib.request.urlopen('http://127.0.0.1:'+os.getenv('PORT','8000')+'/healthz',timeout=4)"
CMD ["sh","-c","exec uvicorn server:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
