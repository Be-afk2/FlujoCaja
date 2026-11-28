from typing import TYPE_CHECKING, List, Optional

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from bd.models.moneda import Moneda
    from bd.models.movimiento import Movimiento
    from bd.models.tipoCuenta import TipoCuenta
    from bd.models.user import User



class Cuenta(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    nombre: str
    saldo: float
    descripcion: Optional[str] = None

    tipo_id: int = Field(foreign_key="tipocuenta.id")
    tipo_cuenta: Optional["TipoCuenta"] = Relationship(back_populates="cuentas")

    moneda_id: int = Field(foreign_key="moneda.id")
    moneda: Optional["Moneda"] = Relationship(back_populates="cuentas")

    user_id: str = Field(foreign_key="user.id")
    user: Optional["User"] = Relationship(back_populates="cuentas")

    movimientos: List["Movimiento"] = Relationship(back_populates="cuenta")




## aqui se guardan las cuentas de casa usuario , un usuario puede tener varias cuentas
## estas pueden ser como "efectivo , ahorro , etc" ellos podran personalizar esto