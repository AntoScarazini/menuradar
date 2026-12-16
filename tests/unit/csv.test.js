const test = require('node:test');
const assert = require('node:assert/strict');
const { toCsv } = require('../../js/core/csv.js');

test('toCsv usa ; con BOM, comillas y escapa comillas internas', () => {
  const csv = toCsv(['Nombre', 'Notas'], [['Café "Sol"', 'línea 1\nlínea 2']]);
  assert.equal(csv, '﻿Nombre;Notas\r\n"Café ""Sol""";"línea 1\nlínea 2"\r\n');
});

test('toCsv neutraliza fórmulas de hoja de cálculo', () => {
  const csv = toCsv(['A'], [['=HYPERLINK("x")'], ['+58 414'], [42]]);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes(`"'+58 414"`));
  assert.ok(csv.includes('"42"'));
});
