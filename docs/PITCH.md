# Base del pitch

Borrador de trabajo para pulir en equipo. El nombre del producto está pendiente (V07); mientras tanto se dice "el producto". Cada cifra trae su fuente y su nivel: oficial, prensa que cita un dato oficial, estudio u opinión. Lo marcado como por verificar no se dice en el escenario hasta confirmarlo.

## 1. La tesis

Hay suelo fiscal. Lo que falta es saber cuál sirve, para cuántas familias alcanza y qué hay que tramitar para que se convierta en vivienda.

En Viña del Mar hay 8.070 hogares en 97 campamentos. En el suelo fiscal elegible cercano caben 573 viviendas. Faltan 7.497. Cálculo del sistema con datos públicos: catastro MINVU, Bienes Nacionales, SII, PRC, capas de riesgo y la densidad máxima de la ordenanza.

## 2. El dolor

El Plan de Emergencia Habitacional cumplió su meta general: 262.390 viviendas sobre 260.000. En campamentos se quedó corto: cerca de un cuarto de lo comprometido. La causa no es solo que falte suelo. El suelo que existe no llega a ser proyecto.

| Qué pasa                                                                                | Cifra       | Fuente                                  |
| --------------------------------------------------------------------------------------- | ----------- | --------------------------------------- |
| Terrenos comprados por el SERVIU de Valparaíso en 2022 y 2023 con obra iniciada en 2024 | 8 %         | DIPRES, indicadores 2026 (oficial)      |
| Superficie que Bienes Nacionales asigna al SERVIU sobre la que este pide                | 22 % a 48 % | DIPRES, 2022 a 2024 (oficial)           |
| Terrenos del PEH sin proyecto, en una muestra de 25                                     | 16 de 25    | Contraloría, Informe 421, vía prensa    |
| Hectáreas compradas donde el plan decía que no hacían falta                             | 252 ha      | Contraloría, Informe 421, vía prensa    |
| Cumplimiento de la meta del PEH para familias en campamentos                            | 24 % a 27 % | Déficit Cero; TECHO-Chile (estudio)     |
| Años promedio hasta la vivienda definitiva                                              | 12          | TECHO-Chile, citado por Pauta (opinión) |

A quién le duele:

- Al encargado de gestión de suelo del SERVIU o del municipio. Decide qué terreno usar para qué familias sin criterios explícitos (la Contraloría constató que no había requisitos mínimos de localización) y arma a mano un expediente que cruza catastro, SII, plan regulador, riesgos, Bienes Nacionales, dictámenes y leyes. Si se equivoca, compra suelo que no sirve. Si duda, el trámite se detiene.
- A las familias, que esperan años mientras el expediente no avanza. El producto no les promete nada: le da a quien decide la información para decidir bien y rápido.

Frase de apertura: "En la región de Valparaíso, de los terrenos que el SERVIU compró en 2022 y 2023, solo el 8 % tenía una obra iniciada en 2024. El problema no es solo encontrar suelo: es convertirlo en vivienda."

## 3. Qué, por qué y cómo

Qué. Una herramienta para el encargado de suelo. Para cada campamento responde tres preguntas: si puede quedarse donde está; si no, qué terreno fiscal cercano sirve y cuántas familias cubre; y para el terreno elegido, qué dice la ley, qué trámites siguen, cuáles están cumplidos o en riesgo, y qué documento hay que pedir a quién.

Por qué. El cuello de botella está en dos lugares: elegir sin criterios y tramitar sin saber qué falta. La Contraloría pide criterios explícitos y los datos de la DIPRES muestran que tener el terreno no basta. Hoy cada expediente se arma desde cero y nadie ve la brecha completa de una comuna.

Cómo. Código determinista cruza datos públicos (catastro MINVU 2022 y 2026, Bienes Nacionales, SII, plan regulador, riesgos de SENAPRED, SERVIU y Sernageomin). Un motor de reglas explícitas recomienda radicar o trasladar y calcula la cobertura. Un agente de expediente investiga la capa legal, revisa la ruta paso a paso, lee los documentos del caso, deja todo citado y prepara borradores.

Flujo en una línea: campamento, radicar o trasladar (zona, riesgo, propiedad), terrenos fiscales verificados, ranking con pesos visibles y cobertura, ficha con capa legal, ruta revisada, documentos faltantes y borrador, documentos que sube el encargado, y acta de la decisión con hash.

