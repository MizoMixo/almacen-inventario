package com.vcm.backend.repository;

import com.vcm.backend.entity.CausaDiferencia;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CausaDiferenciaRepository extends JpaRepository<CausaDiferencia, Long> {

    List<CausaDiferencia> findByActivoTrueOrderById();
}
