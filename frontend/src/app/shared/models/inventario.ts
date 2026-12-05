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

// Motivo con sus reglas, tal como lo entrega GET /api/catalogos/motivos
export interface MotivoRegla {
  id: number;
  nombre: string;
  tipoOperacion: TipoOperacion;
  orden: number;
  requiereArea: boolean;
  requiereReceptor: boolean;
  requiereTercero: boolean;
  etiquetaTercero: string | null;
  requiereObservaciones: boolean;
  ayudaObservaciones: string | null;
  almacenOrigenFijoId: number | null;
  almacenDestinoFijoId: number | null;
  requiereCausa: boolean;
  soloAumentos: boolean;
  exigeTodosLosMateriales: boolean;
  documentosPermitidos: { id: number; nombre: string }[];
}

// Causa de una diferencia de inventario (ajustes)
export interface CausaDiferencia {
  id: number;
  nombre: string;
  aplicaA: 'FALTANTE' | 'SOBRANTE' | 'AMBOS';
}

// Efecto de una operación sobre un material en un almacén
export interface Movimiento {
  codigo: string;
  material: string;
  unidad: string;
  almacen: string;
  tipo: TipoMovimiento;
  cantidad: number;
  nota?: string;
  causa?: string; // causa de la diferencia (solo en ajustes)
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
  tercero?: string; // proveedor, donante o entidad, según el motivo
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
  tercero?: string | null;
  observaciones: string | null;
  items: {
    materialId: number;
    almacenId?: number | null;
    cantidad: number;
    nota?: string | null;
    causaId?: number | null;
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

// Estado de stock. SIN_MINIMO solo existe a nivel de almacén (ese almacén no tiene mínimo configurado)
export type EstadoStock = 'AGOTADO' | 'BAJO' | 'NORMAL' | 'SIN_MINIMO';

// Un material en un almacén, tal como lo entrega GET /api/stock
export interface StockAlmacen {
  almacenId: number;
  almacen: string;
  stock: number;
  minimo: number; // mínimo de ese almacén (0 = sin mínimo)
  estado: EstadoStock;
}

// Un material con su stock total, su mínimo consolidado y su desglose por almacén
export interface FilaStock {
  materialId: number;
  codigo: string;
  nombre: string;
  unidad: string;
  permiteDecimales: boolean;
  minimo: number; // mínimo consolidado
  total: number;
  estado: 'AGOTADO' | 'BAJO' | 'NORMAL'; // estado global (stock total frente al consolidado)
  almacenes: StockAlmacen[];
}

// Lo que se envía a PUT /api/materiales/{id}/minimos
export interface PeticionMinimos {
  stockMinimo: number;
  almacenes: { almacenId: number; stockMinimo: number }[];
}