## 4. El rol del agente

La parte legal no es un cálculo. Hay que decidir qué buscar, leer lo que aparece, juzgar si aplica al terreno y seguir según lo encontrado. Eso no lo resuelve una regla fija, y un modelo suelto inventaría. Por eso la arquitectura separa las dos cosas.

| Lo hace el código                                                                 | Lo hace el agente                                                                              |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Distancias, superficies, cruces de polígonos, puntajes, cobertura y faltante      | Planifica qué investigar según el caso                                                         |
| Recomendación radicar o trasladar con reglas explícitas                           | Busca dictámenes de Contraloría, fallos y artículos de ley (vía Croma)                         |
| Estado "en riesgo" del paso de riesgo cuando el terreno tiene riesgo medio o alto | Lee la ordenanza del PRC, la LGUC, la OGUC, el DL 1.939 y los documentos que sube el encargado |
| Datos del caso en los borradores (rol, zona, hogares, cobertura)                  | Revisa cada paso contra la evidencia: cumplido, falta, en riesgo o sin información             |
| Valida cada cita: rechaza fuentes inexistentes o sin texto                        | Escribe la lista de documentos faltantes con emisor y paso, y los fundamentos del borrador     |
| Quita nombres y RUT antes de que el modelo vea un texto                           |                                                                                                |
| Topes por ejecución (8 llamadas, USD 1,5) y registro de auditoría de cada paso    |                                                                                                |

Lo que se ve en la ficha de Miraflores Granadillas 6 y 5:

- Resumen: el terreno rol 2223-21 cubre 68 de 88 hogares; 20 quedan sin solución. La cifra cita al motor (`rules_engine`), no al modelo.
- Densidad confirmada contra la ordenanza: Tabla 2 del artículo 6, entre 955 y 1.734 hab/ha según la superficie del predio.
- Dominio fiscal cumplido con Bienes Nacionales y SII.
- Paso de riesgo en riesgo por regla, con las fuentes de SERVIU (incendio) y Sernageomin (remoción).
- Borrador de solicitud de transferencia del terreno al SERVIU, con la Ley 21.450 art. 14 y art. cuarto como fundamento, y la línea "cubre 68 de 88".
- Cada ficha cuesta entre USD 0,20 y 0,28 y toma de 6 a 8 llamadas a herramientas.

Frase: "El modelo decide qué investigar; el código decide qué se puede afirmar. Si no hay fuente, la ficha dice sin información y te dice qué pedir."

## 5. El momento clave: el expediente se completa

La ficha dice qué documento falta. El encargado lo sube. El agente lo lee, lo cita y el paso cambia de estado.

- Se suben PDF con texto, PDF escaneado, Word o texto. El escaneado lo transcribe un modelo pequeño que reemplaza nombres y RUT por su rol.
- Prueba: con un certificado de informaciones previas ficticio, con el formato del art. 1.4.4 de la OGUC (formulario 5.2), el paso del CIP de Miraflores pasa de "sin información" a "cumplido" citando el documento. El resumen aclara que es un documento de prueba y sigue pidiendo el CIP real.
- En el escenario se dice que el documento es ficticio y que está hecho con el formato oficial.

## 6. Por qué es útil y distinto

| Lo habitual                      | El producto                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Buscar un terreno para trasladar | Primero pregunta si la familia puede quedarse. En Viña, 70 de 97 campamentos salen radicar, en línea con la estrategia del MINVU 2026 |
| Un mapa con terrenos disponibles | Cuántas familias cubre cada terreno y cuántas quedan sin solución, por campamento y por comuna                                        |
| Criterios implícitos             | Reglas escritas, pesos visibles que el usuario mueve, restricciones duras que ningún peso compensa y acta con hash                    |
| Un informe legal genérico        | Una ruta de trámites revisada paso a paso para este terreno, con la norma de cada paso                                                |
| Un expediente armado a mano      | Lista de documentos faltantes, borrador de solicitud y lectura de lo que se sube                                                      |
| IA que responde con seguridad    | IA que cita o calla, y lo que falta queda como tarea concreta                                                                         |

Para quién:

- SERVIU y municipio: justificar compras y solicitudes de suelo con la brecha medida y no partir cada expediente de cero.
- Bienes Nacionales: recibir solicitudes con la base legal y los antecedentes armados.
- Constructoras de la CChC: saber qué terrenos son viables antes de proponer un proyecto.

