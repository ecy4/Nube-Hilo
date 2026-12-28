export const COLOMBIA_LOCATIONS = {
  Amazonas: ['Leticia', 'Puerto Nariño'],
  Antioquia: [
    'Apartadó',
    'Bello',
    'Caldas',
    'Caucasia',
    'Copacabana',
    'Envigado',
    'Girardota',
    'Itagüí',
    'La Ceja',
    'La Estrella',
    'Marinilla',
    'Medellín',
    'Rionegro',
    'Sabaneta',
    'Turbo',
  ],
  Arauca: ['Arauca', 'Arauquita', 'Saravena', 'Tame'],
  Atlántico: [
    'Baranoa',
    'Barranquilla',
    'Galapa',
    'Malambo',
    'Puerto Colombia',
    'Sabanalarga',
    'Soledad',
  ],
  'Bogotá D.C.': ['Bogotá'],
  Bolívar: [
    'Arjona',
    'Carmen de Bolívar',
    'Cartagena',
    'Magangué',
    'Mompós',
    'Turbaco',
  ],
  Boyacá: ['Chiquinquirá', 'Duitama', 'Paipa', 'Puerto Boyacá', 'Sogamoso', 'Tunja', 'Villa de Leyva'],
  Caldas: ['Chinchiná', 'La Dorada', 'Manizales', 'Riosucio', 'Villamaría'],
  Caquetá: ['Belén de los Andaquíes', 'Cartagena del Chairá', 'Florencia', 'San Vicente del Caguán'],
  Casanare: ['Aguazul', 'Monterrey', 'Paz de Ariporo', 'Villanueva', 'Yopal'],
  Cauca: ['Guapi', 'Miranda', 'Patía', 'Piendamó', 'Popayán', 'Puerto Tejada', 'Santander de Quilichao'],
  Cesar: ['Aguachica', 'Agustín Codazzi', 'Bosconia', 'Curumaní', 'La Jagua de Ibirico', 'Valledupar'],
  Chocó: ['Bahía Solano', 'Istmina', 'Nuquí', 'Quibdó', 'Tadó'],
  Córdoba: ['Cereté', 'Lorica', 'Montelíbano', 'Montería', 'Planeta Rica', 'Sahagún', 'Tierralta'],
  Cundinamarca: [
    'Cajicá',
    'Chía',
    'Cota',
    'Facatativá',
    'Funza',
    'Fusagasugá',
    'Girardot',
    'La Calera',
    'Madrid',
    'Mosquera',
    'Soacha',
    'Sopó',
    'Tocancipá',
    'Zipaquirá',
  ],
  Guainía: ['Inírida'],
  Guaviare: ['Calamar', 'El Retorno', 'Miraflores', 'San José del Guaviare'],
  Huila: ['Campoalegre', 'Garzón', 'La Plata', 'Neiva', 'Pitalito', 'San Agustín'],
  'La Guajira': ['Fonseca', 'Maicao', 'Manaure', 'Riohacha', 'San Juan del Cesar', 'Uribia'],
  Magdalena: ['Aracataca', 'Ciénaga', 'El Banco', 'Fundación', 'Plato', 'Santa Marta'],
  Meta: ['Acacías', 'Cumaral', 'Granada', 'Puerto Gaitán', 'Puerto López', 'Restrepo', 'Villavicencio'],
  Nariño: ['Ipiales', 'La Unión', 'Pasto', 'Samaniego', 'Tumaco', 'Túquerres'],
  'Norte de Santander': ['Cúcuta', 'El Zulia', 'Los Patios', 'Ocaña', 'Pamplona', 'Tibú', 'Villa del Rosario'],
  Putumayo: ['Mocoa', 'Orito', 'Puerto Asís', 'Sibundoy', 'Valle del Guamuez'],
  Quindío: ['Armenia', 'Calarcá', 'Circasia', 'Filandia', 'La Tebaida', 'Montenegro', 'Quimbaya', 'Salento'],
  Risaralda: ['Dosquebradas', 'La Virginia', 'Marsella', 'Pereira', 'Santa Rosa de Cabal'],
  'San Andrés y Providencia': ['Providencia', 'San Andrés'],
  Santander: [
    'Barbosa',
    'Barrancabermeja',
    'Bucaramanga',
    'Floridablanca',
    'Girón',
    'Piedecuesta',
    'San Gil',
    'Socorro',
  ],
  Sucre: ['Corozal', 'Coveñas', 'Sampués', 'San Marcos', 'San Onofre', 'Sincelejo', 'Tolú'],
  Tolima: ['Chaparral', 'El Espinal', 'Flandes', 'Honda', 'Ibagué', 'Líbano', 'Mariquita', 'Melgar'],
  'Valle del Cauca': [
    'Buenaventura',
    'Buga',
    'Cali',
    'Candelaria',
    'Cartago',
    'Jamundí',
    'Palmira',
    'Tuluá',
    'Yumbo',
  ],
  Vaupés: ['Mitú'],
  Vichada: ['Puerto Carreño'],
};

export const COLOMBIA_DEPARTMENTS = Object.keys(COLOMBIA_LOCATIONS);

function norm(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchColombiaDepartment(rawDepartment = '', rawCity = '') {
  const nDept = norm(rawDepartment);
  const nCity = norm(rawCity);

  if (nDept.includes('bogota') || nCity === 'bogota') {
    return 'Bogotá D.C.';
  }
  if (nDept.includes('san andres')) {
    return 'San Andrés y Providencia';
  }

  for (const dept of COLOMBIA_DEPARTMENTS) {
    const nKey = norm(dept);
    if (nDept === nKey || (nDept && (nDept.includes(nKey) || nKey.includes(nDept)))) {
      return dept;
    }
  }
  return '';
}

export function matchColombiaCity(department, rawCity = '') {
  const cleanRaw = String(rawCity || '').trim();
  if (!cleanRaw) return '';

  const cities = COLOMBIA_LOCATIONS[department] || [];
  const nCity = norm(cleanRaw);

  for (const city of cities) {
    const nItem = norm(city);
    if (nCity === nItem || nCity.includes(nItem) || nItem.includes(nCity)) {
      return city;
    }
  }

  return cleanRaw;
}

export function extractColombianPhoneDigits(rawPhone = '') {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+57')) {
    return trimmed.replace(/^\+57/, '').replace(/\D/g, '').slice(0, 10);
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('57') && digits.length > 10) {
    return digits.slice(2, 12);
  }
  return digits.slice(0, 10);
}
