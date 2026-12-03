export interface Material {
  id: number;
  codigo: string;
  nombre: string;
  unidad: string;
  permiteDecimales: boolean;
}

// Stock por almacén y por código de material
export type StockPorAlmacen = Record<string, Record<string, number>>;

export type TipoOperacion = 'INGRESO' | 'SALIDA' | 'TRANSFERENCIA' | 'AJUSTE';
export type TipoMovimiento = 'AUMENTO' | 'DISMINUCION';

// Efecto de una operación sobre un material en un almacén
export interface Movimiento {
  codigo: string;
  material: string;
  unidad: string;
  almacen: string;
  tipo: TipoMovimiento;
  cantidad: number;
}

// Una operación agrupa varios movimientos
export interface Operacion {
  id: number;
  numero: number; // numeración propia por tipo (Ingreso N.º 135, Salida N.º 231...)
  tipo: TipoOperacion;
  estado: 'ACTIVA' | 'ANULADA';
  fecha: string;
  documento: string;
  motivo: string;
  registradoPor: string;
  observaciones: string;
  area?: string;
  receptor?: string;
  movimientos: Movimiento[];
}

// Lo que se envía a POST /api/operaciones
export interface PeticionOperacion {
  tipo: TipoOperacion;
  fecha: string;
  motivoId: number | null;
  tipoDocumentoId: number | null;
  serie: string | null;
  numeroDocumento: string | null;
  almacenId?: number | null;
  almacenDestinoId?: number | null;
  areaId?: number | null;
  receptorId?: number | null;
  observaciones: string | null;
  items: {
    materialId: number;
    almacenId?: number | null;
    cantidad: number;
    nota?: string | null;
  }[];
}

// Material con stock bajo el mínimo o agotado (sección de Inicio)
export interface StockCritico {
  nombre: string;
  estado: 'AGOTADO' | 'BAJO';
  actual: number;
  minimo: number;
  unidad: string;
}
