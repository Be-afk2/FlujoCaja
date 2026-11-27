import os
import signal
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx


PROJECT_ROOT = Path(__file__).resolve().parents[1]


def _puerto_local_libre() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def test_modo_api_inicia_health_y_health_token():
    puerto = _puerto_local_libre()
    with tempfile.TemporaryDirectory(prefix="flujocaja_smoke_") as appdata:
        entorno = os.environ.copy()
        entorno["APPDATA"] = appdata
        entorno["DEBUG"] = "0"
        opciones_proceso = {}
        if os.name == "nt":
            opciones_proceso["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP

        proceso = subprocess.Popen(
            [sys.executable, str(PROJECT_ROOT / "main.py"), "--api", "--port", str(puerto)],
            cwd=PROJECT_ROOT,
            env=entorno,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            **opciones_proceso,
        )
        base_url = f"http://127.0.0.1:{puerto}"

        try:
            with httpx.Client(timeout=0.5) as client:
                limite = time.monotonic() + 20
                respuesta_health = None
                while time.monotonic() < limite:
                    if proceso.poll() is not None:
                        salida = proceso.communicate(timeout=1)[0]
                        raise AssertionError(
                            "main.py --api terminó antes de responder "
                            f"(código {proceso.returncode}):\n{salida}"
                        )
                    try:
                        respuesta_health = client.get(f"{base_url}/health")
                        if respuesta_health.status_code == 200:
                            break
                    except httpx.RequestError:
                        time.sleep(0.1)
                else:
                    raise AssertionError("La API no respondió a /health dentro de 20 segundos")

                assert respuesta_health is not None
                assert respuesta_health.json()["message"] == "alive"

                sin_token = client.get(f"{base_url}/health/token")
                assert sin_token.status_code == 401

                registro = client.post(
                    f"{base_url}/auth/register",
                    json={"name": "smoke", "apellido": "test", "passw": "clave-smoke-123"},
                )
                assert registro.status_code == 201, registro.text
                login = client.post(
                    f"{base_url}/auth/login",
                    json={"name": "smoke", "passw": "clave-smoke-123", "recordar": False},
                )
                assert login.status_code == 200, login.text
                token = login.json()["token"]
                con_token = client.get(
                    f"{base_url}/health/token",
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert con_token.status_code == 200
                assert con_token.json()["status"] == "true"
        finally:
            if proceso.poll() is None:
                try:
                    senal = signal.CTRL_C_EVENT if os.name == "nt" else signal.SIGINT
                    proceso.send_signal(senal)
                except OSError:
                    proceso.terminate()
            try:
                proceso.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                proceso.kill()
                proceso.communicate(timeout=5)
