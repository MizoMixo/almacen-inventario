package com.vcm.backend.strategy;

import com.vcm.backend.dto.request.OperacionRequest;
import com.vcm.backend.entity.CausaDiferencia;
import com.vcm.backend.entity.Material;
import com.vcm.backend.entity.MotivoOperacion;
import com.vcm.backend.entity.Movimiento;
import com.vcm.backend.enums.AplicaDiferencia;
import com.vcm.backend.enums.TipoMovimiento;
import com.vcm.backend.enums.TipoOperacion;
import com.vcm.backend.exception.ReglaNegocioException;
import com.vcm.backend.repository.MovimientoRepository;
import com.vcm.backend.repository.StockFila;
import com.vcm.backend.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

// En un ajuste, "cantidad" es el stock FÍSICO contado; el sistema calcula la diferencia.
// Las reglas (solo aumentos, causa por línea, cobertura total) las define el motivo.
@Component
@RequiredArgsConstructor
public class AjusteStrategy implements OperacionStrategy {

    private final MovimientoRepository movimientoRepo;
    private final StockRepository stockRepo;

    @Override
    public TipoOperacion tipo() {
        return TipoOperacion.AJUSTE;
    }

    @Override
    public void validar(OperacionRequest request, MotivoOperacion motivo) {
        if (request.almacenId() == null) {
            throw new ReglaNegocioException("El almacén es obligatorio en un ajuste");
        }
    }

    @Override
    public List<Movimiento> generarMovimientos(OperacionRequest request, ContextoOperacion contexto) {
        MotivoOperacion motivo = contexto.motivo();

        if (motivo.isExigeTodosLosMateriales()) {
            validarCobertura(request, contexto, motivo);
        }

        List<Movimiento> movimientos = new ArrayList<>();

        for (OperacionRequest.ItemRequest item : request.items()) {
            Material material = contexto.materiales().get(item.materialId());
            BigDecimal enSistema = movimientoRepo.stockDisponible(material.getId(), contexto.almacen().getId());
            BigDecimal diferencia = item.cantidad().subtract(enSistema);

            // Solo las líneas con diferencia generan movimientos
            if (diferencia.signum() == 0) {
                continue;
            }

            if (diferencia.signum() < 0 && motivo.isSoloAumentos()) {
                throw new ReglaNegocioException("El motivo '" + motivo.getNombre() + "' solo admite aumentos: "
                        + material.getCodigo() + " tiene " + texto(enSistema) + " en el sistema y se contó "
                        + texto(item.cantidad()));
            }

            Movimiento m = new Movimiento();
            m.setMaterial(material);
            m.setAlmacen(contexto.almacen());
            m.setTipo(diferencia.signum() > 0 ? TipoMovimiento.AUMENTO : TipoMovimiento.DISMINUCION);
            m.setCantidad(diferencia.abs());
            m.setNota(item.nota());
            m.setCausa(causaDe(item, diferencia, material, motivo, contexto));
            movimientos.add(m);
        }

        if (movimientos.isEmpty()) {
            throw new ReglaNegocioException(
                    "El conteo coincide con el stock del sistema: no hay diferencias que registrar");
        }
        return movimientos;
    }

    // Inventario general: deben venir todos los materiales que tienen stock en el almacén
    private void validarCobertura(OperacionRequest request, ContextoOperacion contexto, MotivoOperacion motivo) {
        Set<Long> contados = request.items().stream()
                .map(OperacionRequest.ItemRequest::materialId)
                .collect(Collectors.toSet());

        List<String> faltantes = stockRepo.listarConStockPorAlmacen(contexto.almacen().getId()).stream()
                .filter(f -> !contados.contains(f.getMaterialId()))
                .map(StockFila::getCodigo)
                .toList();

        if (!faltantes.isEmpty()) {
            String lista = faltantes.stream().limit(5).collect(Collectors.joining(", "));
            if (faltantes.size() > 5) {
                lista += " y " + (faltantes.size() - 5) + " más";
            }
            throw new ReglaNegocioException("El motivo '" + motivo.getNombre()
                    + "' exige contar todos los materiales con stock en " + contexto.almacen().getNombre()
                    + ". Faltan " + faltantes.size() + ": " + lista);
        }
    }

    // Causa de la diferencia: obligatoria si el motivo la exige y debe corresponder a faltante o sobrante
    private CausaDiferencia causaDe(OperacionRequest.ItemRequest item, BigDecimal diferencia, Material material,
                                    MotivoOperacion motivo, ContextoOperacion contexto) {
        if (!motivo.isRequiereCausa()) {
            if (item.causaId() != null) {
                throw new ReglaNegocioException("El motivo '" + motivo.getNombre()
                        + "' no admite causa de diferencia");
            }
            return null;
        }

        boolean faltante = diferencia.signum() < 0;
        String descripcion = (faltante ? "faltante" : "sobrante") + " de " + texto(diferencia.abs());

        if (item.causaId() == null) {
            throw new ReglaNegocioException("Indica la causa de la diferencia de " + material.getCodigo()
                    + " (" + descripcion + ")");
        }

        CausaDiferencia causa = contexto.causas().get(item.causaId());
        boolean noCorresponde = (causa.getAplicaA() == AplicaDiferencia.FALTANTE && !faltante)
                || (causa.getAplicaA() == AplicaDiferencia.SOBRANTE && faltante);
        if (noCorresponde) {
            throw new ReglaNegocioException("La causa '" + causa.getNombre() + "' no corresponde a un "
                    + (faltante ? "faltante" : "sobrante") + " (" + material.getCodigo() + ")");
        }
        return causa;
    }

    private String texto(BigDecimal valor) {
        return valor.stripTrailingZeros().toPlainString();
    }
}