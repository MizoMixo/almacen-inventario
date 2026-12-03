package com.vcm.backend.dto.response;

import com.vcm.backend.enums.TipoOperacion;

public record SiguienteNumeroResponse(TipoOperacion tipo, int numero) {
}
