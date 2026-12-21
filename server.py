"""Single-operator SupplyGuard server. Run one worker behind a TLS proxy."""
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from collections import deque
from threading import Lock
import base64, json, os, secrets, sqlite3, time
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from agent import load_cases, investigate

ROOT = Path(__file__).resolve().parent
recent = deque()
lock = Lock()


@contextmanager
def database():
    conn = sqlite3.connect(app.state.path, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            yield conn
    finally:
        conn.close()


@asynccontextmanager
async def lifespan(app):
    password = os.getenv("SUPPLYGUARD_PASSWORD","")
    if len(password)<16:
        raise RuntimeError("Set SUPPLYGUARD_PASSWORD to at least 16 characters")
    app.state.auth = b"Basic "+base64.b64encode(("analyst:"+password).encode())
    app.state.path = Path(os.getenv("SG_DB",ROOT/"data/runtime.sqlite3"))
    app.state.path.parent.mkdir(parents=True, exist_ok=True)
    page = (ROOT/"dist/index.html").read_text(encoding="utf8")
    app.state.page = page.replace("/*SERVER*/false","true")
    data, _ = json.JSONDecoder().raw_decode(page.split("const data=",1)[1])
    app.state.ids = {f"{r['day']}-{r['sku']}" for r in data["alerts"]}
    with database() as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY, payload TEXT);
        CREATE TABLE IF NOT EXISTS events(at TEXT,kind TEXT,id TEXT,extra TEXT);
        CREATE TABLE IF NOT EXISTS runs(at TEXT,id TEXT,ms INT,failed INT,prompt INT,completion INT,trace TEXT);
        BEGIN IMMEDIATE;
        """)
        load_cases(db,data)
    yield


app = FastAPI(lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)


@app.middleware("http")
async def protect(req: Request, call_next):
    if req.url.path != "/healthz":
        if not secrets.compare_digest(req.headers.get("authorization","").encode(),app.state.auth):
            return Response(status_code=401,headers={"WWW-Authenticate":'Basic realm="SupplyGuard"'})
        if req.method=="POST":
            origin = req.headers.get("origin")
            if origin and urlsplit(origin).netloc.lower()!=req.headers.get("host","").lower():
                return Response(status_code=403)
            if req.headers.get("content-type","").split(";")[0]!="application/json":
                return Response(status_code=415)
            length=req.headers.get("content-length","")
            if not length.isdigit() or len(length)>6 or int(length)>16384:
                return Response(status_code=413)
    response = await call_next(req)
    response.headers.update({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
        "Referrer-Policy":"no-referrer","X-Frame-Options":"DENY",
        "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; worker-src blob:; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
    return response


class Case(BaseModel):
    model_config = ConfigDict(extra='forbid',strict=True)
    id: str = Field(max_length=50)


class Review(Case):
    done: bool = False
    note: str = Field(default="",max_length=1500)
    label: Literal["Useful","Unhelpful",""] = ""


class Event(Case):
    kind: Literal["Approved","Declined","Follow-up","Reviewed","Reopened","Rated Useful","Rated Unhelpful"]
    extra: str = Field(default="",max_length=4096)


def known(x):
    if x.id not in app.state.ids:
        raise HTTPException(404,"Unknown case")


def now():
    return datetime.now(timezone.utc).isoformat()


def enabled():
    return bool(os.getenv("OPENAI_API_KEY")) and os.getenv("SG_ENABLE_AI")=="1"


@app.get("/healthz")
def health():
    with database() as db:
        return {"ok":bool(db.execute("SELECT 1 FROM cases LIMIT 1").fetchone())}


@app.get("/")
def home():
    return HTMLResponse(app.state.page)


@app.get("/api/status")
def status():
    with database() as db:
        n,f,ms,p,c=db.execute("SELECT count(*),sum(failed),avg(ms),sum(prompt),sum(completion) FROM runs").fetchone()
    p,c=p or 0,c or 0
    cost="No model usage" if not p+c else "Rates unset"
    if os.getenv("SG_INPUT_USD_M") and os.getenv("SG_OUTPUT_USD_M"):
        cost="Estimated $%.5f"%((p*float(os.environ["SG_INPUT_USD_M"])+c*float(os.environ["SG_OUTPUT_USD_M"]))/1e6)
    return dict(name="SupplyGuard",llm=enabled(),runs=n,failures=f or 0,ms=round(ms or 0),tokens=p+c,cost=cost)


@app.get("/api/state")
def state():
    with database() as db:
        reviews={k:json.loads(v) for k,v in db.execute("SELECT * FROM reviews")}
        events=[dict(r) for r in db.execute("SELECT * FROM events ORDER BY rowid DESC LIMIT 250")]
        decisions=[]
        follow={}
        for kind,key,extra in db.execute("""SELECT kind,id,extra FROM events
                WHERE kind IN ('Approved','Declined','Follow-up') ORDER BY rowid DESC"""):
            v=json.loads(extra)
            pair=(key,v['at'])
            if kind=='Follow-up':
                follow.setdefault(pair,v['outcome'])
            else:
                decisions.append({**v,"outcome":follow.get(pair,"")})
                if len(decisions)>=250:break
    return dict(reviews=reviews,events=events,decisions=decisions)


@app.post("/api/review")
def review(x: Review):
    known(x)
    with database() as db:
        db.execute("INSERT OR REPLACE INTO reviews VALUES(?,?)",(x.id,x.model_dump_json(exclude={'id'})))
    return {"saved":True}


@app.post("/api/events")
def event(x: Event):
    known(x)
    if x.kind in ("Approved","Declined","Follow-up"):
        try:
            v=json.loads(x.extra)
            datetime.fromisoformat(v["at"].replace("Z","+00:00"))
            if x.kind=="Follow-up":
                valid=isinstance(v["outcome"],str) and 0<len(v["outcome"])<=350
            else:
                valid=(v["id"]==x.id and v["status"]==x.kind and isinstance(v["plan"],str)
                    and type(v["net"]) in (int,float) and abs(v["net"])<1e10
                    and isinstance(v["inputs"],dict) and all(type(a)==int for a in v["inputs"].values()))
            json.dumps(v,allow_nan=False)
            if not valid: raise ValueError()
        except (AttributeError,KeyError,ValueError,TypeError,RecursionError):
            raise HTTPException(422,"Invalid simulation record")
    with database() as db:
        db.execute("INSERT INTO events VALUES(?,?,?,?)",(now(),x.kind,x.id,x.extra))
    return {"saved":True}


@app.post("/api/investigate")
def run(x: Case):
    known(x)
    start=time.monotonic()
    with lock:
        while recent and start-recent[0]>60:recent.popleft()
        if len(recent)>=12:raise HTTPException(429,"Up to 12 investigations per minute")
        recent.append(start)
    with database() as db:
        r=investigate(db,x.id,enabled())
        r["ms"]=round(1000*(time.monotonic()-start))
        db.execute("INSERT INTO runs VALUES(?,?,?,?,?,?,?)",
                   (now(),x.id,r["ms"],r["failed"],r["prompt"],r["completion"],json.dumps(r["tools"])))
    return r
