package com.vcm.backend.enums;

public enum EstadoStock {
    AGOTADO, BAJO, NORMAL,
    SIN_MINIMO   // solo en la vista de un almacén: ese almacén no tiene mínimo configurado (no genera alertas)
}
