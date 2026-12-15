# 3. Adoptar el cliente web como base principal del proyecto

Date: 2026-12-14

## Status

Accepted

## Contexto


El proyecto contaba con dos clientes independientes,
desarrollados mediante Expo y Vite.

Esta estructura dificultaba la comprensión del código,
el mantenimiento y la incorporación de nuevas funcionalidades.

Tras retirar el cliente Expo, se dispone de una arquitectura
compuesta por un cliente web y una API independiente.

## Decision

Se adopta el cliente web desarrollado con React,
TypeScript y Vite como interfaz principal del sistema.

Se integrarán los cambios de la rama
refactor_codex/eliminar-expo en main para establecer
una nueva base de desarrollo.

Las futuras funcionalidades se desarrollarán en ramas
independientes creadas a partir de main.

### Positivas

- Simplificación de la arquitectura.
- Centralización del desarrollo del frontend.
- Mayor facilidad de mantenimiento.
- Reducción de dependencias.
- Mayor facilidad para incorporar colaboradores.

### Negativas

- Será necesario reconstruir las funcionalidades exclusivas
  del anterior cliente Expo.
- Se pierde la ejecución mediante Expo Go. Pero es algo que no vamos a ocupar ya. Si queremos hacer que se adapte a telefonos, sera de otra forma usando vite (o eso se dice ahora)
- Será necesario garantizar la adaptación de la interfaz
  web a dispositivos móviles.

## Referencias

- ADR 0002.
- Etiqueta de respaldo: backup/pre-eliminacion-expo.