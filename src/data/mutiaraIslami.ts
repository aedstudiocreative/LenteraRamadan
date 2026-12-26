export interface MutiaraItem {
  t: string;
  s: string;
}

export const STARTER_MUTIARA: MutiaraItem[] = [
  { t: 'Sesungguhnya sesudah kesulitan itu ada kemudahan.', s: 'QS. Al-Insyirah: 6' },
  { t: 'Mintalah pertolongan kepada Allah dengan sabar dan sholat.', s: 'QS. Al-Baqarah: 153' },
  { t: 'Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.', s: "QS. Ar-Ra'd: 28" },
  { t: 'Allah tidak membebani seseorang melainkan sesuai dengan kesanggupannya.', s: 'QS. Al-Baqarah: 286' },
  { t: 'Berdoalah kepada-Ku, niscaya akan Kuperkenankan bagimu.', s: 'QS. Ghafir: 60' },
  { t: 'Sesungguhnya jika kamu bersyukur, pasti Kami akan menambah nikmat kepadamu.', s: 'QS. Ibrahim: 7' },
  { t: 'Janganlah kamu berputus asa dari rahmat Allah.', s: 'QS. Az-Zumar: 53' },
  { t: 'Boleh jadi kamu membenci sesuatu, padahal ia amat baik bagimu.', s: 'QS. Al-Baqarah: 216' },
  { t: 'Dan bertawakallah kepada Allah, cukuplah Allah sebagai Pemelihara.', s: 'QS. Al-Ahzab: 3' },
  { t: 'Sesungguhnya Allah beserta orang-orang yang sabar.', s: 'QS. Al-Baqarah: 153' },
  { t: 'Senyummu di hadapan saudaramu adalah sedekah.', s: 'HR. Tirmidzi' },
  { t: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.', s: 'HR. Ahmad' },
  { t: 'Jagalah Allah, niscaya Allah akan menjagamu.', s: 'HR. Tirmidzi' },
  { t: 'Doa adalah inti dari ibadah.', s: 'HR. Tirmidzi' },
  { t: 'Sedekah tidak akan mengurangi harta sedikit pun.', s: 'HR. Muslim' },
  { t: 'Puasa adalah perisai yang melindungi seorang hamba dari api neraka.', s: 'HR. Bukhari & Muslim' },
  { t: 'Sebaik-baik sedekah adalah sedekah di bulan Ramadhan.', s: 'HR. Tirmidzi' },
  { t: 'Amalan yang paling dicintai Allah adalah yang istiqamah meskipun sedikit.', s: 'HR. Bukhari & Muslim' },
  { t: 'Istighfar membuka pintu rezeki yang terkunci dan menenangkan jiwa yang gelisah.', s: 'Hasan Al-Bashri' },
  { t: 'Kebahagiaan sejati terletak pada hati yang selalu merasa cukup dan bersyukur.', s: 'Imam Al-Ghazali' },
];

let cachedMutiara: MutiaraItem[] | null = null;
let inFlightPromise: Promise<MutiaraItem[]> | null = null;

export async function fetchAllMutiara(): Promise<MutiaraItem[]> {
  if (cachedMutiara) return cachedMutiara;
  if (inFlightPromise) return inFlightPromise;

  inFlightPromise = fetch(`${import.meta.env.BASE_URL}data/mutiara-islami.json`)
    .then(async (res) => {
      if (!res.ok) throw new Error('Failed to load mutiara-islami.json');
      const data = (await res.json()) as unknown;
      if (Array.isArray(data) && data.length > 0) {
        cachedMutiara = data as MutiaraItem[];
        return cachedMutiara;
      }
      return STARTER_MUTIARA;
    })
    .catch(() => STARTER_MUTIARA)
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}
