import json
import re
import shlex

from pathlib import Path

SKIP_DIRS = {"node_modules", "venv", "env", "__pycache__", "target", "build", "dist", "out", "vendor", "bin", "obj", "coverage", "tmp", "log"}
MAX_DEPTH = 2
MAX_FOLDERS = 300

NODE_FRAMEWORKS = [("next", "Next.js"), ("@angular/core", "Angular"), ("nuxt", "Nuxt"), ("@sveltejs/kit", "SvelteKit"), ("astro", "Astro"), ("@nestjs/core", "NestJS"), ("react-scripts", "Create React App"), ("vite", "Vite"), ("express", "Express")]
PY_ENTRIES = ["main.py", "app.py", "app/main.py", "src/main.py", "server.py", "run.py", "wsgi.py"]
GO_FRAMEWORKS = [("gin-gonic/gin", "Gin"), ("labstack/echo", "Echo"), ("gofiber/fiber", "Fiber"), ("go-chi/chi", "Chi")]
RUST_FRAMEWORKS = [("actix-web", "Actix Web"), ("axum", "Axum"), ("rocket", "Rocket")]


def _read(path: Path, limit: int = 200_000) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")[:limit]
    except OSError:
        return ""


def _command(root: str, label: str, command: str, kind: str, port: int | None = None) -> dict:
    location = root or "."
    full = command if location == "." else f"cd {shlex.quote(location)} && {command}"

    return {"id": f"{location}::{label}", "label": label, "command": full, "kind": kind, "port": port, "root": location}


def _project(root: str, kind: str, framework: str, commands: list[dict], note: str = "") -> dict:
    return {"root": root or ".", "type": kind, "framework": framework, "commands": commands, "note": note}


def _node_host_flag(script: str) -> str:
    if "--host" in script or " -H " in script or "--hostname" in script:
        return ""

    if "next dev" in script:
        return " -H 0.0.0.0"

    if any(tool in script for tool in ("vite", "ng serve", "astro", "svelte-kit")):
        return " --host 0.0.0.0"

    return ""


def _node_port(script: str, deps: dict) -> int:
    match = re.search(r"(?:--port[= ]|-p )(\d+)", script)

    if match:
        return int(match.group(1))

    if "ng serve" in script or "@angular/core" in deps:
        return 4200

    if "vite" in script or "astro" in script:
        return 5173 if "astro" not in script else 4321

    return 3000


def _node(folder: Path, root: str) -> dict | None:
    manifest = folder / "package.json"

    if not manifest.is_file():
        return None

    try:
        data = json.loads(_read(manifest) or "{}")
    except ValueError:
        data = {}

    scripts = data.get("scripts") or {}
    deps = {**(data.get("dependencies") or {}), **(data.get("devDependencies") or {})}
    manager = "pnpm" if (folder / "pnpm-lock.yaml").exists() else "yarn" if (folder / "yarn.lock").exists() else "npm"
    runner = "npm run" if manager == "npm" else manager
    framework = next((name for key, name in NODE_FRAMEWORKS if key in deps), "Node.js")
    commands = [_command(root, "Install dependencies", f"{manager} install", "install")]

    for name, script in scripts.items():
        kind = "dev" if name in ("dev", "start", "serve", "develop") else "test" if name.startswith("test") else "build" if name.startswith("build") else "script"
        extra = _node_host_flag(str(script)) if kind == "dev" else ""
        separator = " --" if manager == "npm" and extra else ""
        commands.append(_command(root, f"{runner} {name}", f"{runner} {name}{separator}{extra}", kind, _node_port(str(script), deps) if kind == "dev" else None))

    if not scripts:
        entry = next((name for name in ("index.js", "server.js", "app.js", "main.js") if (folder / name).is_file()), None)

        if entry:
            commands.append(_command(root, f"node {entry}", f"node {entry}", "run"))

    return _project(root, "node", framework, commands)


