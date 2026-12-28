export const PRODUCT_CATEGORIES = [
  'Todas',
  'Camisas',
  'Pantalones',
  'Abrigos',
  'Vestidos',
  'Tejidos',
  'Accesorios',
];

export const POPULAR_SEARCH_TAGS = [
  { label: 'Camisas', tag: 'camisa' },
  { label: 'Pantalones', tag: 'pantalon' },
  { label: 'Zapatos', tag: 'zapatos' },
  { label: 'Joyería', tag: 'joyeria' },
  { label: 'Vestidos', tag: 'vestido' },
  { label: 'Abrigos', tag: 'abrigo' },
  { label: 'Lino', tag: 'lino' },
  { label: 'Básicos', tag: 'basicos' },
];

export const AVAILABLE_SIZES = ['XS', 'S', 'M', 'L', 'XL'];

export const HERO_EDITORIAL_IMAGE =
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=85';

export const MOCK_PRODUCTS = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    slug: 'camisa-lino-organico-brisa',
    name: 'Camisa Lino Orgánico Brisa',
    description:
      'Camisa esencial de corte relajado en fibras ligeras de lino y algodón orgánico. Tono neutro atemporal y caída natural.',
    category: 'Camisas',
    tags: ['camisa', 'lino', 'algodon', 'basicos', 'blanco', 'arena'],
    price: 145000,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock_by_size: { XS: 4, S: 8, M: 10, L: 6, XL: 3 },
    total_stock: 31,
    colors: [
      { name: 'Blanco Nube', hex: '#F7F5F0' },
      { name: 'Arena', hex: '#D4C5B9' },
      { name: 'Salvia', hex: '#9CAF88' },
    ],
    images: [
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    slug: 'pantalon-chino-corte-limpio-arena',
    name: 'Pantalón Chino Corte Limpio Arena',
    description:
      'Pantalón de silueta limpia en gabardina de algodón peinado tono arena. Versátil, cómodo y con caída estructurada.',
    category: 'Pantalones',
    tags: ['pantalon', 'chino', 'algodon', 'basicos', 'arena', 'oficina'],
    price: 189000,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock_by_size: { XS: 2, S: 5, M: 7, L: 4, XL: 2 },
    total_stock: 20,
    colors: [
      { name: 'Arena', hex: '#C8B8A2' },
      { name: 'Carbón Suave', hex: '#2D2D2D' },
    ],
    images: [
      'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    slug: 'sueter-algodon-minimal-crema',
    name: 'Suéter Algodón Minimal Crema',
    description:
      'Prenda de cuello redondo en algodón peinado suave al tacto con terminaciones limpias y tono crema cálido.',
    category: 'Tejidos',
    tags: ['sueter', 'tejido', 'algodon', 'crema', 'basicos', 'invierno'],
    price: 165000,
    sizes: ['XS', 'S', 'M', 'L'],
    stock_by_size: { XS: 3, S: 6, M: 5, L: 3, XL: 0 },
    total_stock: 17,
    colors: [
      { name: 'Crema', hex: '#F3EFE6' },
      { name: 'Avena', hex: '#E6DDD3' },
      { name: 'Salvia', hex: '#9CAF88' },
    ],
    images: [
      'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111104',
    slug: 'abrigo-solapa-minimalista-arena',
    name: 'Abrigo Solapa Minimalista Arena',
    description:
      'Abrigo estructurado de entretiempo con cinturón anudable y solapa amplia en tono arena tostada.',
    category: 'Abrigos',
    tags: ['abrigo', 'gabardina', 'trench', 'arena', 'otono', 'capas'],
    price: 295000,
    sizes: ['S', 'M', 'L', 'XL'],
    stock_by_size: { XS: 0, S: 3, M: 4, L: 3, XL: 2 },
    total_stock: 12,
    colors: [
      { name: 'Arena Tostada', hex: '#C2A378' },
      { name: 'Carbón Suave', hex: '#2D2D2D' },
    ],
    images: [
      'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111105',
    slug: 'vestido-ligero-algodon-oliva-crema',
    name: 'Vestido Ligero Algodón Oliva & Crema',
    description:
      'Diseño ligero y respirable de líneas limpias, pensado para días cálidos con caída fluida y detalles botánicos neutros.',
    category: 'Vestidos',
    tags: ['vestido', 'algodon', 'salvia', 'verano', 'fresco'],
    price: 210000,
    sizes: ['XS', 'S', 'M', 'L'],
    stock_by_size: { XS: 2, S: 4, M: 6, L: 2, XL: 0 },
    total_stock: 14,
    colors: [
      { name: 'Salvia Oscuro', hex: '#6E7A65' },
      { name: 'Blanco Nube', hex: '#FAF9F6' },
    ],
    images: [
      'https://images.unsplash.com/photo-1618932260643-eee4a2f652a6?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111106',
    slug: 'bolso-tote-estructurado-lienzo',
    name: 'Bolso Tote Estructurado Lienzo',
    description:
      'Tote bag minimalista en lona gruesa tono arena natural con asas reforzadas y formato ideal para el uso diario.',
    category: 'Accesorios',
    tags: ['bolso', 'tote', 'accesorios', 'algodon', 'lienzo', 'basicos'],
    price: 85000,
    sizes: ['M'],
    stock_by_size: { XS: 0, S: 0, M: 15, L: 0, XL: 0 },
    total_stock: 15,
    colors: [
      { name: 'Arena Natural', hex: '#B99976' },
      { name: 'Crudo', hex: '#EFECE4' },
    ],
    images: [
      'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
];

export const PRODUCT_CARE_DEFAULTS = {
  Camisas: {
    composition: '70% Lino orgánico certificado, 30% Algodón peinado.',
    fit: 'Corte relajado con hombros ligeramente caídos. Si prefieres un calce más ceñido, elige una talla menos.',
    care: 'Lavar a máquina en ciclo delicado con agua fría (máx. 30°C). Secar a la sombra y planchar a temperatura media.',
  },
  Pantalones: {
    composition: '96% Algodón peinado de gramaje medio, 4% Elastano natural.',
    fit: 'Tiro medio-alto con pierna recta limpia. Calce fiel a la talla habitual.',
    care: 'Lavar del revés con colores similares en agua fría. No usar blanqueador. Secar colgado.',
  },
  Tejidos: {
    composition: '100% Algodón orgánico hilado de punto suave.',
    fit: 'Silueta cómoda y ligeramente holgada ideal para usar sola o sobre camisa.',
    care: 'Lavar a mano o en bolsa protectora en ciclo suave. Secar en plano para conservar la forma.',
  },
  Abrigos: {
    composition: '65% Algodón estructurado repelente al agua, 35% Viscosa suave.',
    fit: 'Corte amplio pensado para superponer capas y tejidos debajo.',
    care: 'Limpieza en seco recomendada o lavado suave en frío. Colgar en gancho ancho.',
  },
  Vestidos: {
    composition: '80% Fibra Tencel Lyocell, 20% Lino natural.',
    fit: 'Caída fluida que acompaña el movimiento sin marcar en exceso.',
    care: 'Lavar en ciclo delicado con agua fría. Vaporizar en vertical para eliminar arrugas.',
  },
  Accesorios: {
    composition: '100% Lona gruesa de algodón crudo sin blanquear (380 g/m²).',
    fit: 'Formato amplio con asas reforzadas para llevar al hombro o en mano.',
    care: 'Limpiar manchas puntuales con paño húmedo y jabón neutro. Secar al aire.',
  },
};

export const MOCK_REVIEWS = {
  '11111111-1111-1111-1111-111111111101': [
    {
      id: 'rev-demo-1',
      product_id: '11111111-1111-1111-1111-111111111101',
      user_id: 'demo-user-1',
      author_name: 'Valentina M.',
      rating: 5,
      size_bought: 'M',
      comment:
        'La textura del lino es súper suave y fresca. El tono Arena combina absolutamente con todo en mi clóset.',
      created_at: '2026-12-18T15:30:00Z',
    },
    {
      id: 'rev-demo-2',
      product_id: '11111111-1111-1111-1111-111111111101',
      user_id: 'demo-user-2',
      author_name: 'Santiago R.',
      rating: 4,
      size_bought: 'L',
      comment:
        'Excelente caída y costuras muy limpias. Recomiendo seguir la guía de tallas porque el corte es relajado.',
      created_at: '2026-12-10T11:15:00Z',
    },
  ],
  '11111111-1111-1111-1111-111111111104': [
    {
      id: 'rev-demo-3',
      product_id: '11111111-1111-1111-1111-111111111104',
      user_id: 'demo-user-3',
      author_name: 'Camila P.',
      rating: 5,
      size_bought: 'S',
      comment:
        'Se siente como una prenda de boutique editorial. El color arena tostada es idéntico a las fotos.',
      created_at: '2026-12-14T18:05:00Z',
    },
  ],
};
