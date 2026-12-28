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

export const HERO_EDITORIAL_IMAGE =
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=85';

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
