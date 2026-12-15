/* Tipos de negocio que MenuRadar sabe buscar. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MR = root.MR || {}; Object.assign(root.MR, api); }
})(typeof self !== 'undefined' ? self : this, function () {
  const CATEGORIES = [
    { id: 'restaurante', label: 'Restaurantes', one: 'Restaurante',
      osm: [['amenity', 'restaurant']], google: 'restaurante',
      template: ['Entradas', 'Platos fuertes', 'Postres', 'Bebidas'] },
    { id: 'comida_rapida', label: 'Comida rápida', one: 'Comida rápida',
      osm: [['amenity', 'fast_food'], ['amenity', 'food_court']], google: 'comida rápida',
      template: ['Hamburguesas', 'Combos', 'Acompañantes', 'Bebidas'] },
    { id: 'cafeteria', label: 'Cafeterías', one: 'Cafetería',
      osm: [['amenity', 'cafe']], google: 'cafetería',
      template: ['Cafés', 'Desayunos', 'Dulces', 'Bebidas frías'] },
    { id: 'heladeria', label: 'Heladerías', one: 'Heladería',
      osm: [['amenity', 'ice_cream'], ['shop', 'ice_cream']], google: 'heladería',
      template: ['Helados', 'Copas', 'Batidos', 'Toppings'] },
    { id: 'panaderia', label: 'Panaderías', one: 'Panadería',
      osm: [['shop', 'bakery'], ['shop', 'pastry'], ['shop', 'confectionery']], google: 'panadería',
      template: ['Panes', 'Tortas', 'Dulces', 'Bebidas'] },
    { id: 'bar', label: 'Bares', one: 'Bar',
      osm: [['amenity', 'bar'], ['amenity', 'pub']], google: 'bar',
      template: ['Cócteles', 'Cervezas', 'Para picar', 'Sin alcohol'] }
  ];

  function categoryById(id) {
    return CATEGORIES.find(c => c.id === id) || CATEGORIES[0];
  }

  return { CATEGORIES, categoryById };
});
