export const PRODUCT_CATEGORIES = [
  'Todas',
  'Camisas',
  'Pantalones',
  'Abrigos',
  'Vestidos',
  'Tejidos',
  'Accesorios',
];

export const AVAILABLE_SIZES = ['XS', 'S', 'M', 'L', 'XL'];

export const HERO_EDITORIAL_IMAGE =
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=85';

export const MOCK_PRODUCTS = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    name: 'Camisa Lino Orgánico Brisa',
    description:
      'Camisa esencial de corte relajado en fibras ligeras de lino y algodón orgánico. Tono neutro atemporal y caída natural.',
    category: 'Camisas',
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
    name: 'Pantalón Chino Corte Limpio Arena',
    description:
      'Pantalón de silueta limpia en gabardina de algodón peinado tono arena. Versátil, cómodo y con caída estructurada.',
    category: 'Pantalones',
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
    name: 'Suéter Algodón Minimal Crema',
    description:
      'Prenda de cuello redondo en algodón peinado suave al tacto con terminaciones limpias y tono crema cálido.',
    category: 'Tejidos',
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
    name: 'Abrigo Solapa Minimalista Arena',
    description:
      'Abrigo estructurado de entretiempo con cinturón anudable y solapa amplia en tono arena tostada.',
    category: 'Abrigos',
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
    name: 'Vestido Ligero Algodón Oliva & Crema',
    description:
      'Diseño ligero y respirable de líneas limpias, pensado para días cálidos con caída fluida y detalles botánicos neutros.',
    category: 'Vestidos',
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
    name: 'Bolso Tote Estructurado Lienzo',
    description:
      'Tote bag minimalista en lona gruesa tono arena natural con asas reforzadas y formato ideal para el uso diario.',
    category: 'Accesorios',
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
