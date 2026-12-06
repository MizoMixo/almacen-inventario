package com.vcm.backend.service;

import com.vcm.backend.dto.request.MaterialRequest;
import com.vcm.backend.dto.request.MinimosRequest;
import com.vcm.backend.dto.response.MaterialResponse;
import com.vcm.backend.dto.response.MinimosResponse;

import java.util.List;

public interface MaterialService {

    List<MaterialResponse> listar(String q);

    // Incluye los desactivados (pantalla de administración)
    List<MaterialResponse> listarGestion(String q);

    MaterialResponse obtener(Long id);

    MaterialResponse crear(MaterialRequest request);

    MaterialResponse actualizar(Long id, MaterialRequest request);

    void desactivar(Long id);

    MaterialResponse activar(Long id);

    MinimosResponse minimos(Long id);

    MinimosResponse actualizarMinimos(Long id, MinimosRequest request);
}