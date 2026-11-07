import residencePalmiers from '@/assets/images/residence-palmiers.webp';
import residenceLagune from '@/assets/images/residence-lagune.webp';
import residenceAkwaba from '@/assets/images/residence-akwaba.webp';
import villaSoleil from '@/assets/images/villa-soleil.webp';
import loginResidence from '@/assets/images/login-residence.webp';
import dashboardBanner from '@/assets/images/dashboard-banner.webp';
import interiorSalon from '@/assets/images/interior-salon.webp';
import interiorChambre from '@/assets/images/interior-chambre.webp';
import remiseCles from '@/assets/images/remise-cles.webp';

export const media = {
  loginHero: loginResidence,
  loginAlt: villaSoleil,
  dashboardBanner,
  interiorSalon,
  interiorChambre,
  remiseCles,
  residences: [
    residencePalmiers,
    residenceLagune,
    residenceAkwaba,
    villaSoleil,
    loginResidence,
  ],
} as const;

/** Image de bien stable à partir d’un id / index */
export function propertyImage(seed: number | string): string {
  const list = media.residences;
  const n = typeof seed === 'string'
    ? [...seed].reduce((a, c) => a + c.charCodeAt(0), 0)
    : seed;
  return list[Math.abs(n) % list.length];
}
