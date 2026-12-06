package com.vcm.backend.controller;

import com.vcm.backend.dto.request.ClaveNuevaRequest;
import com.vcm.backend.dto.request.UsuarioActualizarRequest;
import com.vcm.backend.dto.request.UsuarioRequest;
import com.vcm.backend.dto.response.UsuarioResponse;
import com.vcm.backend.service.UsuarioService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Usuarios", description = "Gestión de usuarios (solo administrador)")
@RestController
@RequestMapping("/api/usuarios")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMINISTRADOR')")
public class UsuarioController {

    private final UsuarioService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioResponse crear(@Valid @RequestBody UsuarioRequest request) {
        return service.crear(request);
    }

    @GetMapping
    public List<UsuarioResponse> listar() {
        return service.listar();
    }

    // Cambia nombre y rol (el nombre de usuario no se edita)
    @PutMapping("/{id}")
    public UsuarioResponse actualizar(@PathVariable Long id, @Valid @RequestBody UsuarioActualizarRequest request) {
        return service.actualizar(id, request);
    }

    @PatchMapping("/{id}/activar")
    public UsuarioResponse activar(@PathVariable Long id, Authentication authentication) {
        return service.cambiarEstado(id, true, authentication.getName());
    }

    @PatchMapping("/{id}/desactivar")
    public UsuarioResponse desactivar(@PathVariable Long id, Authentication authentication) {
        return service.cambiarEstado(id, false, authentication.getName());
    }

    // El administrador define una contraseña nueva para otro usuario
    @PatchMapping("/{id}/clave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void restablecerClave(@PathVariable Long id, @Valid @RequestBody ClaveNuevaRequest request) {
        service.restablecerClave(id, request);
    }
}