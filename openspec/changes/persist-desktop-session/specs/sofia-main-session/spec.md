## MODIFIED Requirements

### Requirement: La identidad SOFIA se restaura en frío

Main SHALL custodiar el refresh token SOFIA cifrado por el sistema operativo. Con el Hub presente, el SDK del renderer SHALL restaurar y renovar SOFIA. Main SHALL verificar su publicación antes de habilitar consultas y canales protegidos. Antes de crear la ventana, el arranque en segundo plano y el arranque legado SHALL intentar restaurar la copia nativa vigente.

#### Scenario: Arranque visible con sesión válida
- **WHEN** el SDK del Hub restaura una sesión guardada del dispositivo
- **THEN** main verifica la publicación y habilita la identidad SOFIA autenticada para los servicios

#### Scenario: Arranque en segundo plano con credencial vigente
- **WHEN** SofLIA inicia sin mostrar el Hub y conserva un refresh token vigente
- **THEN** main intenta restaurar la sesión antes de iniciar los servicios
- **AND** el Hub asume la renovación cuando se crea su ventana

#### Scenario: Arranque sin cifrado seguro
- **WHEN** el sistema operativo no ofrece cifrado seguro
- **THEN** la copia nativa de la credencial se mantiene en memoria

#### Scenario: Token guardado rechazado
- **WHEN** Auth confirma que el refresh token guardado es inválido
- **THEN** se descarta la copia correspondiente y las funciones protegidas quedan negadas

#### Scenario: Renovación de token
- **WHEN** el proveedor renueva SOFIA y main verifica el token vigente
- **THEN** main reemplaza la credencial guardada de forma cifrada
- **AND** el renderer conserva el estado de la cuenta si la identidad renovada coincide con la que adoptó al iniciar sesión
