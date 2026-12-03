package com.vcm.backend.dto.response;

import com.vcm.backend.entity.CausaDiferencia;
import com.vcm.backend.enums.AplicaDiferencia;

public record CausaDiferenciaResponse(Long id, String nombre, AplicaDiferencia aplicaA) {

    public static CausaDiferenciaResponse de(CausaDiferencia c) {
        return new CausaDiferenciaResponse(c.getId(), c.getNombre(), c.getAplicaA());
    }
}
