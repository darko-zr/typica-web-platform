import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { validar } from '../middlewares/validar.js';
import { requiereSesion } from '../middlewares/auth.js';
import { limiteLogin } from '../middlewares/limites.js';
import * as e from '../validators/esquemas.js';

const r = Router();

r.post('/login', limiteLogin, validar({ body: e.login }), c.login);
r.post('/refresh', c.refresh);
r.post('/logout', c.logout);
r.get('/yo', requiereSesion, c.yo);
r.patch('/clave', requiereSesion, validar({ body: e.cambiarClave }), c.cambiarClave);

export default r;
