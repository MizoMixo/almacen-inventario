package com.vcm.backend.strategy;

import com.vcm.backend.dto.request.OperacionRequest;
import com.vcm.backend.entity.Movimiento;
import com.vcm.backend.entity.MotivoOperacion;
import com.vcm.backend.enums.TipoOperacion;

import java.util.List;


public interface OperacionStrategy {

    TipoOperacion tipo();

    // Reglas propias del tipo de operación. Las comunes (documento, tercero, área, receptor,
    // observaciones) las valida ValidadorMotivo según las reglas del motivo
    void validar(OperacionRequest request, MotivoOperacion motivo);

    // Convierte los ítems de la operación en movimientos de stock
    List<Movimiento> generarMovimientos(OperacionRequest request, ContextoOperacion contexto);
}