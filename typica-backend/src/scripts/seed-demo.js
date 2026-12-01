// Datos de demostración para que el frontend pueda trabajar antes de cargar la carta real.
// Uso: npm run seed:demo   (solo inserta si la base no tiene categorías)
// Los productos y precios son de ejemplo: la carta original la carga la base de datos o el panel.
import { conectarBD, desconectarBD } from '../config/db.js';
import { Category, Product, BusinessHours } from '../models/index.js';
import { precioADecimal } from '../utils/dinero.js';
import { slugificar } from '../utils/texto.js';

const MENU = {
  'Cafés calientes': [
    ['Espresso', 'Shot corto de café de especialidad.', 12],
    ['Americano', 'Espresso alargado con agua caliente.', 14],
    ['Cappuccino', 'Espresso, leche vaporizada y espuma.', 18],
    ['Latte', 'Espresso con abundante leche vaporizada.', 19],
  ],
  'Métodos de filtrado': [
    ['V60', 'Café filtrado en V60, taza limpia y aromática.', 22],
    ['Prensa francesa', 'Café de cuerpo intenso para compartir.', 24],
  ],
  'Bebidas frías': [
    ['Cold brew', 'Café extraído en frío durante 16 horas.', 20],
    ['Frappé de caramelo', 'Café, hielo, leche y caramelo.', 23],
  ],
  Postres: [
    ['Brownie', 'Brownie de chocolate semiamargo.', 15],
    ['Cheesecake de maracuyá', 'Porción de cheesecake con salsa de maracuyá.', 21],
  ],
  Salados: [
    ['Sándwich de jamón y queso', 'Pan de masa madre, jamón y queso fundido.', 25],
    ['Empanada de queso', 'Empanada horneada de queso.', 9],
  ],
};

await conectarBD();
try {
  if (await Category.exists({})) {
    console.log('La base ya tiene categorías: no se insertó nada.');
  } else {
    let orden = 0;
    for (const [nombre, productos] of Object.entries(MENU)) {
      const cat = await Category.create({ nombre, slug: slugificar(nombre), orden: orden++ });
      await Product.insertMany(productos.map(([n, d, p]) => ({ nombre: n, descripcion: d, precio: precioADecimal(p), categoria_id: cat._id })));
    }
    // Horario de prueba del PRD: lunes a sábado de 08:00 a 20:00.
    for (let d = 0; d < 7; d++) {
      await BusinessHours.updateOne({ dia_semana: d }, { $set: { apertura: d === 0 ? null : '08:00', cierre: d === 0 ? null : '20:00', excepciones: [] } }, { upsert: true });
    }
    console.log('Datos de demostración insertados.');
  }
} finally {
  await desconectarBD();
}