## 7. Guion de la demo (3 minutos, por confirmar con la prueba de T30)

1. 0:00. El dolor, con la frase del 8 %. Una línea sobre el encargado de suelo.
2. 0:30. Mapa de Viña del Mar: 97 campamentos, 8.070 hogares. Barra de cobertura: caben 573, faltan 7.497.
3. 1:00. Manuel Bustos, 1.647 hogares: el motor dice radicar. Propiedad fiscal según el catastro 2026; el incendio es advertencia, no bloqueo.
4. 1:20. Miraflores Granadillas 6 y 5, 88 hogares: trasladar al terreno 2223-21, que cubre 68. Mover un peso y ver que el ranking se sostiene.
5. 1:45. Abrir la ficha: pasos del agente, capa legal, ruta con estados, documentos faltantes y borrador de solicitud a Bienes Nacionales.
6. 2:15. Subir el CIP ficticio, volver a ejecutar y ver el paso del CIP en "cumplido" con su cita.
7. 2:40. Guardar el acta con su hash. Cierre: "Del suelo que hay al expediente que falta, en minutos y con cada fuente a la vista."

Respaldo: si la API no responde, el frontend muestra las fichas pregeneradas de `data/processed/reports/` y el "después" del CIP de `data/demo/cip-after/`. Video de respaldo en T17.

## 8. Cifras del sistema

| Dato                        | Viña del Mar                             | Valparaíso                   |
| --------------------------- | ---------------------------------------- | ---------------------------- |
| Campamentos                 | 97                                       | 74                           |
| Hogares                     | 8.070                                    | 2.924                        |
| Terrenos fiscales elegibles | 5                                        | 9                            |
| Viviendas que caben         | 573                                      | sin densidad del PRC cargada |
| Recomendación del motor     | 70 radicar, 25 trasladar, 2 insuficiente | pendiente del PRC            |
| Catastro MINVU 2026         | 26 fiscales, 48 con radicación en curso  |                              |

## 9. Preguntas difíciles

- ¿Y si la IA se equivoca? No puede afirmar sin fuente: un validador rechaza citas inexistentes o sin texto, las cifras y el estado de riesgo los pone el código, y cada paso queda en un registro de auditoría. La ficha es un borrador; decide y firma una persona.
- ¿Por qué hay pasos "sin información"? Porque esos trámites no han ocurrido y no hay documento que lo pruebe. El producto lista qué pedir y a quién, y cuando el documento llega, lo lee y actualiza el paso.
- ¿No basta un SIG con capas? Un SIG muestra capas; no dice cuántas familias cubre un terreno, qué norma aplica a cada paso ni qué documento falta.
- ¿Cuánto cuesta y escala? Cerca de USD 0,25 por ficha. Catastro MINVU, Bienes Nacionales y SII cubren todo el país; lo que cambia por comuna es la ordenanza del PRC, que el agente lee como documento cargado.
- ¿Y los datos personales? Diseñado según la Ley 21.719: datos agregados de campamentos, sin nombres ni RUT. Los documentos subidos quedan cifrados y al modelo solo llega el texto sin nombres.
- ¿Por qué radicar primero? Trasladar es más caro y más lento, y radicar es la política vigente del MINVU. El motor solo propone trasladar cuando el riesgo o la norma lo impiden.
- ¿El catastro 2026 prueba que el suelo es fiscal? Lo indica, pero no es un título. Por eso la ficha pide la inscripción de dominio al Conservador.
- ¿Y si hay un desalojo? El agente busca en la jurisprudencia y, si una persona confirma una causa vinculada, sube la urgencia. En los dos casos de la demo se buscó también a mano (Poder Judicial y OJV) y no hay causas vinculadas (T13).

## 10. Por verificar y por decidir

- Nombre del producto (V07), antes del video y de la publicación en redes (T18).
- No decir el 41,7 % de campamentos sin intervención hasta verificarlo en el PDF de TECHO (V04).
- Confirmar con mentores de la CChC la lectura de V01: el cuello más medible está después de tener el terreno.
- Estado real de Manuel Bustos y Miraflores (V06) y si Manuel Bustos está en entrega de títulos (V02).
- Las cifras de Contraloría vienen de prensa: decirlo así o leer el informe original.
- Resultado de la prueba de punta a punta (T30).
- Quién presenta, ensayo con cronómetro (T19) y video de respaldo (T17).
