from typing import TYPE_CHECKING, Optional

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from bd.models.tipo import Tipo


class Subtipo(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    nombre: str

    tipo_id: int = Field(foreign_key="tipo.id")

    tipo: Optional["Tipo"] = Relationship(back_populates="subtipos")