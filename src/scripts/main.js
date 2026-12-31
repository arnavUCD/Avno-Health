import { start } from './core.js';
import { motion } from './motion.js';
import { nav } from './nav.js';
import { hero, night } from './home.js';
import { film } from './film.js';
import { field } from './field.js';
import { spin, battery } from './patch.js';
import { rings, strips } from './rings.js';
import { lab } from './lab.js';
import { alarms } from './alarms.js';
import { form } from './form.js';

for (const run of [hero, field, night, film, spin, battery, rings, strips, lab, alarms, form, motion, nav]) run();
start();
