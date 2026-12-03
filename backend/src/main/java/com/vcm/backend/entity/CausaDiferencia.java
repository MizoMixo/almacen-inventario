package com.vcm.backend.entity;

import com.vcm.backend.enums.AplicaDiferencia;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "causas_diferencia")
@Getter
@Setter
@NoArgsConstructor
public class CausaDiferencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String nombre;

    @Enumerated(EnumType.STRING)
    @Column(name = "aplica_a", nullable = false, length = 10)
    private AplicaDiferencia aplicaA;

    @Column(nullable = false)
    private boolean activo = true;
}
