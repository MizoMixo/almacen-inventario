package com.vcm.backend.service.impl;

import com.vcm.backend.dto.request.ClaveNuevaRequest;
import com.vcm.backend.dto.request.UsuarioActualizarRequest;
import com.vcm.backend.dto.request.UsuarioRequest;
import com.vcm.backend.dto.response.UsuarioResponse;
import com.vcm.backend.entity.Usuario;
import com.vcm.backend.enums.Rol;
import com.vcm.backend.exception.RecursoNoEncontradoException;
import com.vcm.backend.exception.ReglaNegocioException;
import com.vcm.backend.repository.UsuarioRepository;
import com.vcm.backend.service.UsuarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsuarioServiceImpl implements UsuarioService {

    private final UsuarioRepository repo;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public UsuarioResponse crear(UsuarioRequest r) {
        String username = r.username().trim();
        if (repo.findByUsername(username).isPresent()) {
            throw new ReglaNegocioException("Ya existe un usuario con el nombre " + username);
        }
        Usuario usuario = new Usuario();
        usuario.setUsername(username);
        usuario.setPasswordHash(passwordEncoder.encode(r.password()));   // nunca se guarda en texto plano
        usuario.setNombreCompleto(r.nombreCompleto().trim());
        usuario.setRol(r.rol());
        return UsuarioResponse.de(repo.save(usuario));
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        return repo.findAll(Sort.by("id")).stream().map(UsuarioResponse::de).toList();
    }

    @Override
    @Transactional
    public UsuarioResponse actualizar(Long id, UsuarioActualizarRequest r) {
        Usuario usuario = buscar(id);
        // Quitarle el rol de administrador al único administrador activo dejaría el sistema sin gestión
        if (usuario.getRol() == Rol.ADMINISTRADOR && r.rol() != Rol.ADMINISTRADOR) {
            exigirOtroAdministradorActivo(usuario);
        }
        usuario.setNombreCompleto(r.nombreCompleto().trim());
        usuario.setRol(r.rol());
        return UsuarioResponse.de(usuario);   // se guarda solo al terminar la transacción
    }

    @Override
    @Transactional
    public UsuarioResponse cambiarEstado(Long id, boolean activo, String usernameActual) {
        Usuario usuario = buscar(id);
        if (!activo) {
            if (usuario.getUsername().equals(usernameActual)) {
                throw new ReglaNegocioException("No puedes desactivar tu propio usuario");
            }
            if (usuario.getRol() == Rol.ADMINISTRADOR) {
                exigirOtroAdministradorActivo(usuario);
            }
        }
        usuario.setActivo(activo);
        return UsuarioResponse.de(usuario);
    }

    @Override
    @Transactional
    public void restablecerClave(Long id, ClaveNuevaRequest r) {
        Usuario usuario = buscar(id);
        usuario.setPasswordHash(passwordEncoder.encode(r.nuevaPassword()));
    }

    private Usuario buscar(Long id) {
        return repo.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el usuario con id " + id));
    }

    // Si el usuario es un administrador activo, debe existir al menos otro administrador activo
    private void exigirOtroAdministradorActivo(Usuario usuario) {
        if (usuario.isActivo() && repo.countByRolAndActivoTrue(Rol.ADMINISTRADOR) <= 1) {
            throw new ReglaNegocioException("Debe quedar al menos un administrador activo");
        }
    }
}
