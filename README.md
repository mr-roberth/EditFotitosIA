# EditFotitos IA

Editor de fotografías web con diseño adaptable a móvil y escritorio. Sube una imagen, elige una herramienta, compara el resultado y descarga tu foto.

## Funciones

- **Edición local sin API:** brillo, contraste, saturación, tono sepia, blanco y negro y ocho filtros; recorte central en seis relaciones de aspecto; rotación y volteo.
- **Edición generativa con OpenAI:** mejorar o restaurar fotos, cambiar o eliminar el fondo, eliminar objetos, retrato profesional, colorear, cambiar estilo, fotografía de producto e indicaciones personalizadas.
- Historial con deshacer/rehacer, comparación con la fotografía original, zoom y exportación JPG/PNG/WebP.
- Los ajustes locales se aplican al instante en el navegador. Las ediciones generativas requieren servidor, clave OpenAI y contraseña de la aplicación.

## Opción A: Ejecutar en tu PC (local + IA)

Necesitas Node.js 22 o posterior.

1. Clona el repositorio:

       git clone https://github.com/mr-roberth/EditFotitosIA.git
       cd EditFotitosIA

2. Copia el archivo de ejemplo:

       copy .env.example .env

   En macOS/Linux usa cp .env.example .env.
3. Edita .env y configura:
   - OPENAI_API_KEY: clave de API de tu proyecto en https://platform.openai.com/api-keys
   - APP_PASSWORD: contraseña propia y aleatoria de al menos 12 caracteres ASCII para proteger el endpoint.
   - OPENAI_IMAGE_MODEL: gpt-image-2.6-flare (o un modelo GPT Image de edición habilitado en tu proyecto).
4. Ejecuta:

       node --env-file-if-exists=.env server.mjs

5. Abre http://localhost:3000. Para las herramientas IA, introduce APP_PASSWORD en la app, no la clave de OpenAI.

No se requiere npm install: no hay dependencias externas.

## Opción B: Publicar la Web App con Vercel (local + IA)

1. Crea/importa un proyecto en https://vercel.com/new y selecciona este repositorio.
2. Selecciona el preset Other. La configuración del repositorio sirve la carpeta docs y expone api/edit.js como función.
3. En Settings → Environment Variables configura OPENAI_API_KEY, APP_PASSWORD y opcionalmente OPENAI_IMAGE_MODEL.
4. Despliega o vuelve a desplegar el proyecto. Abre su dominio HTTPS; el indicador IA conectada confirma que el servidor tiene configuración, no que la factura/crédito o el acceso al modelo estén necesariamente habilitados.
5. En la app escribe la contraseña configurada para solicitar las ediciones generativas.

La contraseña controla el acceso a las solicitudes de pago; usa una contraseña aleatoria y privada. Si publicas el servicio para otras personas, añade autenticación individual, límites de uso persistentes y controles de presupuesto antes de compartir la contraseña. Nunca guardes la clave en JavaScript, HTML, ni en GitHub.

## Opción C: GitHub Pages (solo herramientas locales gratuitas)

En GitHub → Settings → Pages selecciona Deploy from a branch, rama main y carpeta /docs. Guarda los cambios. La URL esperada es https://mr-roberth.github.io/EditFotitosIA/.

GitHub Pages solo sirve archivos estáticos: no ejecuta la función api/edit.js, por lo que mostrará IA sin conectar. Para edición generativa usa la opción A o B.

## Privacidad, calidad y límites

- Editar brillo, recorte, filtros y exportar no requiere enviar imágenes a un servidor.
- Solo al pulsar Aplicar edición con IA se envía una copia de la foto a OpenAI mediante el servidor. Conserva únicamente imágenes que tengas derecho a procesar. El servidor no guarda fotos desde la app; la solicitud de OpenAI utiliza store: false. Revisa las políticas de datos de tu proyecto API.
- El servicio usa la API de OpenAI, no una sesión de ChatGPT. El uso de esta API se factura de forma independiente: https://platform.openai.com/pricing.
- Como toda edición generativa, el resultado puede cambiar detalles; compara con el original. La resolución IA se ajusta a las limitaciones del modelo. Las fotos locales se exportan con un máximo de 6000 px del lado mayor y hasta 100 MP de entrada.
- La opción Quitar fondo devuelve una imagen transparente; exporta a PNG o WebP para conservar transparencia. JPG usa fondo blanco.
- La app admite archivos JPEG, PNG y WebP de hasta 25 MB. La foto enviada a IA se comprime para respetar el límite de solicitudes del servidor.
- No se incluyen claves ni contraseñas reales en el repositorio.

## Pruebas

Ejecuta node --test desde la raíz. Las pruebas validan autorización, límites de entrada, dimensiones, formato de la solicitud y respuesta de la API simulada. La edición real debe comprobarse con una clave y modelo de OpenAI habilitados.
