import { illustrativePhoto, typicaPhoto } from './menu.js'

// ⚠ DATOS DE DEMOSTRACIÓN — NO SON PRODUCTOS NI PRECIOS OFICIALES DE TYPICA.
//
// Sirven para que todas las categorías se vean completas en la demostración al
// equipo de Diseño Gráfico y para probar el carrito. Los nombres son genéricos,
// las descripciones breves y los precios son de prueba: la interfaz los marca
// como «Demostración». Reemplazarlos por la carta real (desde el panel
// administrativo / la API) y eliminar este archivo y su import en menuService.js.
//
// Misma forma que los productos de menu.js (isDemo: true).
// Opciones: { image, available: false (agotado), seasonal: true }
function demoProduct(id, categoryId, displayOrder, name, description, price, options = {}) {
  return {
    id: `demo-${id}`,
    categoryId,
    subcategoryId: options.subcategoryId ?? null,
    name,
    description,
    price,
    image: options.image ?? null,
    available: options.available ?? true,
    active: true,
    seasonal: options.seasonal ?? false,
    displayOrder,
    isDemo: true,
  }
}

const photo = illustrativePhoto
const filtered = { subcategoryId: 'metodos-de-filtrado' }

export const DEMO_PRODUCTS = [
  // Cafés · Métodos de filtrado
  demoProduct('v60', 'cafes', 1, 'V60', 'Café de filtrado manual en V60.', 25,
    { ...filtered, image: typicaPhoto('v60', 'Café filtrándose en un V60 sobre una jarra de vidrio') }),
  demoProduct('chemex', 'cafes', 2, 'Chemex', 'Café de filtrado manual en Chemex.', 25,
    { ...filtered, image: photo('chemex', 'Cafeteras Chemex sobre una barra de madera') }),
  demoProduct('prensa-francesa', 'cafes', 3, 'Prensa francesa', 'Café preparado por inmersión.', 25,
    { ...filtered, image: photo('prensa-francesa', 'Café servido desde una prensa francesa') }),

  // Infusiones y otros
  demoProduct('infusion-hierbas', 'infusiones-y-otros', 1, 'Infusión de hierbas', 'Hierbas aromáticas en agua caliente.', 18,
    { image: photo('infusion-hierbas', 'Taza de vidrio con infusión y hojas de menta') }),
  demoProduct('infusion-frutos-rojos', 'infusiones-y-otros', 2, 'Infusión de frutos rojos', 'Infusión frutal servida caliente.', 20,
    { image: photo('infusion-frutos-rojos', 'Taza con infusión de color rojo') }),
  demoProduct('chocolate-caliente', 'infusiones-y-otros', 3, 'Chocolate caliente', 'Chocolate con leche texturizada.', 24,
    { image: photo('chocolate-caliente', 'Dos vasos de chocolate caliente con crema') }),
  demoProduct('chai-latte', 'infusiones-y-otros', 4, 'Chai latte', 'Té negro especiado con leche.', 26,
    { image: photo('chai-latte', 'Chai latte en taza de cerámica') }),
  demoProduct('matcha-latte', 'infusiones-y-otros', 5, 'Matcha latte', 'Té verde matcha con leche texturizada.', 28,
    { image: photo('matcha-latte', 'Matcha latte con arte latte'), seasonal: true }),

  // Bebidas frías
  demoProduct('iced-latte', 'bebidas-frias', 1, 'Iced Latte', 'Espresso, leche fría y hielo.', 26,
    { image: photo('iced-latte', 'Iced latte en vaso de vidrio') }),
  demoProduct('cold-brew', 'bebidas-frias', 2, 'Cold Brew', 'Café extraído en frío.', 25,
    { image: typicaPhoto('cold-brew', 'Cold brew servido en vaso con hielo junto a su botella') }),
  demoProduct('iced-americano', 'bebidas-frias', 3, 'Iced Americano', 'Espresso con agua fría y hielo.', 20,
    { image: photo('iced-americano', 'Vaso de café frío con hielo') }),
  demoProduct('espresso-tonic', 'bebidas-frias', 4, 'Espresso tonic', 'Espresso sobre agua tónica y hielo.', 27,
    { image: typicaPhoto('espresso-tonic', 'Espresso tonic en vaso alto con una rodaja de limón') }),
  demoProduct('frappe-caramelo', 'bebidas-frias', 5, 'Frappé de caramelo', 'Frappé de café con caramelo.', 30,
    { image: typicaPhoto('frappe-caramelo', 'Frappé con crema y caramelo en copa') }),
  demoProduct('soda-frutilla', 'bebidas-frias', 6, 'Soda de frutilla', 'Soda con frutilla y limón.', 22,
    { image: photo('soda-frutilla', 'Bebida roja con hielo, limón y menta') }),
  demoProduct('soda-maracuya', 'bebidas-frias', 7, 'Soda de maracuyá', 'Soda con pulpa de maracuyá.', 22,
    { image: photo('soda-maracuya', 'Bebida de maracuyá con hielo y pajilla'), seasonal: true }),
  demoProduct('soda-frutos-rojos', 'bebidas-frias', 8, 'Soda de frutos rojos', 'Soda con frutos rojos.', 22,
    { image: photo('soda-frutos-rojos', 'Vaso de bebida roja con hielo y limón') }),

  // Desayunos
  demoProduct('desayuno-americano', 'desayunos', 1, 'Desayuno americano', 'Huevos, tostadas y fruta.', 55,
    { image: photo('desayuno-americano', 'Plato de desayuno con tostadas, huevos y fruta') }),
  demoProduct('tostada-palta', 'desayunos', 2, 'Tostada con palta', 'Pan tostado con palta y huevo.', 42,
    { image: photo('tostada-palta', 'Tostada con palta y huevo frito') }),
  demoProduct('panqueques', 'desayunos', 3, 'Panqueques', 'Panqueques con miel.', 35,
    { image: photo('panqueques', 'Pila de panqueques con miel') }),
  demoProduct('bowl-granola', 'desayunos', 4, 'Bowl de yogur y granola', 'Yogur, granola y fruta fresca.', 32,
    { image: photo('bowl-granola', 'Bowl con yogur, granola y arándanos') }),

  // Sándwiches
  demoProduct('sandwich-clasico', 'sandwiches', 1, 'Sándwich clásico', 'Pan integral con verduras frescas.', 38,
    { image: photo('sandwich-clasico', 'Sándwich en pan integral con lechuga y tomate') }),
  demoProduct('sandwich-pollo', 'sandwiches', 2, 'Sándwich de pollo', 'Pollo crocante en pan suave.', 45,
    { image: photo('sandwich-pollo', 'Sándwich de pollo frito') }),
  demoProduct('sandwich-jamon-queso', 'sandwiches', 3, 'Sándwich de jamón y queso', 'Jamón y queso en pan crocante.', 33,
    { image: photo('sandwich-jamon-queso', 'Sándwich de jamón y queso en baguette') }),

  // Empanadas y masitas
  demoProduct('croissant', 'empanadas-y-masitas', 1, 'Croissant', 'Croissant de mantequilla.', 15,
    { image: photo('croissant', 'Croissant dorado sobre un plato') }),
  demoProduct('empanada-queso', 'empanadas-y-masitas', 2, 'Empanada de queso', 'Empanada horneada rellena de queso.', 14,
    { image: photo('empanada-queso', 'Empanadas doradas en un plato') }),
  // Agotada a propósito: muestra el estado «Agotado» en la demostración.
  demoProduct('empanada-carne', 'empanadas-y-masitas', 3, 'Empanada de carne', 'Empanada horneada rellena de carne.', 15,
    { image: photo('empanada-carne', 'Dos empanadas en un plato blanco'), available: false }),
  demoProduct('rollo-canela', 'empanadas-y-masitas', 4, 'Rollo de canela', 'Masa dulce con canela.', 16,
    { image: photo('rollo-canela', 'Rollos de canela en un plato') }),

  // Postres
  demoProduct('torta-chocolate', 'postres', 1, 'Torta de chocolate', 'Porción de torta de chocolate.', 28,
    { image: photo('torta-chocolate', 'Porción de torta de chocolate en capas') }),
  demoProduct('cheesecake', 'postres', 2, 'Cheesecake', 'Porción de cheesecake con salsa de frutos rojos.', 30,
    { image: photo('cheesecake', 'Porción de cheesecake con salsa roja') }),
  demoProduct('brownie', 'postres', 3, 'Brownie', 'Brownie de chocolate.', 18,
    { image: photo('brownie', 'Brownie con chocolate derretido') }),
  demoProduct('tiramisu', 'postres', 4, 'Tiramisú', 'Postre de café y mascarpone.', 30,
    { image: photo('tiramisu', 'Porción de tiramisú') }),

  // Cervezas y vinos
  demoProduct('cerveza-rubia', 'cervezas-y-vinos', 1, 'Cerveza artesanal rubia', 'Cerveza rubia servida fría.', 25,
    { image: photo('cerveza-rubia', 'Copa de cerveza rubia') }),
  demoProduct('cerveza-negra', 'cervezas-y-vinos', 2, 'Cerveza artesanal negra', 'Cerveza oscura servida fría.', 27,
    { image: photo('cerveza-negra', 'Copas de cerveza negra') }),
  demoProduct('vino-tinto', 'cervezas-y-vinos', 3, 'Copa de vino tinto', 'Copa de vino tinto.', 35,
    { image: photo('vino-tinto', 'Copa de vino tinto') }),
  demoProduct('vino-blanco', 'cervezas-y-vinos', 4, 'Copa de vino blanco', 'Copa de vino blanco.', 35,
    { image: photo('vino-blanco', 'Copas de vino blanco junto a uvas') }),
]