def _python(folder: Path, root: str) -> dict | None:
    markers = [name for name in ("requirements.txt", "pyproject.toml", "Pipfile", "setup.py", "manage.py") if (folder / name).is_file()]
    entries = [entry for entry in PY_ENTRIES if (folder / entry).is_file()]

    if not markers and not entries:
        return None

    deps = " ".join(_read(folder / name).lower() for name in ("requirements.txt", "pyproject.toml", "Pipfile"))
    framework = "Python"
    commands = []

    if (folder / "requirements.txt").is_file():
        commands.append(_command(root, "Install dependencies", "pip install -r requirements.txt", "install"))
    elif (folder / "pyproject.toml").is_file() or (folder / "setup.py").is_file():
        commands.append(_command(root, "Install dependencies", "pip install -e .", "install"))
    elif (folder / "Pipfile").is_file():
        commands.append(_command(root, "Install dependencies", "pip install pipenv && pipenv install --system", "install"))

    if (folder / "manage.py").is_file():
        framework = "Django"
        commands.append(_command(root, "Run Django server", "python manage.py runserver 0.0.0.0:8000", "dev", 8000))
        commands.append(_command(root, "Apply migrations", "python manage.py migrate", "script"))
        commands.append(_command(root, "Run Django tests", "python manage.py test", "test"))
    else:
        for entry in entries:
            source = _read(folder / entry)
            module = entry[:-3].replace("/", ".")
            fastapi = re.search(r"(\w+)\s*=\s*FastAPI\(", source)
            flask = re.search(r"(\w+)\s*=\s*Flask\(", source)

            if fastapi:
                framework = "FastAPI"
                commands.append(_command(root, "Run FastAPI server", f"uvicorn {module}:{fastapi.group(1)} --reload --host 0.0.0.0 --port 8000", "dev", 8000))
                break

            if flask:
                framework = "Flask"
                commands.append(_command(root, "Run Flask server", f"flask --app {module}:{flask.group(1)} run --host 0.0.0.0 --port 5000 --debug", "dev", 5000))
                break

            if "import streamlit" in source:
                framework = "Streamlit"
                commands.append(_command(root, "Run Streamlit app", f"streamlit run {entry} --server.address 0.0.0.0 --server.port 8000 --server.headless true", "dev", 8000))
                break
        else:
            if entries:
                commands.append(_command(root, f"python {entries[0]}", f"python {entries[0]}", "run"))

    if "pytest" in deps or (folder / "tests").is_dir() or (folder / "pytest.ini").is_file():
        commands.append(_command(root, "Run pytest", "python -m pytest", "test"))

    return _project(root, "python", framework, commands)


def _maven(folder: Path, root: str) -> dict | None:
    pom = folder / "pom.xml"

    if not pom.is_file():
        return None

    text = _read(pom)
    mvn = "sh ./mvnw" if (folder / "mvnw").is_file() else "mvn"
    spring = "spring-boot" in text
    commands = [_command(root, "Download dependencies", f"{mvn} -B dependency:resolve", "install")]

    if spring:
        commands.append(_command(root, "Run Spring Boot", f"{mvn} spring-boot:run", "dev", 8080))
    else:
        commands.append(_command(root, "Package and run jar", f"{mvn} -B package -DskipTests && java -jar \"$(ls target/*.jar | grep -v original | head -n 1)\"", "run"))

    commands.append(_command(root, "Build", f"{mvn} -B package -DskipTests", "build"))
    commands.append(_command(root, "Run tests", f"{mvn} -B test", "test"))

    return _project(root, "java", "Spring Boot (Maven)" if spring else "Java (Maven)", commands)


def _gradle(folder: Path, root: str) -> dict | None:
    build = next((folder / name for name in ("build.gradle.kts", "build.gradle") if (folder / name).is_file()), None)

    if not build:
        return None

    text = _read(build)

    if "com.android" in text:
        return _project(root, "android", "Android", [], "The Android SDK is not installed in the sandbox, so Android apps cannot be built here.")

    gradle = "sh ./gradlew" if (folder / "gradlew").is_file() else "gradle"
    spring = "org.springframework.boot" in text
    commands = []

    if spring:
        commands.append(_command(root, "Run Spring Boot", f"{gradle} bootRun", "dev", 8080))
    elif re.search(r"\bapplication\b", text):
        commands.append(_command(root, "Run application", f"{gradle} run", "run"))

    commands.append(_command(root, "Build", f"{gradle} build -x test", "build"))
    commands.append(_command(root, "Run tests", f"{gradle} test", "test"))

    language = "Kotlin" if "kotlin" in text.lower() else "Java"

    return _project(root, "java", f"Spring Boot ({language}, Gradle)" if spring else f"{language} (Gradle)", commands)


def _java_file(folder: Path, root: str) -> dict | None:
    if (folder / "pom.xml").is_file() or any((folder / name).is_file() for name in ("build.gradle", "build.gradle.kts")):
        return None

    source = next((path for path in sorted(folder.glob("*.java")) if "static void main" in _read(path)), None)

    if not source:
        return None

    return _project(root, "java", "Java", [_command(root, f"java {source.name}", f"java {source.name}", "run")])


def _go(folder: Path, root: str) -> dict | None:
    if not (folder / "go.mod").is_file():
        return None

    text = _read(folder / "go.mod")
    framework = next((name for key, name in GO_FRAMEWORKS if key in text), "Go")
    commands = [_command(root, "Download modules", "go mod download", "install")]

    if (folder / "main.go").is_file():
        commands.append(_command(root, "go run .", "go run .", "run"))

    for main in sorted((folder / "cmd").glob("*/main.go")) if (folder / "cmd").is_dir() else []:
        target = main.parent.relative_to(folder).as_posix()
        commands.append(_command(root, f"go run ./{target}", f"go run ./{target}", "run"))

    commands.append(_command(root, "Build", "go build ./...", "build"))
    commands.append(_command(root, "Run tests", "go test ./...", "test"))

    return _project(root, "go", framework, commands)


