package com.vcm.backend.security;

import com.vcm.backend.entity.Usuario;
import com.vcm.backend.repository.UsuarioRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;


/**
 * Se ejecuta en CADA solicitud con token válido: comprueba en la BD que el usuario siga activo
 * y toma el rol de la BD (no del token). Así, desactivar un usuario o cambiarle el rol
 * surte efecto de inmediato, sin esperar a que venza el token.
 */
@Component
@RequiredArgsConstructor
public class ConvertidorJwtUsuario implements Converter<Jwt, AbstractAuthenticationToken> {

    private final UsuarioRepository usuarioRepository;

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Usuario usuario = usuarioRepository.findByUsername(jwt.getSubject())
                .filter(Usuario::isActivo)
                .orElseThrow(() -> new InvalidBearerTokenException("El usuario no existe o está desactivado"));
        List<GrantedAuthority> autoridades =
                List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getRol().name()));
        return new JwtAuthenticationToken(jwt, autoridades, usuario.getUsername());
    }
}
