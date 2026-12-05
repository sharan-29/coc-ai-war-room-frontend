# Backend integration

The War Room frontend talks to the existing FastAPI backend over HTTP. Nothing is mocked: every analysis, detection and health value on screen comes from a backend reply.

## Run locally

Backend (from `backend/`, adjust the module path if your app object lives elsewhere):

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend (from this project):

```bash
cp .env.example .env      # VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
bun install
bun run dev               # http://localhost:8080
```

The address can also be changed per browser in **Settings → Backend address**.

## Endpoints used

| Page | Call | Contract source |
| --- | --- | --- |
| Top bar, System Status, Settings test | `GET /health` → `{status, project, version}` | `app/api/schemas.py` |
| Command Center | `GET /project` → `{project_name, version, supported_town_halls, development_status}` | `app/api/schemas.py` |
| Base Analysis → Battle input check | `POST /analysis/validate` with `AnalysisRequest` → `{analysis_id, status, message}` | `app/api/schemas.py` |
| Base Analysis → Generic detection | `POST /vision/detect`, multipart field `file` | reply format not shared yet |
| Base Analysis → Experimental Mode, Threat Intelligence | `POST /analysis/base` | **not in the shared `routes.py`** |
| Game Knowledge | `GET /game/knowledge` | new, see below |

`/analysis/base` and `/vision/detect` replies are read by field-name matching in `src/lib/api/normalize.ts`, and the raw reply is always shown. Once their real formats are known, tighten that file.

## CORS (required)

The browser calls the backend directly, so FastAPI must allow the frontend's origin. In the file that creates the app (usually `app/main.py`):

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        # add the hosted preview/published address of this frontend if you use it
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
```

Using the hosted (https) preview against a backend on `http://127.0.0.1` works only in the browser on the same machine as the backend, and the browser may ask for permission to reach local network devices. Safari blocks it; use Chrome, or run the frontend locally.

## New endpoint: game knowledge

The browser cannot read `backend/data/game/*.json`, so add this to `backend/app/api/routes.py`. Existing routes are untouched.

```python
import json
from pathlib import Path

# backend/app/api/routes.py -> backend/data/game
GAME_DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "game"


def _load_game_file(name: str):
    path = GAME_DATA_DIR / name
    if not path.is_file():
        raise HTTPException(status_code=404, detail=f"Game data file not found: {name}")
    try:
        with path.open(encoding="utf-8") as handle:
            return json.load(handle)
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=500, detail=f"{name} is not valid JSON: {error}")


@router.get("/game/knowledge")
def game_knowledge():
    return {
        "buildings": _load_game_file("buildings.json"),
        "troops": _load_game_file("troops.json"),
        "spells": _load_game_file("spells.json"),
        "town_halls": _load_game_file("town_halls.json"),
    }
```

The files are returned as they are; the page shows "Not available" for any field a record lacks.
