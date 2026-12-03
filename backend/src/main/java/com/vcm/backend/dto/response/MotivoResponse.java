package com.vcm.backend.dto.response;

import com.vcm.backend.entity.MotivoOperacion;
import com.vcm.backend.entity.TipoDocumento;
import com.vcm.backend.enums.TipoOperacion;

import java.util.List;

// Un motivo con todas sus reglas: el frontend las usa para mostrar u ocultar campos y filtrar documentos
public record MotivoResponse(
        Long id,
        String nombre,
        TipoOperacion tipoOperacion,
        int orden,
        boolean requiereArea,
        boolean requiereReceptor,
        boolean requiereTercero,
        String etiquetaTercero,
        boolean requiereObservaciones,
        String ayudaObservaciones,
        Long almacenOrigenFijoId,
        Long almacenDestinoFijoId,
        boolean requiereCausa,
        boolean soloAumentos,
        boolean exigeTodosLosMateriales,
        List<ItemCatalogoResponse> documentosPermitidos
) {
    public static MotivoResponse de(MotivoOperacion m) {
        return new MotivoResponse(
                m.getId(),
                m.getNombre(),
                m.getTipoOperacion(),
                m.getOrden(),
                m.isRequiereArea(),
                m.isRequiereReceptor(),
                m.isRequiereTercero(),
                m.getEtiquetaTercero(),
                m.isRequiereObservaciones(),
                m.getAyudaObservaciones(),
                m.getAlmacenOrigenFijoId(),
                m.getAlmacenDestinoFijoId(),
                m.isRequiereCausa(),
                m.isSoloAumentos(),
                m.isExigeTodosLosMateriales(),
                m.getDocumentosPermitidos().stream()
                        .filter(TipoDocumento::isActivo)
                        .map(t -> new ItemCatalogoResponse(t.getId(), t.getNombre()))
                        .toList());
    }
}