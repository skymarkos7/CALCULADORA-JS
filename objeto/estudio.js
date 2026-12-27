// O estúdio: uma caixa de luz grande em cima, à esquerda e atrás; um cartão claro que só existe para aparecer no
// reflexo do vidro; paredes que devolvem um pouco de luz; e a mesa, que tinge as laterais do objeto com a cor dela.

import { Color, DirectionalLight, DoubleSide, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, Vector3 } from '../bibliotecas/three.js';
import { quadro } from './formas.js';

export const MESA = '#3f6468';
/** De onde vem a luz principal (a mesa é o chão, z aponta para cima). */
export const DIRECAO = new Vector3(-0.6, 0.64, 1).normalize();

export function luzPrincipal() {
  const luz = new DirectionalLight(new Color(1, 0.968, 0.922), 2.55);
  luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048); luz.shadow.normalBias = 0.1;
  return luz;
}

/** Fotografa o estúdio vazio em volta do objeto: é o que os materiais refletem. */
export function ambiente(renderer) {
  const cena = new Scene(), itens = [];
  const painel = (dir, w, h, giro, [r, g, b]) => {
    const m = new Mesh(quadro(w, h), new MeshBasicMaterial({ color: new Color(r, g, b), side: DoubleSide }));
    m.position.set(...dir); m.up.set(0, 1, 0.001); m.lookAt(0, 0, 0); m.rotateZ(giro); cena.add(m); itens.push(m);
  };
  const tom = (v, c = [0.95, 0.98, 1]) => c.map((x) => x * v), mesa = new Color(MESA);
  painel([0, 0, 20], 60, 60, 0, tom(0.2)); painel([0, 20, 6], 60, 40, 0, tom(0.13)); painel([0, -20, 6], 60, 40, 0, tom(0.42)); painel([-20, 0, 6], 60, 60, 0, tom(0.26)); painel([20, 0, 6], 60, 60, 0, tom(0.17));
  painel([0, 0, -8], 90, 90, 0, [mesa.r * 0.85, mesa.g * 0.85, mesa.b * 0.85]);
  const caixa = DIRECAO.clone().multiplyScalar(10).toArray();
  painel(caixa, 6.2, 5.2, 0.35, tom(2.1, [1, 0.98, 0.94])); painel(caixa.map((v) => v * 0.98), 4, 3.2, 0.35, tom(3.9, [1, 0.98, 0.94]));
  painel([3.9, 3.3, 8.8], 4.6, 7.6, -0.5, tom(1.5)); painel([3.9 * 0.98, 3.3 * 0.98, 8.8 * 0.98], 2.6, 6.4, -0.5, tom(2.3)); // o cartão do reflexo
  painel([-8.6, -4.6, 2.6], 2.2, 5, 0, tom(1.7)); // um filete claro na lateral esquerda
  const g = new PMREMGenerator(renderer), { texture } = g.fromScene(cena, 0, 0.1, 100);
  g.dispose(); for (const m of itens) { m.geometry.dispose(); m.material.dispose(); }
  return texture;
}
