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

export const MOCK_PRODUCTS = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    name: 'Camisa Lino Orgánico Brisa',
    description:
      'Camisa de corte relajado confeccionada en lino 100% orgánico transpirable. Botones de nácar natural y caída fluida.',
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
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    name: 'Pantalón Sastre Tiro Alto',
    description:
      'Pantalón de pinzas con caída amplia en mezcla de algodón y viscosa. Pretina limpia y bolsillos laterales discretos.',
    category: 'Pantalones',
    price: 189000,
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock_by_size: { XS: 2, S: 5, M: 7, L: 4, XL: 2 },
    total_stock: 20,
    colors: [
      { name: 'Piedra', hex: '#C8C3BA' },
      { name: 'Carbón', hex: '#2D2D2D' },
    ],
    images: [
      'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    name: 'Suéter Tejido Punto Grueso',
    description:
      'Tejido en algodón peinado suave al tacto. Cuello redondo acanalado y mangas ligeramente abullonadas.',
    category: 'Tejidos',
    price: 165000,
    sizes: ['XS', 'S', 'M', 'L'],
    stock_by_size: { XS: 3, S: 6, M: 5, L: 3, XL: 0 },
    total_stock: 17,
    colors: [
      { name: 'Avena', hex: '#E6DDD3' },
      { name: 'Salvia', hex: '#9CAF88' },
    ],
    images: [
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111104',
    name: 'Gabardina Minimalista Otoño',
    description:
      'Abrigo ligero repelente al agua con cinturón ajustable y solapa clásica. Ideal para entretiempo.',
    category: 'Abrigos',
    price: 295000,
    sizes: ['S', 'M', 'L', 'XL'],
    stock_by_size: { XS: 0, S: 3, M: 4, L: 3, XL: 2 },
    total_stock: 12,
    colors: [
      { name: 'Arena Tostada', hex: '#C2B2A3' },
      { name: 'Oliva Suave', hex: '#8D9B7A' },
    ],
    images: [
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111105',
    name: 'Vestido Midi Fluido Tencel',
    description:
      'Vestido midi de silueta limpia en fibra Tencel sostenible. Tirantes ajustables y caída natural.',
    category: 'Vestidos',
    price: 210000,
    sizes: ['XS', 'S', 'M', 'L'],
    stock_by_size: { XS: 2, S: 4, M: 6, L: 2, XL: 0 },
    total_stock: 14,
    colors: [
      { name: 'Crema', hex: '#F3EFE6' },
      { name: 'Salvia', hex: '#9CAF88' },
    ],
    images: [
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111106',
    name: 'Bolso Tote Lienzo Algodón',
    description:
      'Tote bag estructurado en lona gruesa de algodón crudo con bolsillo interior y asas reforzadas.',
    category: 'Accesorios',
    price: 85000,
    sizes: ['M'],
    stock_by_size: { XS: 0, S: 0, M: 15, L: 0, XL: 0 },
    total_stock: 15,
    colors: [
      { name: 'Crudo', hex: '#EFECE4' },
      { name: 'Arena', hex: '#D4C5B9' },
    ],
    images: [
      'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=80',
    ],
    is_active: true,
  },
];
