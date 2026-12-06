package com.vcm.backend.service.impl;

import com.vcm.backend.dto.request.MaterialRequest;
import com.vcm.backend.dto.request.MinimosRequest;
import com.vcm.backend.dto.response.MaterialResponse;
import com.vcm.backend.dto.response.MinimosResponse;
import com.vcm.backend.entity.Almacen;
import com.vcm.backend.entity.Material;
import com.vcm.backend.entity.StockMinimoAlmacen;
import com.vcm.backend.exception.ReglaNegocioException;
import com.vcm.backend.exception.RecursoNoEncontradoException;
import com.vcm.backend.repository.AlmacenRepository;
import com.vcm.backend.repository.MaterialRepository;
import com.vcm.backend.repository.StockMinimoAlmacenRepository;
import com.vcm.backend.service.MaterialService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class MaterialServiceImpl implements MaterialService {

    private final MaterialRepository repo;
    private final AlmacenRepository almacenRepo;
    private final StockMinimoAlmacenRepository minimoRepo;

    @Override
    @Transactional(readOnly = true)
    public List<MaterialResponse> listar(String q) {
        String texto = q == null ? "" : q.trim();
        return repo.buscarActivos(texto).stream().map(MaterialResponse::de).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<MaterialResponse> listarGestion(String q) {
        String texto = q == null ? "" : q.trim();
        return repo.buscarTodos(texto).stream().map(MaterialResponse::de).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MaterialResponse obtener(Long id) {
        return MaterialResponse.de(buscar(id));
    }

    @Override
    @Transactional
    public MaterialResponse crear(MaterialRequest r) {
        String codigo = r.codigo().trim().toUpperCase();
        if (repo.existsByCodigo(codigo)) {
            throw new ReglaNegocioException("Ya existe un material con el código " + codigo);
        }
        boolean decimales = Boolean.TRUE.equals(r.permiteDecimales());
        validarMinimo(r.stockMinimo(), decimales, codigo, "El mínimo consolidado");

        Material m = new Material();
        aplicar(m, r, codigo);
        return MaterialResponse.de(repo.save(m));
    }

    @Override
    @Transactional
    public MaterialResponse actualizar(Long id, MaterialRequest r) {
        Material m = buscar(id);
        String codigo = r.codigo().trim().toUpperCase();
        if (repo.existsByCodigoAndIdNot(codigo, id)) {
            throw new ReglaNegocioException("Ya existe otro material con el código " + codigo);
        }

        // Valor final de "permite decimales" (si no viene en la petición, se conserva el actual)
        boolean decimales = r.permiteDecimales() != null ? r.permiteDecimales() : m.isPermiteDecimales();
        validarMinimo(r.stockMinimo(), decimales, codigo, "El mínimo consolidado");

        Map<Long, BigDecimal> minimos = minimosActuales(id);

        // Pasar de "admite decimales" a "solo enteros" no puede dejar datos con decimales
        if (m.isPermiteDecimales() && !decimales) {
            if (repo.tieneMovimientosConDecimales(id)) {
                throw new ReglaNegocioException("El material " + m.getCodigo()
                        + " ya tiene movimientos con decimales; no se puede cambiar a solo enteros");
            }
            for (BigDecimal v : minimos.values()) {
                if (tieneDecimales(v)) {
                    throw new ReglaNegocioException("El material " + m.getCodigo()
                            + " tiene mínimos por almacén con decimales; corrígelos antes de cambiar a solo enteros");
                }
            }
        }

        // El mínimo consolidado debe cubrir la suma de los mínimos de sus almacenes
        BigDecimal suma = suma(minimos);
        if (r.stockMinimo().compareTo(suma) < 0) {
            throw new ReglaNegocioException("El mínimo consolidado (" + texto(r.stockMinimo())
                    + ") no puede ser menor que la suma de los mínimos por almacén (" + texto(suma)
                    + "). Ajusta primero los mínimos por almacén");
        }

        aplicar(m, r, codigo);
        return MaterialResponse.de(m);
    }

    // No se borra: el material puede tener movimientos. Se desactiva.
    @Override
    @Transactional
    public void desactivar(Long id) {
        Material m = buscar(id);
        if (!m.isActivo()) {
            return;
        }
        // REGLA NUEVA: las vistas de stock ocultan los materiales desactivados, así que no puede quedar stock
        if (repo.tieneExistencias(id)) {
            throw new ReglaNegocioException("El material " + m.getCodigo()
                    + " todavía tiene existencias en los almacenes. Déjalo en 0 (con una salida o un ajuste)"
                    + " antes de desactivarlo");
        }
        m.setActivo(false);
    }

    @Override
    @Transactional
    public MaterialResponse activar(Long id) {
        Material m = buscar(id);
        m.setActivo(true);
        return MaterialResponse.de(m);
    }

    @Override
    @Transactional(readOnly = true)
    public MinimosResponse minimos(Long id) {
        Material m = buscar(id);
        return armarMinimos(m, minimosActuales(id));
    }

    // Reemplaza el mínimo consolidado y los mínimos por almacén. Un almacén con 0 (o ausente) queda sin mínimo
    @Override
    @Transactional
    public MinimosResponse actualizarMinimos(Long id, MinimosRequest r) {
        Material m = buscar(id);
        if (!m.isActivo()) {
            throw new ReglaNegocioException("El material " + m.getCodigo() + " está desactivado");
        }

        validarCantidad(m, r.stockMinimo(), "El mínimo consolidado");

        Map<Long, BigDecimal> deseados = new LinkedHashMap<>();
        Set<Long> vistos = new HashSet<>();
        for (MinimosRequest.MinimoAlmacenRequest a : r.almacenes()) {
            if (!vistos.add(a.almacenId())) {
                throw new ReglaNegocioException("El almacén con id " + a.almacenId() + " está repetido");
            }
            Almacen almacen = almacenRepo.findById(a.almacenId()).orElseThrow(() ->
                    new RecursoNoEncontradoException("Almacén no encontrado: " + a.almacenId()));
            if (!almacen.isActivo()) {
                throw new ReglaNegocioException("El almacén " + almacen.getNombre() + " está desactivado");
            }
            validarCantidad(m, a.stockMinimo(), "El mínimo de " + almacen.getNombre());
            if (a.stockMinimo().signum() > 0) {
                deseados.put(almacen.getId(), a.stockMinimo());
            }
        }

        BigDecimal suma = suma(deseados);
        if (suma.compareTo(r.stockMinimo()) > 0) {
            throw new ReglaNegocioException("La suma de los mínimos por almacén (" + texto(suma)
                    + ") supera el mínimo consolidado (" + texto(r.stockMinimo()) + ")");
        }

        m.setStockMinimo(r.stockMinimo());

        // Se actualizan las filas existentes en vez de borrar y volver a crear (Hibernate hace los inserts antes que los deletes)
        Map<Long, StockMinimoAlmacen> actuales = new HashMap<>();
        for (StockMinimoAlmacen fila : minimoRepo.findByIdMaterialId(id)) {
            actuales.put(fila.getId().getAlmacenId(), fila);
        }
        actuales.forEach((almacenId, fila) -> {
            if (!deseados.containsKey(almacenId)) {
                minimoRepo.delete(fila);
            }
        });
        deseados.forEach((almacenId, valor) -> {
            StockMinimoAlmacen fila = actuales.get(almacenId);
            if (fila != null) {
                fila.setStockMinimo(valor);
            } else {
                minimoRepo.save(new StockMinimoAlmacen(id, almacenId, valor));
            }
        });

        return armarMinimos(m, deseados);
    }

    private Material buscar(Long id) {
        return repo.findById(id).orElseThrow(() ->
                new RecursoNoEncontradoException("Material no encontrado"));
    }

    private void aplicar(Material m, MaterialRequest r, String codigo) {
        m.setCodigo(codigo);
        m.setNombre(r.nombre().trim());
        m.setUnidadMedida(r.unidad().trim());
        m.setStockMinimo(r.stockMinimo());
        if (r.permiteDecimales() != null) {
            m.setPermiteDecimales(r.permiteDecimales());
        }
    }

    // Mínimos por almacén del material: almacén -> mínimo
    private Map<Long, BigDecimal> minimosActuales(Long materialId) {
        Map<Long, BigDecimal> mapa = new HashMap<>();
        for (StockMinimoAlmacen fila : minimoRepo.findByIdMaterialId(materialId)) {
            mapa.put(fila.getId().getAlmacenId(), fila.getStockMinimo());
        }
        return mapa;
    }

    private BigDecimal suma(Map<Long, BigDecimal> minimos) {
        return minimos.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private boolean tieneDecimales(BigDecimal valor) {
        return valor.stripTrailingZeros().scale() > 0;
    }

    // Igual que las cantidades de las operaciones: enteras si el material no admite decimales y máximo 2 decimales
    private void validarCantidad(Material m, BigDecimal valor, String campo) {
        validarMinimo(valor, m.isPermiteDecimales(), m.getCodigo(), campo);
    }

    private void validarMinimo(BigDecimal valor, boolean decimales, String codigo, String campo) {
        int cantidadDecimales = Math.max(valor.stripTrailingZeros().scale(), 0);
        if (cantidadDecimales > 0 && !decimales) {
            throw new ReglaNegocioException(campo + " de " + codigo
                    + " debe ser un número entero (el material no admite decimales)");
        }
        if (cantidadDecimales > 2) {
            throw new ReglaNegocioException(campo + " de " + codigo + " admite como máximo 2 decimales");
        }
    }

    private MinimosResponse armarMinimos(Material m, Map<Long, BigDecimal> minimos) {
        List<MinimosResponse.MinimoAlmacenResponse> almacenes = almacenRepo.findByActivoTrueOrderByNombre().stream()
                .map(a -> new MinimosResponse.MinimoAlmacenResponse(
                        a.getId(), a.getNombre(), minimos.getOrDefault(a.getId(), BigDecimal.ZERO)))
                .toList();
        BigDecimal suma = almacenes.stream()
                .map(MinimosResponse.MinimoAlmacenResponse::stockMinimo)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new MinimosResponse(m.getId(), m.getCodigo(), m.getNombre(), m.getUnidadMedida(),
                m.getStockMinimo(), suma, almacenes);
    }

    private String texto(BigDecimal valor) {
        return valor.stripTrailingZeros().toPlainString();
    }
}