from typing import Optional

from pydantic import BaseModel


class PaguinadorDto(BaseModel):
    cantidad: Optional[int] = None
    pagina: Optional[int] = None