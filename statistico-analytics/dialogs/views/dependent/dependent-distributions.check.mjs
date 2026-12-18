await import(new URL('./dependent-distributions.js', import.meta.url));
const D = globalThis.StatisticoDependentDist;

function assert(cond, message) {
  if (!cond) {
    console.error(message);
    process.exit(1);
  }
}

const f = 95.89;
const df2 = 142;
const x = df2 / (df2 + 2 * f);
const closed = Math.pow(x, df2 / 2);
const p = D.fUpperTail(f, 2, df2);
assert(p > 1e-28 && p < 1e-25, 'F tail out of range: ' + p);
assert(Math.abs(p - closed) / closed < 1e-6, 'F tail does not match the closed form');
assert(D.fUpperTail(0, 2, df2) === 1, 'non-positive F should have tail 1');

const chi = D.chiSquareUpperTail(5.991464547107979, 2);
assert(chi > 0.045 && chi < 0.055, 'chi-square 5% point: ' + chi);

const mau = D.mauchlyFromW(0.9994, 72, 3);
assert(mau.df === 2, 'Mauchly df');
assert(mau.chiSquare > 0.03 && mau.chiSquare < 0.05, 'Mauchly chi-square: ' + mau.chiSquare);
assert(mau.p > 0.97 && mau.p < 0.995, 'Mauchly p should not be the 0.10 floor: ' + mau.p);

const two = D.mauchly([[1, 2], [3, 4], [5, 6]]);
assert(two.applicable === false && two.p === null, 'two occasions should not be tested');

const flat = [];
for (let i = 0; i < 12; i++) flat.push([i, i + 1, i + 2]);
const singular = D.mauchly(flat);
assert(singular.singular === true && singular.p === null, 'constant differences should be singular');

const s2 = Math.sqrt(2);
const s6 = Math.sqrt(6);
const c1 = [1 / s2, -1 / s2, 0];
const c2 = [1 / s6, 1 / s6, -2 / s6];
const z1 = [1, -1, 0, 0, 1, -1, 0, 0, 1, -1, 0, 0];
const z2 = [0, 0, 1, -1, 0, 0, 1, -1, 0, 0, 1, -1];
const cases = z1.map((a, i) => {
  const b = z2[i];
  return [a * c1[0] + b * c2[0], a * c1[1] + b * c2[1], a * c1[2] + b * c2[2]];
});
const sphere = D.mauchly(cases);
assert(Math.abs(sphere.W - 1) < 1e-8, 'spherical W: ' + sphere.W);
assert(Math.abs(sphere.epsilonGG - 1) < 1e-8, 'GG epsilon: ' + sphere.epsilonGG);
assert(sphere.p > 0.999, 'spherical p: ' + sphere.p);

console.log('dependent distribution checks passed');
console.log('F(2,142)=95.89 tail', p);
console.log('Mauchly W=0.9994 n=72 k=3 chi', mau.chiSquare, 'p', mau.p);
