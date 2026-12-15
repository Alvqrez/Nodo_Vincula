# 1. Registrar las decisiones de arquitectura

Date: 2026-12-14

## Status

Accepted

## Context

Nodo Vincula tiene dos clientes que comparten una API. La web de Vite hereda configuración de TypeScript de Expo y algunas operaciones de Jefatura solo tienen interfaz en Expo. Para evaluar cambios necesitamos conocer las razones y los efectos de cada decisión.

## Decision

Guardaremos un ADR numerado por decisión en `doc/adr/` con [adr-tools](https://github.com/npryce/adr-tools). Cada registro explicará el problema, las alternativas consideradas, la decisión y sus consecuencias. Las propuestas se marcarán como `Proposed` hasta que el equipo las acepte.

## Consequences

El equipo podrá revisar las decisiones junto con el código en Git. Cuando cambie una decisión aceptada, crearemos otro ADR que enlace al anterior y lo marque como sustituido. El retiro de Expo queda pendiente de evaluación.
