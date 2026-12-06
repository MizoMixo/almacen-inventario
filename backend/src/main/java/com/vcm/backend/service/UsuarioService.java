package com.vcm.backend.service;

import com.vcm.backend.dto.request.ClaveNuevaRequest;
import com.vcm.backend.dto.request.UsuarioActualizarRequest;
import com.vcm.backend.dto.request.UsuarioRequest;
import com.vcm.backend.dto.response.UsuarioResponse;

import java.util.List;

public interface UsuarioService {

    UsuarioResponse crear(UsuarioRequest request);

    List<UsuarioResponse> listar();

    UsuarioResponse actualizar(Long id, UsuarioActualizarRequest request);

    // usernameActual = quien hace la solicitud (no puede desactivarse a sí mismo)
    UsuarioResponse cambiarEstado(Long id, boolean activo, String usernameActual);

    void restablecerClave(Long id, ClaveNuevaRequest request);
}