def _rust(folder: Path, root: str) -> dict | None:
    if not (folder / "Cargo.toml").is_file():
        return None

    text = _read(folder / "Cargo.toml")
    framework = next((name for key, name in RUST_FRAMEWORKS if key in text), "Rust")
    commands = [
        _command(root, "Fetch crates", "cargo fetch", "install"),
        _command(root, "cargo run", "cargo run", "dev" if framework != "Rust" else "run"),
        _command(root, "Build", "cargo build", "build"),
        _command(root, "Run tests", "cargo test", "test"),
    ]

    return _project(root, "rust", framework, commands)


def _ruby(folder: Path, root: str) -> dict | None:
    gemfile = folder / "Gemfile"

    if not gemfile.is_file() and not (folder / "main.rb").is_file():
        return None

    text = _read(gemfile)
    framework = "Ruby"
    commands = [_command(root, "Install gems", "bundle install", "install")] if gemfile.is_file() else []

    if (folder / "config" / "application.rb").is_file() and "rails" in text:
        framework = "Rails"
        commands.append(_command(root, "Run Rails server", "bundle exec rails server -b 0.0.0.0 -p 3000", "dev", 3000))
        commands.append(_command(root, "Prepare database", "bundle exec rails db:prepare", "script"))
        commands.append(_command(root, "Run Rails tests", "bundle exec rails test", "test"))
    elif "sinatra" in text and (folder / "app.rb").is_file():
        framework = "Sinatra"
        commands.append(_command(root, "Run Sinatra app", "bundle exec ruby app.rb -o 0.0.0.0 -p 3000", "dev", 3000))
    elif (folder / "main.rb").is_file():
        commands.append(_command(root, "ruby main.rb", "ruby main.rb", "run"))

    if "rspec" in text:
        commands.append(_command(root, "Run RSpec", "bundle exec rspec", "test"))

    return _project(root, "ruby", framework, commands)


def _php(folder: Path, root: str) -> dict | None:
    composer = folder / "composer.json"

    if not composer.is_file() and not (folder / "index.php").is_file():
        return None

    text = _read(composer)
    framework = "PHP"
    commands = [_command(root, "Install packages", "composer install", "install")] if composer.is_file() else []

    if (folder / "artisan").is_file():
        framework = "Laravel"
        commands.append(_command(root, "Run Laravel server", "php artisan serve --host 0.0.0.0 --port 8000", "dev", 8000))
        commands.append(_command(root, "Run migrations", "php artisan migrate", "script"))
        commands.append(_command(root, "Run tests", "php artisan test", "test"))
    else:
        docroot = "public" if (folder / "public" / "index.php").is_file() else "."
        commands.append(_command(root, "Run PHP server", f"php -S 0.0.0.0:8000 -t {docroot}", "dev", 8000))

        if "phpunit" in text:
            commands.append(_command(root, "Run PHPUnit", "vendor/bin/phpunit", "test"))

    return _project(root, "php", framework, commands)


def _native(folder: Path, root: str) -> dict | None:
    makefile = next((folder / name for name in ("Makefile", "makefile", "GNUmakefile") if (folder / name).is_file()), None)
    sources = [name for name in ("main.c", "main.cpp", "main.cc") if (folder / name).is_file()]

    if not makefile and not sources:
        return None

    commands = []

    if makefile:
        targets = set(re.findall(r"^([A-Za-z0-9_.-]+)\s*:", _read(makefile), re.M))
        commands.append(_command(root, "make", "make", "build"))

        if "run" in targets:
            commands.append(_command(root, "make run", "make run", "run"))

        if "test" in targets:
            commands.append(_command(root, "make test", "make test", "test"))
    else:
        source = sources[0]
        compiler = "gcc" if source.endswith(".c") else "g++"
        commands.append(_command(root, f"Compile and run {source}", f"{compiler} -O2 -o main {source} && ./main", "run"))

    language = "C" if sources and sources[0].endswith(".c") else "C/C++"

    return _project(root, "native", language, commands)


DETECTORS = [_node, _python, _maven, _gradle, _java_file, _go, _rust, _ruby, _php, _native]


def _folders(workspace: Path):
    queue = [(workspace, 0)]

    while queue:
        folder, depth = queue.pop(0)

        yield folder

        if depth >= MAX_DEPTH:
            continue

        try:
            children = sorted(child for child in folder.iterdir() if child.is_dir() and not child.name.startswith(".") and child.name not in SKIP_DIRS)
        except OSError:
            continue

        queue.extend((child, depth + 1) for child in children)


def _inside(path: str, parent: str) -> bool:
    return parent == "." or path == parent or path.startswith(parent + "/")


def detect_run_configs(workspace_path: str) -> dict:
    workspace = Path(workspace_path).resolve()
    projects = []

    for index, folder in enumerate(_folders(workspace)):
        if index >= MAX_FOLDERS:
            break

        relative = folder.relative_to(workspace).as_posix()
        root = "" if relative == "." else relative

        for detector in DETECTORS:
            try:
                project = detector(folder, root)
            except Exception:
                project = None

            if not project:
                continue

            if any(item["type"] == project["type"] and _inside(project["root"], item["root"]) for item in projects):
                continue

            projects.append(project)

    commands = [command for project in projects for command in project["commands"]]

    return {"projects": projects, "commands": commands}