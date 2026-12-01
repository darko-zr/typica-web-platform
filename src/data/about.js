// Contenido de la página /nosotros (textos entregados por el negocio).
// Las fotos son de Typica: copias WebP en public/nosotros/ de las originales de
// public/identidad/, public/menu/ y Descargas (los originales no se modifican).
const base = import.meta.env.BASE_URL

const photo = (src, srcSet, width, height, alt, position) => ({
  src: `${base}${src}`,
  srcSet: srcSet?.map(([file, w]) => `${base}${file} ${w}w`).join(', '),
  width,
  height,
  alt,
  position,
})

// Encabezado de la página (componente PageBanner, como Menú, Sucursales y Contacto).
// La foto es decorativa: el título ya describe la página.
export const ABOUT_BANNER = {
  title: 'Nuestra historia',
  image: photo(
    'nosotros/typica3lugar-700.webp',
    [
      ['nosotros/typica3lugar-700.webp', 700],
      ['nosotros/typica3lugar-960.webp', 960],
    ],
    960,
    1205,
    '',
    'center 45%',
  ),
}

// Tostadores: texto a la izquierda y la foto a la derecha.
export const ABOUT_ROASTERS = {
  title: 'Tostadores de café boliviano desde 2016',
  text: 'Nacimos en una casona patrimonial de Sopocachi y hoy conectamos a familias caficultoras bolivianas con los amantes del buen café.',
  image: photo(
    'nosotros/typica1filtrado-900.webp',
    [
      ['nosotros/typica1filtrado-900.webp', 900],
      ['nosotros/typica1filtrado-1500.webp', 1500],
    ],
    900,
    1600,
    'Café de filtro preparándose: el agua cae sobre el cono y el café gotea en la jarra',
    'center 35%',
  ),
}

// Tostaduría: la foto de la máquina de la barra ocupa todo el fondo de la sección.
export const ABOUT_ROASTERY = {
  title: 'Tostaduría',
  paragraphs: [
    'Desde 2016 transformamos los mejores granos de altura de Caranavi y Yungas en café de especialidad de clase mundial, uniendo comercio justo, tostado artesanal propio y pasión por nuestra tierra.',
    'Lo que nació como un sueño en una casona patrimonial de Sopocachi hoy es un movimiento reconocido que conecta a familias caficultoras bolivianas con los amantes del buen café.',
  ],
  image: photo(
    'nosotros/typica2local-1000.webp',
    [
      ['nosotros/typica2local-1000.webp', 1000],
      ['nosotros/typica2local-1800.webp', 1800],
    ],
    1000,
    751,
    'Máquina de espresso color menta sobre la barra de Typica, con tazas y jarras de leche',
    '45% center',
  ),
}

// El espacio: carrusel de cuatro fotos a la izquierda y el texto a la derecha.
export const ABOUT_SPACE = {
  title: 'El espacio',
  paragraphs: [
    'Typica es un espacio que combina el café, la cultura y el diseño en un ambiente acogedor. Su estilo vintage, mobiliario y decoración crean una atmósfera cálida que invita a compartir y disfrutar del café boliviano.',
    'Más que una cafetería, es un punto de encuentro para conversar, trabajar o relajarse, ofreciendo una experiencia que une tradición, comodidad y autenticidad.',
  ],
  images: [
    photo(
      'nosotros/typica1local-800.webp',
      [
        ['nosotros/typica1local-800.webp', 800],
        ['nosotros/typica1local-1080.webp', 1080],
      ],
      800,
      800,
      'Rincón de Typica con dos sillones amarillos, una pared roja con cuadros y un televisor antiguo',
    ),
    photo(
      'sucursales/portada-typica2lugar-800.webp',
      [
        ['sucursales/portada-typica2lugar-800.webp', 800],
        ['sucursales/portada-typica2lugar-1201.webp', 1201],
      ],
      800,
      799,
      'Rincón de Typica con mural de hojas, sofá a rayas, radio antigua y biblioteca',
    ),
    photo(
      'nosotros/typica1lugar-800.webp',
      [
        ['nosotros/typica1lugar-800.webp', 800],
        ['nosotros/typica1lugar-1201.webp', 1201],
      ],
      800,
      799,
      'Salón de Typica con paredes verde menta, lámparas de taza, mesas de madera y un ventanal con mural',
    ),
    {
      ...photo(
        'nosotros/typica1fondo-800.webp',
        [
          ['nosotros/typica1fondo-800.webp', 800],
          ['nosotros/typica1fondo-1400.webp', 1400],
        ],
        800,
        533,
        'Letrero luminoso de Typica sobre una pared de madera, con cafeteras de filtro en la repisa',
        '40% center',
      ),
      // Foto 3:2, más apaisada que el marco: al recortarse se dibuja más ancha que él
      sizes: '(min-width: 1024px) 65vw, (min-width: 768px) 100vw, 115vw',
    },
  ],
}

// Misión y visión: juntas en una sección, sobre una sola foto de fondo.
export const ABOUT_PURPOSE = {
  image: photo(
    'nosotros/typica1cafe-800.webp',
    [
      ['nosotros/typica1cafe-800.webp', 800],
      ['menu/categorias/typica1cafe.webp', 1440],
    ],
    800,
    1198,
    'Taza de café con arte latte sobre una mesa de madera de Typica',
    'center 60%',
  ),
  items: [
    {
      id: 'mision',
      title: 'Misión',
      text: 'Conectar a los productores de café boliviano con los consumidores, ofreciendo experiencias auténticas que valoren el origen, la sostenibilidad y la calidad.',
    },
    {
      id: 'vision',
      title: 'Visión',
      text: 'Ser un referente latinoamericano del café de especialidad, logrando que Bolivia sea reconocida mundialmente por la calidad de su café.',
    },
  ],
}

// Hitos de la línea del tiempo de Nosotros (textos oficiales).
export const ABOUT_HISTORY = {
  title: 'Historia',
  intro: 'Principales hitos de Typica Café y Tostaduría desde su fundación hasta hoy.',
  milestones: [
    {
      year: '2016',
      title: 'Fundación en Sopocachi',
      text: 'Typica abre en Sopocachi con una tostadora artesanal y granos de Caranavi.',
    },
    {
      year: '2018',
      title: 'Premio Nacional al Mejor Tueste',
      text: 'Reconocimiento en la Feria Nacional del Café como la tostaduría más innovadora de Bolivia.',
    },
    {
      year: '2020',
      title: 'Expansión a San Miguel y Calacoto',
      text: 'Apertura en la Zona Sur de La Paz, integrando un laboratorio de catación abierto al público.',
    },
    {
      year: '2022',
      title: 'Certificación Integral SCA',
      text: 'Todo el personal de barra logra la certificación internacional de la Specialty Coffee Association.',
    },
    {
      year: '2024',
      title: 'Typica en Santa Cruz de la Sierra',
      text: 'Llegada al centro histórico de Santa Cruz con una galería colonial que rescata el patrimonio arquitectónico cruceño.',
    },
  ],
}
