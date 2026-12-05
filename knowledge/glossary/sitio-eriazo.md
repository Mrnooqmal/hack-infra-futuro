---
type: term
title: "Sitio eriazo"
description: "Terreno que SII registra como eriazo para su rol."
tags: [eriazo, sii, terrenos]
status: draft
generated:
  by: "claude-code"
  at: "2026-12-05T20:11:17-03:00"
---

# Sitio eriazo

En el producto, un terreno es eriazo cuando SII lo registra así para su rol. Se verifica rol por rol con [data/sii-mapas](../data/sii-mapas.md). El campo `vacant` de `docs/CONTRACTS/land.schema.json` guarda el destino SII y notas de advertencia.

Un terreno no eriazo queda descartado: es una restricción dura que ningún peso compensa.

## Relaciones

- Es condición del paso 3 del [product/flow](../product/flow.md) y restricción dura en [product/weighting-and-record](../product/weighting-and-record.md).
