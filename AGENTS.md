# Typica Café Tostaduría — Instrucciones del proyecto

Frontend de **Typica Café Tostaduría**, una cafetería y tostaduría con identidad visual
retro vintage inspirada en Santa Cruz de los años 80.

Este archivo es la referencia para cualquier persona o agente (Claude, Codex, etc.)
que trabaje en el proyecto.

## Estado actual

- Solo existe la estructura y configuración base, con una pantalla provisional.
- **No hay backend.** No implementarlo ni simular llamadas a APIs reales.
- Los diseños, tipografías y textos actuales son provisionales.

## Tecnologías

- React 19 + Vite
- JavaScript con JSX (sin TypeScript)
- CSS convencional (un archivo `.css` por componente o página)
- React Router DOM (`createBrowserRouter`)
- Lucide React para iconos
- ESLint

**No usar** Tailwind CSS, CSS-in-JS, Bootstrap, Material UI ni otras librerías de diseño.
No instalar dependencias nuevas sin una razón clara y sin consultarlo antes.

## Comandos

```bash
npm install       # instalar dependencias
npm run dev       # servidor de desarrollo
npm run lint      # ESLint
npm run build     # compilación de producción en dist/
npm run preview   # previsualizar la compilación
```

Antes de dar un cambio por terminado, `npm run lint` y `npm run build` deben pasar sin errores.

## Estructura de carpetas

```
public/                   Archivos estáticos servidos tal cual
  logo/                   Logotipos originales: Logo_typica.png (negro), Logotipo_typica_blanco.png
  videos/                 Videos de la portada; se reproducen en orden video1cafe → video4cafe
  mascotas/               Ilustraciones de mascotas (perro.png se usa en "Nuestra historia")
  identidad/              Fotografías reales del local y la comida (galería de inicio)
  menu/                   Portada del menú (typica1fondo), categorias/ (foto de cada categoría) y
                          productos/: typica/ (fotos del negocio) e ilustrativas/ (licencia libre,
                          créditos en src/data/menuPhotoCredits.js; no son fotos de Typica)
  sucursales/             ciudades/ (foto de cada ciudad, WebP 800 px + tamaño mayor) y
                          establecimientos/ (futuras fotos reales de cada sucursal)
  nosotros/               Fotos de la página /nosotros (WebP en dos tamaños)
src/
  main.jsx                Punto de entrada: fuentes, estilos globales y montaje de React
  App.jsx                 Monta el RouterProvider
  router/router.jsx       Definición de rutas
  layouts/                Estructuras de página compartidas (MainLayout con <Outlet />)
  pages/                  Una página por ruta (HomePage, AboutPage, MenuPage, CategoryPage,
                          LocationsPage, CityLocationsPage, ContactPage, CartPage, PlaceholderPage, NotFoundPage)
  components/             Componentes reutilizables, cada uno en su carpeta con su CSS
                          (Hero, AmbientVideo, Sidebar, MobileHeader, NavLinks, CartLink,
                          Logo, RetroStripes, ScrollIndicator, StorySection,
                          IdentityGallery, PhotoCarousel, BranchCard, WhatsAppButton, ProductItem,
                          AddToCartControl, QuantityStepper, PhotoCredits...)
  hooks/                  Hooks propios (usePrefersReducedMotion, useAsyncData, useInView, useCart...)
  utils/                  Funciones auxiliares (scroll.js, openingHours.js: horarios y abierto/cerrado,
                          locations.js: textos de sucursales, cart.js: reglas del carrito, price.js)
  context/                Contextos de React: CartContext + CartProvider (carrito de demostración
                          con localStorage; máximo de unidades en src/data/commerce.js)
  services/               Acceso a datos (menuService.js: única puerta a los datos del menú;
                          los componentes nunca importan src/data/menu*.js directamente;
                          locationsService.js: ídem para ciudades y sucursales)
  data/                   navigation.js (menú y carrito), media.js (logos, mascotas, videos),
                          story.js (textos PROVISIONALES de inicio y /nosotros),
                          gallery.js (fotos y filas de la galería de public/identidad),
                          menu.js / menuDemo.js (categorías y productos PROVISIONALES del menú),
                          locations.js / locationsDemo.js (ciudades y sucursales; las de demo son PROVISIONALES),
                          about.js (textos y fotos de /nosotros),
                          contact.js (teléfonos, WhatsApp, correos de contacto),
                          commerce.js (datos COMERCIALES: solo la sucursal de Santa Cruz vende;
                          modo demostración, sin pedidos reales)
  styles/
    variables.css         Paleta, tipografías, espaciados y medidas globales
    global.css            Reset, estilos base y utilidades (.container, .section)
  assets/
    images/logos/         Logotipos de Typica
    images/mascotas/      Ilustraciones de mascotas
    images/productos/     Fotografías de productos
    images/categorias/    Imágenes de categorías
    videos/               Videos
```

