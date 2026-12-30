# EditFotitos IA

Editor de fotografías web con diseño adaptable a móvil y escritorio. Sube una imagen, elige una herramienta, compara el resultado y descarga tu foto.

## Modo gratuito (predeterminado)

No requiere una clave API ni un backend activo. Al elegir **ChatGPT** en la sección Con IA, selecciona una herramienta, describe el cambio, y pulsa **Copiar instrucciones**. Abre ChatGPT, adjunta la foto (puedes descargar una copia de la imagen actual desde el editor) y pega las instrucciones. Descarga el resultado desde ChatGPT e impórtalo al editor para conservar el original y el historial. Este flujo es manual, se rige por los límites de tu plan de ChatGPT y no llama a la API de OpenAI desde EditFotitos IA.

Los ajustes locales siguen disponibles sin enviar imágenes. Solo el modo **API OpenAI**, seleccionado voluntariamente, comprueba el backend y permite la edición automática con los posibles cargos de la API. Si no quieres usar la API, no es necesario configurar OPENAI_API_KEY ni APP_PASSWORD.

## Funciones

- **Edición local sin API:** brillo, contraste, saturación, tono sepia, blanco y negro y ocho filtros; recorte central en seis relaciones de aspecto; rotación y volteo.
- **Edición generativa con OpenAI:** mejorar o restaurar fotos, cambiar o eliminar el fondo, eliminar objetos, retrato profesional, colorear, cambiar estilo, fotografía de producto e indicaciones personalizadas.
- Historial con deshacer/rehacer, comparación con la fotografía original, zoom y exportación JPG/PNG/WebP.
- Los ajustes locales se aplican al instante en el navegador. Las ediciones generativas automáticas requieren servidor, clave OpenAI y contraseña de la aplicación; el modo ChatGPT es manual y no usa la API.

## Opción A: Ejecutar en tu PC (local + IA opcional)

Necesitas Node.js 22 o posterior.

1. Clona el repositorio:

       git clone https://github.com/mr-roberth/EditFotitosIA.git
       cd EditFotitosIA

2. Si deseas usar el modo API directo, copia el archivo de ejemplo:

       copy .env.example .env

   En macOS/Linux usa cp .env.example .env.
3. Para el modo API directo, edita .env y configura:
   - OPENAI_API_KEY: clave de API de tu proyecto en https://platform.openai.com/api-keys
   - APP_PASSWORD: contraseña propia y aleatoria de al menos 12 caracteres ASCII para proteger el endpoint.
   - OPENAI_IMAGE_MODEL: gpt-image-2.6-flare (o un modelo GPT Image de edición habilitado en tu proyecto).
4. Ejecuta:

       node --env-file-if-exists=.env server.mjs

5. Abre http://localhost:3000. Usa el modo ChatGPT sin contraseña, o selecciona API OpenAI e introduce APP_PASSWORD, no la clave de OpenAI.

No se requiere npm install: no hay dependencias externas.

## Opción B: Publicar la Web App con Vercel (local + IA opcional)

1. Crea/importa un proyecto en https://vercel.com/new y selecciona este repositorio.
2. Selecciona el preset Other. La configuración del repositorio sirve la carpeta docs y expone api/edit.js como función.
3. Solo si deseas usar la edición automática de pago, configura OPENAI_API_KEY, APP_PASSWORD y opcionalmente OPENAI_IMAGE_MODEL en Settings → Environment Variables.
4. Despliega o vuelve a desplegar el proyecto. Abre su dominio HTTPS; el indicador IA conectada confirma que el servidor tiene configuración, no que la factura/crédito o el acceso al modelo estén necesariamente habilitados.
5. En el modo API OpenAI escribe la contraseña configurada para solicitar las ediciones generativas automáticas. El modo ChatGPT no requiere contraseña.

La contraseña controla el acceso a las solicitudes de pago; usa una contraseña aleatoria y privada. Si publicas el servicio para otras personas, añade autenticación individual, límites de uso persistentes y controles de presupuesto antes de compartir la contraseña. Nunca guardes la clave en JavaScript, HTML, ni en GitHub.

## Opción C: GitHub Pages (herramientas locales y modo ChatGPT)

En GitHub → Settings → Pages selecciona Deploy from a branch, rama main y carpeta /docs. Guarda los cambios. La URL esperada es https://mr-roberth.github.io/EditFotitosIA/.

GitHub Pages solo sirve archivos estáticos: no ejecuta la función api/edit.js. Los ajustes locales y el modo ChatGPT funcionan; para edición generativa automática con API selecciona la opción A o B.

## Privacidad, calidad y límites

- Editar brillo, recorte, filtros y exportar no requiere enviar imágenes a un servidor.
- Solo al pulsar Aplicar edición con IA en el modo API se envía una copia de la foto a OpenAI mediante el servidor. En modo ChatGPT, tú eliges si adjuntas una foto al chat. Conserva únicamente imágenes que tengas derecho a procesar. El servidor no guarda fotos desde la app; la solicitud de OpenAI utiliza store: false. Revisa las políticas de datos de tu proyecto API.
- El modo automático usa la API de OpenAI, no una sesión de ChatGPT. El uso de esta API se factura de forma independiente: https://platform.openai.com/pricing.
- Como toda edición generativa, el resultado puede cambiar detalles; compara con el original. La resolución IA se ajusta a las limitaciones del modelo. Las fotos locales se exportan con un máximo de 6000 px del lado mayor y hasta 100 MP de entrada.
- La opción Quitar fondo devuelve una imagen transparente; exporta a PNG o WebP para conservar transparencia. JPG usa fondo blanco.
- La app admite archivos JPEG, PNG y WebP de hasta 25 MB. La foto enviada a IA se comprime para respetar el límite de solicitudes del servidor.
- No se incluyen claves ni contraseñas reales en el repositorio.

## Pruebas

Ejecuta node --test desde la raíz. Las pruebas validan autorización, límites de entrada, dimensiones, formato de la solicitud, respuesta de la API simulada y que el modo gratuito copie instrucciones e importe resultados sin llamar al backend. La edición real debe comprobarse con una clave y modelo de OpenAI habilitados.
