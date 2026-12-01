# Contrato entre el Core API y el servicio de IA

Este documento define qué envía el backend (Node.js) al servicio de IA (Python + FastAPI) y qué espera recibir.
Lo implementa el área de **Base de datos y Machine Learning**. El backend ya está preparado para este contrato
(`src/services/aiClient.js`) y tiene pruebas con un servicio simulado (`tests/integracion/api.test.js`).

Reglas generales (TRD 2 y 4.4):

- Todas las rutas reciben y devuelven JSON.
- Si `AI_SERVICE_TOKEN` está definido, el backend envía `Authorization: Bearer <token>`. El servicio debe rechazar peticiones sin ese token.
- El servicio **no** tiene acceso a MongoDB ni a Cloudinary, y **nunca** recibe nombres ni teléfonos de clientes.
- Tiempo máximo de espera del backend: `AI_TIMEOUT_MS` (8 s) para el asistente; 60 s para `/forecast` y 30 s para `/recommendations`.
- Cualquier respuesta distinta de 2xx se trata como "servicio no disponible".

---

## GET /health

Respuesta 200: `{ "estado": "ok", "proveedores": { "gemini": true, "groq": true } }` (el backend solo revisa el código 200).

---

## POST /forecast — Predicción de demanda (RF-19)

### Petición

```json
{
  "min_semanas": 8,
  "horizonte_dias": 7,
  "franjas": [
    { "clave": "manana", "nombre": "Mañana", "desde": "08:00", "hasta": "11:00" },
    { "clave": "mediodia", "nombre": "Mediodía", "desde": "11:00", "hasta": "15:00" },
    { "clave": "tarde", "nombre": "Tarde", "desde": "15:00", "hasta": "20:00" }
  ],
  "historial": [
    {
      "tipo": "producto",              // "producto" (20 más vendidos) o "categoria" (el resto agrupado)
      "clave": "6b0615ac14224d6ba52a9f7c",
      "fecha": "2026-11-30",
      "dia_semana": 1,                 // 0 = domingo ... 6 = sábado
      "franja": "manana",
      "unidades": 12,                  // variable a predecir
      "precio": 18.0,
      "promocion_activa": false,
      "horas_agotado": 0.5,            // horas agotado dentro de esa franja
      "feriado": false
    }
  ],
  "futuras": [
    { "tipo": "producto", "clave": "6b06...", "fecha": "2026-12-01", "dia_semana": 2, "franja": "manana",
      "precio": 18.0, "promocion_activa": true, "feriado": false }
  ]
}
```

- `historial` incluye solo los días en que el local vendió algo; dentro de esos días, una fila por clave y franja (con 0 si no hubo ventas).
- Las variables de rezago (misma franja 7 y 14 días antes, promedio de 4 semanas) las calcula el servicio a partir de `historial`.

### Respuesta

```json
{
  "origen": "modelo",                 // "modelo" o "referencia"
  "semanas_usadas": 14,
  "mae_modelo": 1.8,
  "mae_referencia": 2.6,
  "predicciones": [
    { "tipo": "producto", "clave": "6b06...", "fecha": "2026-12-01", "franja": "manana",
      "esperado": 11.4, "minimo": 8, "maximo": 15 }
  ]
}
```

Regla del PRD: devolver `"origen": "modelo"` solo si hay al menos `min_semanas` semanas y el MAE del modelo es menor que el de la referencia
(promedio de la misma franja y día de la semana de las últimas 4 semanas). En otro caso, devolver la referencia con `"origen": "referencia"`.
Modelo sugerido por el TRD: `HistGradientBoostingRegressor(loss="poisson")`, rango con regresión por cuantiles (0,1 y 0,9), validación con `TimeSeriesSplit`.

Si el servicio no responde durante el entrenamiento semanal, el backend guarda su propia referencia (`PrediccionService.referenciaLocal`).

---

## POST /recommendations — Sugerencias "Va bien con" (RF-05)

### Petición

```json
{
  "pedidos": [ { "items": ["idCappuccino", "idBrownie"] }, { "items": ["idLatte"] } ],
  "soporte_minimo": 5,
  "max_sugeridos": 3
}
```

### Respuesta

```json
{
  "recomendaciones": [
    { "producto_id": "idCappuccino", "sugeridos": [ { "producto_id": "idBrownie", "lift": 2.1, "soporte": 6 } ] }
  ]
}
```

`soporte` = pedidos en que aparecen juntos. `lift` = P(A y B) / (P(A) · P(B)). Ordenar por lift y luego por soporte.
El backend tiene el mismo cálculo como respaldo (`RecomendacionService.calcularPares`).

---

## POST /assistant/plan — Elegir la consulta (RF-20)

### Petición

```json
{
  "mensaje": "¿Cuánto vendimos esta semana?",
  "catalogo": [
    { "nombre": "ventas_periodo", "descripcion": "Monto y unidades vendidas...", "parametros": { "type": "object", "properties": { } } }
  ],
  "contexto": { "hoy": "2026-12-01", "inicio_semana": "2026-11-30", "ayer": "2026-11-30", "moneda": "Bs", "franjas": ["manana", "mediodia", "tarde"] },
  "error_previo": "solo en el segundo intento: por qué el primer plan no fue válido"
}
```

`catalogo` trae las 10 consultas con sus parámetros en JSON Schema. Usar salida estructurada (Gemini) o modo JSON (Groq).

### Respuesta

```json
{ "consulta": "ventas_periodo", "parametros": { "desde": "2026-11-30", "hasta": "2026-12-01", "agrupar": "dia" } }
```

Si la pregunta no corresponde a ninguna consulta (por ejemplo, datos de un cliente o temas ajenos al negocio):
`{ "consulta": null, "parametros": {} }`.

El backend valida el plan con Zod. Si no es válido, pide un segundo plan con `error_previo`; si vuelve a fallar, responde explicando la limitación.

---

## POST /assistant/answer — Redactar la respuesta

### Petición

```json
{
  "mensaje": "¿Cuánto vendimos esta semana?",
  "consulta": "ventas_periodo",
  "parametros": { "desde": "2026-11-30", "hasta": "2026-12-01" },
  "resultado": { "totales": { "total": { "monto": 1250.5, "unidades": 80 } } },
  "contexto": { "hoy": "2026-12-01" }
}
```

### Respuesta

```json
{ "texto": "Del lunes 30 de noviembre a hoy se vendieron Bs 1.250,50 (80 unidades)." }
```

El texto debe usar **solo** las cifras de `resultado`; nunca calcular ni inventar números.
