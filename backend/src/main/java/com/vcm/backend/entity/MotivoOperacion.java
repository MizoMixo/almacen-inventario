package com.vcm.backend.entity;

import com.vcm.backend.enums.TipoOperacion;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "motivos_operacion")
@Getter
@Setter
@NoArgsConstructor
public class MotivoOperacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_operacion", nullable = false, length = 15)
    private TipoOperacion tipoOperacion;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false)
    private boolean activo = true;

    // SMALLINT en la BD: debe ser short para que Hibernate valide el esquema
    @Column(nullable = false)
    private short orden;

    // ---- Qué campos exige este motivo ----
    @Column(name = "requiere_area", nullable = false)
    private boolean requiereArea;

    @Column(name = "requiere_receptor", nullable = false)
    private boolean requiereReceptor;

    @Column(name = "requiere_tercero", nullable = false)
    private boolean requiereTercero;

    @Column(name = "etiqueta_tercero", length = 60)
    private String etiquetaTercero;

    @Column(name = "requiere_observaciones", nullable = false)
    private boolean requiereObservaciones;

    @Column(name = "ayuda_observaciones", length = 200)
    private String ayudaObservaciones;

    // ---- Transferencias: dirección permitida ----
    @Column(name = "almacen_origen_fijo_id")
    private Long almacenOrigenFijoId;

    @Column(name = "almacen_destino_fijo_id")
    private Long almacenDestinoFijoId;

    // ---- Ajustes ----
    @Column(name = "requiere_causa", nullable = false)
    private boolean requiereCausa;

    @Column(name = "solo_aumentos", nullable = false)
    private boolean soloAumentos;

    @Column(name = "exige_todos_los_materiales", nullable = false)
    private boolean exigeTodosLosMateriales;

    // Documentos que admite este motivo (tabla motivo_documento_permitido)
    @ManyToMany
    @JoinTable(name = "motivo_documento_permitido",
            joinColumns = @JoinColumn(name = "motivo_id"),
            inverseJoinColumns = @JoinColumn(name = "tipo_documento_id"))
    @OrderBy("nombre")
    private Set<TipoDocumento> documentosPermitidos = new LinkedHashSet<>();
}
