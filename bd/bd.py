import logging
import shutil

from bd.bootstrap import bootstrap_db
from bd.logging import get_console
from bd.migrations import existing_tables
from config import DATA_DIR, DATABASE_PATH, EXE_DIR

console = get_console()
logger = logging.getLogger(__name__)


def _migrar_db_legacy():
    """Copia database.db del directorio de la app (junto al exe en prod, raíz en dev)
    a DATA_DIR si existe allá pero no acá."""
    legacy = EXE_DIR / "database.db"
    if legacy.exists() and not DATABASE_PATH.exists():
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(legacy, DATABASE_PATH)
        logger.info("Base migrada de %s a %s", legacy, DATABASE_PATH)


def comprobar_y_crear_bd():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    _migrar_db_legacy()

    tablas = existing_tables()

    if not tablas:
        console.print("[yellow]Base de datos no encontrada. Creando desde cero...[/yellow]")
        bootstrap_db()
        console.print("[green]Base de datos creada exitosamente.[/green]")
    else:
        console.print("[cyan]Verificando y aplicando migraciones pendientes...[/cyan]")
        # Aunque estén todas las tablas, una instalación puede seguir en una
        # revisión anterior. En particular, 0006 normaliza User.id para que
        # coincida con los UUID guardados en sesion.idUser.
        bootstrap_db()
        console.print("[green]Base de datos lista y actualizada.[/green]")

