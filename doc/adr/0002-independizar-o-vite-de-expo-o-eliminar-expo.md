# 2. Independizar o Vite de Expo o Eliminar Expo

Date: 2026-12-14

## Status

Propuesto

## Context

El proyecto cuenta con dos clientes desarrollados mediante
Expo y Vite.

Actualmente, la configuración de TypeScript del cliente Vite
hereda propiedades de Expo, generando una dependencia entre
ambos clientes.

## Decision

Lo que yo propongo es eliminar todo lo que el cliente expo, de preferencia primero se tendría que migrar lo que viene siendo las funciones y las dependencias de expo a lo que vendría siendo de vite

## Consequences

Las concecuencias de esto vendrían siendo que al borrar todo el cliente sin anter migrar pues habría que re-hacer todo. Yo no tendría problema porque quiero aprender a hacer estas cosas y me vendría como practica pero no sé

### Positivas

- Instalación independiente del cliente web.
- Menor acoplamiento entre clientes.
- Facilita el mantenimiento futuro.

### Negativas

- Volver a programar todo desde 0 si le mando al codex a eliminar toda la dependencia hacia el cliente vite.
- Si yo o el codex eliminamos algo mal, corromper algo pero no habría tanto problema por las versiones que tenemos. 