## Convenciones

### Código
- Componentes en PascalCase, un componente por archivo: `ProductCard.jsx`.
- Cada componente o página importa su propio CSS: `ProductCard.jsx` + `ProductCard.css`.
- Funciones de componente con `function Nombre() {}` y `export default` al final.
- Las rutas nuevas se agregan como hijas de `MainLayout` en `src/router/router.jsx`.
- Para navegación interna usar `<Link>` / `<NavLink>` de React Router, nunca `<a href>`.
- Los enlaces externos con `target="_blank"` deben llevar `rel="noopener noreferrer"`.
- Los logotipos y videos originales viven en `public/`; sus rutas se centralizan en
  `src/data/media.js` (con `import.meta.env.BASE_URL`). Usar siempre el componente `Logo`
  y nunca sustituir el logotipo por texto, iconos ni imágenes generadas.
- Las imágenes nuevas que no sean originales del cliente pueden ir en `src/assets/` para que Vite las procese.
- Iconos decorativos de Lucide con `aria-hidden="true"`.

### CSS
- Usar siempre las variables de `src/styles/variables.css`; no escribir colores a mano.
- Nombres de clase en formato BEM: `.bloque`, `.bloque__elemento`, `.bloque--modificador`.
- **Mobile first desde 360 px**: los estilos base son para móvil y se amplían con
  `@media (min-width: 768px)` y `@media (min-width: 1024px)`.
- Nada debe provocar scroll horizontal a 360 px. No fijar `min-width` en `body` ni en
  contenedores: el diseño debe seguir adaptándose por debajo de 360 px (zoom, pantallas de 320 px).
- Contraste: el texto normal debe tener al menos 4.5:1 sobre su fondo. Sobre crema, el
  naranja (≈3.2:1) y el amarillo no sirven para texto pequeño ni enlaces; úsalos en
  títulos grandes, fondos o detalles decorativos. Rojo y café sí cumplen sobre crema.

### Dirección artística
- Retro vintage, Santa Cruz años 80: juvenil y con personalidad, pero limpio.
- Motivo gráfico: franjas sólidas amarillo / naranja / rojo (componente `RetroStripes`), solo en la
  navegación principal; no agregarlas bajo títulos, tarjetas ni subtítulos. El patrón de cuadros
  (`CheckerStripe`) puede ir bajo los banners principales.
- Evitar degradados decorativos, sombras exageradas y efectos genéricos de plantilla.
  Radios: `--radius-sm`/`--radius-md` por defecto; `--radius-lg` solo en las tarjetas de sucursales
  (y su panel de filtros) y `--radius-pill` en los filtros de categorías y los botones de esas tarjetas.
- Navegación: desde 1024 px, barra lateral crema solo en la página de inicio (`/`) y barra
  superior horizontal (`Navbar`) en todas las demás páginas; por debajo de 1024 px, barra
  superior con menú hamburguesa en todas. Las páginas interiores llevan el `Footer` compartido.

- Ventas y pedidos: exclusivos de la sucursal de Santa Cruz (src/data/commerce.js). Las demás
  sucursales son informativas. El carrito está en modo demostración: no registra pedidos ni
  envía mensajes.

### Paleta de marca

| Variable            | Color     | Nombre   |
|---------------------|-----------|----------|
| `--color-crema`     | `#FFF5E4` | Crema    |
| `--color-naranja`   | `#E85D04` | Naranja  |
| `--color-amarillo`  | `#FFBA08` | Amarillo |
| `--color-rojo`      | `#B82B26` | Rojo     |
| `--color-cafe`      | `#382218` | Café     |

Excepción: el verde de WhatsApp (`--color-whatsapp-*`) solo en los botones de WhatsApp.

Tipografías provisionales: **Fraunces** para títulos (`--font-titulos`) y **DM Sans** para
texto (`--font-texto`), cargadas desde `@fontsource-variable`.

### Contenido
- Todo el texto visible del sitio va en **español**.
- **No inventar datos del negocio**: precios, productos, horarios, direcciones, teléfonos,
  historia, redes sociales ni fotografías. Si falta información, dejar un marcador
  claramente provisional y preguntar.
- No usar imágenes de stock ni generadas como si fueran del negocio.

## Revisión

Los cambios se revisan con Codex (plugin `codex` de Claude Code) además de las
comprobaciones de ESLint y compilación.
