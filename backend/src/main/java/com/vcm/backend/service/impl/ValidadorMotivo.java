package com.vcm.backend.service.impl;

import com.vcm.backend.dto.request.OperacionRequest;
import com.vcm.backend.entity.MotivoOperacion;
import com.vcm.backend.entity.TipoDocumento;
import com.vcm.backend.enums.TipoOperacion;
import com.vcm.backend.exception.ReglaNegocioException;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

// Reglas que dependen del motivo y son iguales para los cuatro tipos de operación.
// Cada motivo trae en la BD qué documentos admite y qué campos exige.
@Component
public class ValidadorMotivo {

    public void validar(OperacionRequest r, MotivoOperacion motivo, TipoDocumento documento) {
        validarDocumento(r, motivo, documento);
        validarCampos(r, motivo);

        if (r.tipo() != TipoOperacion.AJUSTE && r.items().stream().anyMatch(i -> i.causaId() != null)) {
            throw new ReglaNegocioException("Solo los ajustes de inventario admiten causa de diferencia");
        }
    }

    private void validarDocumento(OperacionRequest r, MotivoOperacion motivo, TipoDocumento documento) {
        if (documento == null) {
            throw new ReglaNegocioException("El tipo de documento es obligatorio");
        }
        if (vacio(r.numeroDocumento())) {
            throw new ReglaNegocioException("El número de documento es obligatorio");
        }
        boolean permitido = motivo.getDocumentosPermitidos().stream()
                .anyMatch(d -> d.getId().equals(documento.getId()));
        if (!permitido) {
            String lista = motivo.getDocumentosPermitidos().stream()
                    .map(TipoDocumento::getNombre)
                    .collect(Collectors.joining(", "));
            throw new ReglaNegocioException("El documento '" + documento.getNombre()
                    + "' no es válido para el motivo '" + motivo.getNombre()
                    + "'. Documentos permitidos: " + lista);
        }
    }

    private void validarCampos(OperacionRequest r, MotivoOperacion m) {
        String n = m.getNombre();

        if (m.isRequiereArea() && r.areaId() == null) {
            throw new ReglaNegocioException("El área es obligatoria para el motivo '" + n + "'");
        }
        if (!m.isRequiereArea() && r.areaId() != null) {
            throw new ReglaNegocioException("El motivo '" + n + "' no admite área");
        }

        if (m.isRequiereReceptor() && r.receptorId() == null) {
            throw new ReglaNegocioException("El receptor es obligatorio para el motivo '" + n + "'");
        }
        if (!m.isRequiereReceptor() && r.receptorId() != null) {
            throw new ReglaNegocioException("El motivo '" + n + "' no admite receptor");
        }

        if (m.isRequiereTercero() && vacio(r.tercero())) {
            throw new ReglaNegocioException("El campo '" + m.getEtiquetaTercero()
                    + "' es obligatorio para el motivo '" + n + "'");
        }
        if (!m.isRequiereTercero() && !vacio(r.tercero())) {
            throw new ReglaNegocioException("El motivo '" + n + "' no admite proveedor, donante ni entidad");
        }

        if (m.isRequiereObservaciones() && vacio(r.observaciones())) {
            throw new ReglaNegocioException("Las observaciones son obligatorias para el motivo '" + n + "'");
        }
    }

    private boolean vacio(String texto) {
        return texto == null || texto.isBlank();
    }
}
