package com.vcm.backend.dto.response;

import com.vcm.backend.entity.Usuario;
import com.vcm.backend.enums.Rol;

public record UsuarioResponse(Long id, String username, String nombreCompleto, Rol rol, boolean activo) {

    public static UsuarioResponse de(Usuario u) {
        return new UsuarioResponse(u.getId(), u.getUsername(), u.getNombreCompleto(), u.getRol(), u.isActivo());
    }
}
