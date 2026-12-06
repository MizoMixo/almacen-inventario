package com.vcm.backend.service.impl;

import com.vcm.backend.dto.request.CambiarClaveRequest;
import com.vcm.backend.dto.request.LoginRequest;
import com.vcm.backend.dto.response.LoginResponse;
import com.vcm.backend.dto.response.UsuarioResponse;
import com.vcm.backend.entity.Usuario;
import com.vcm.backend.exception.CredencialesInvalidasException;
import com.vcm.backend.exception.ReglaNegocioException;
import com.vcm.backend.repository.UsuarioRepository;
import com.vcm.backend.security.JwtService;
import com.vcm.backend.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Override
    public LoginResponse login(LoginRequest request) {
        // Mismo error si el usuario no existe, está inactivo o la clave es incorrecta
        Usuario usuario = usuarioRepository.findByUsername(request.username().trim())
                .filter(Usuario::isActivo)
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(CredencialesInvalidasException::new);
        return new LoginResponse(jwtService.generar(usuario), UsuarioResponse.de(usuario));
    }

    @Override
    public UsuarioResponse perfil(String username) {
        Usuario usuario = usuarioRepository.findByUsername(username)
                .filter(Usuario::isActivo)
                .orElseThrow(CredencialesInvalidasException::new);
        return UsuarioResponse.de(usuario);
    }

    @Override
    @Transactional
    public void cambiarClave(String username, CambiarClaveRequest request) {
        Usuario usuario = usuarioRepository.findByUsername(username)
                .filter(Usuario::isActivo)
                .orElseThrow(CredencialesInvalidasException::new);
        // Se responde 409 (no 401) para que Angular no cierre la sesión por un error de tipeo
        if (!passwordEncoder.matches(request.claveActual(), usuario.getPasswordHash())) {
            throw new ReglaNegocioException("La contraseña actual no es correcta");
        }
        if (request.claveActual().equals(request.claveNueva())) {
            throw new ReglaNegocioException("La nueva contraseña debe ser distinta de la actual");
        }
        usuario.setPasswordHash(passwordEncoder.encode(request.claveNueva()));
    }
}
