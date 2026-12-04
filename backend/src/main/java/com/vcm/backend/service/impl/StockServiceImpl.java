package com.vcm.backend.service.impl;

import com.vcm.backend.dto.response.StockAlmacenResponse;
import com.vcm.backend.dto.response.StockMaterialResponse;
import com.vcm.backend.dto.response.StockResumenResponse;
import com.vcm.backend.entity.StockMinimoAlmacen;
import com.vcm.backend.enums.EstadoStock;
import com.vcm.backend.repository.StockFila;
import com.vcm.backend.repository.StockMinimoAlmacenRepository;
import com.vcm.backend.repository.StockRepository;
import com.vcm.backend.service.StockService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StockServiceImpl implements StockService {

    private final StockRepository repo;
    private final StockMinimoAlmacenRepository minimoRepo;

    @Override
    public List<StockMaterialResponse> consultar(Long almacenId, String q, EstadoStock estado) {
        String texto = q == null ? "" : q.trim().toLowerCase();
        return armar(almacenId).stream()
                .filter(s -> estado == null || s.estado() == estado)
                .filter(s -> texto.isEmpty()
                        || s.codigo().toLowerCase().contains(texto)
                        || s.material().toLowerCase().contains(texto))
                .toList();
    }

    @Override
    public List<StockMaterialResponse> critico(Long almacenId) {
        // Solo AGOTADO o BAJO: "sin mínimo" no es una alerta
        return armar(almacenId).stream()
                .filter(s -> s.estado() == EstadoStock.AGOTADO || s.estado() == EstadoStock.BAJO)
                .toList();
    }

    @Override
    public StockResumenResponse resumen(Long almacenId) {
        List<StockMaterialResponse> todos = armar(almacenId);
        return new StockResumenResponse(
                todos.size(),
                contar(todos, EstadoStock.NORMAL),
                contar(todos, EstadoStock.BAJO),
                contar(todos, EstadoStock.AGOTADO),
                contar(todos, EstadoStock.SIN_MINIMO));
    }

    private long contar(List<StockMaterialResponse> lista, EstadoStock estado) {
        return lista.stream().filter(s -> s.estado() == estado).count();
    }

    // Agrupa las filas (material x almacén) en un resultado por material con su desglose.
    //  - Sin almacenId: vista consolidada. stockTotal y estado son globales (frente al mínimo consolidado)
    //  - Con almacenId: vista de ese almacén. stockTotal, stockMinimo y estado son los de ese almacén
    private List<StockMaterialResponse> armar(Long almacenId) {
        Map<Long, Map<Long, BigDecimal>> minimos = minimosPorMaterial();

        Map<Long, List<StockFila>> porMaterial = new LinkedHashMap<>();
        for (StockFila fila : repo.listarDetallado()) {
            if (almacenId != null && !almacenId.equals(fila.getAlmacenId())) {
                continue;
            }
            porMaterial.computeIfAbsent(fila.getMaterialId(), k -> new ArrayList<>()).add(fila);
        }

        List<StockMaterialResponse> resultado = new ArrayList<>();
        for (List<StockFila> filas : porMaterial.values()) {
            StockFila primera = filas.get(0);
            Map<Long, BigDecimal> delMaterial = minimos.getOrDefault(primera.getMaterialId(), Map.of());

            List<StockAlmacenResponse> almacenes = filas.stream().map(f -> {
                BigDecimal minimo = delMaterial.getOrDefault(f.getAlmacenId(), BigDecimal.ZERO);
                return new StockAlmacenResponse(f.getAlmacenId(), f.getAlmacen(), f.getStock(),
                        minimo, estadoAlmacen(f.getStock(), minimo));
            }).toList();

            if (almacenId != null) {
                StockAlmacenResponse a = almacenes.get(0);
                resultado.add(new StockMaterialResponse(
                        primera.getMaterialId(), primera.getCodigo(), primera.getMaterial(),
                        primera.getUnidadMedida(), a.stockMinimo(), a.stock(), a.estado(), almacenes));
            } else {
                BigDecimal total = filas.stream().map(StockFila::getStock)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                resultado.add(new StockMaterialResponse(
                        primera.getMaterialId(), primera.getCodigo(), primera.getMaterial(),
                        primera.getUnidadMedida(), primera.getStockMinimo(),
                        total, estadoGlobal(total, primera.getStockMinimo()), almacenes));
            }
        }
        return resultado;
    }

    // Mínimos por almacén: material -> (almacén -> mínimo)
    private Map<Long, Map<Long, BigDecimal>> minimosPorMaterial() {
        Map<Long, Map<Long, BigDecimal>> mapa = new HashMap<>();
        for (StockMinimoAlmacen s : minimoRepo.findAll()) {
            mapa.computeIfAbsent(s.getId().getMaterialId(), k -> new HashMap<>())
                    .put(s.getId().getAlmacenId(), s.getStockMinimo());
        }
        return mapa;
    }

    // Estado global: stock total frente al mínimo consolidado del material
    private EstadoStock estadoGlobal(BigDecimal total, BigDecimal minimo) {
        if (total.signum() <= 0) {
            return EstadoStock.AGOTADO;
        }
        return total.compareTo(minimo) <= 0 ? EstadoStock.BAJO : EstadoStock.NORMAL;
    }

    // Estado de un almacén: sin mínimo configurado no hay alerta (aunque el stock sea 0)
    private EstadoStock estadoAlmacen(BigDecimal stock, BigDecimal minimo) {
        if (minimo.signum() == 0) {
            return EstadoStock.SIN_MINIMO;
        }
        if (stock.signum() <= 0) {
            return EstadoStock.AGOTADO;
        }
        return stock.compareTo(minimo) <= 0 ? EstadoStock.BAJO : EstadoStock.NORMAL;
    }
}
