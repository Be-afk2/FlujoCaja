from typing import TYPE_CHECKING, List, Optional

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from bd.models.cuentas import Cuenta


class Moneda(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    nombre: str
    simbolo: str

    cuentas: List["Cuenta"] = Relationship(back_populates="moneda")


##las cuentas pueden tener diferentes tipos de monedas ( lo mas probable es que solo se use una)